import express from "express";
import { GoogleGenAI } from "@google/genai";
import mongoose from "mongoose";
import crypto from "node:crypto";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import Conversation from "../models/Conversation.js";
import IdempotencyRequest from "../models/IdempotencyRequest.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

async function generateChatTitle(message) {
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: `Generate a short title of 3 to 4 words for this message: ${message}. Return only the title.`,
  });

  return response.text.trim();
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function generateWithRetry(contents) {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      console.log(`Gemini attempt ${attempt}`);

      return await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents,
      });
    } catch (error) {
      console.error(`Attempt ${attempt} failed:`, error);

      const status = error.status ?? error.code;
      const isTemporaryError =
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504;

      if (!isTemporaryError || attempt === maxAttempts) {
        throw error;
      }

      const waitTime = 1000 * 2 ** (attempt - 1);
      console.log(`Retrying after ${waitTime / 1000} seconds...`);
      await delay(waitTime);
    }
  }
}

const chatSchema = z.object({
  message: z.string().trim().min(1, "Message cannot be empty").max(2000),
  conversationId: z
    .string()
    .refine((id) => mongoose.isValidObjectId(id), {
      message: "Invalid conversation ID",
    })
    .nullable()
    .optional(),
});

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: {
    error: "Too many requests. Please try again later.",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

router.post("/", authMiddleware, chatLimiter, async (req, res) => {
  let idempotencyRequest = null;

  try {
    const result = chatSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        error: result.error.issues,
      });
    }

    const { message, conversationId } = result.data;
    const userId = req.user.userId;
    const idempotencyKey = req.get("Idempotency-Key")?.trim();

    if (!idempotencyKey || idempotencyKey.length > 128) {
      return res.status(400).json({
        error: "A valid idempotency key is required",
      });
    }

    const requestHash = crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          message,
          conversationId: conversationId ?? null,
        }),
      )
      .digest("hex");

    try {
      idempotencyRequest = await IdempotencyRequest.create({
        userId,
        key: idempotencyKey,
        requestHash,
        status: "processing",
      });
    } catch (error) {
      if (error.code === 11000) {
        const existingRequest = await IdempotencyRequest.findOne({
          userId,
          key: idempotencyKey,
        });

        if (!existingRequest) {
          return res.status(503).json({
            error: "Please retry your request",
          });
        }

        if (existingRequest.requestHash !== requestHash) {
          return res.status(409).json({
            error: "Idempotency key reused with different request data",
          });
        }

        if (existingRequest.status === "completed") {
          return res.status(200).json(existingRequest.response);
        }

        if (existingRequest.status === "processing") {
          return res.status(409).json({
            status: "processing",
            message: "Request is still processing",
          });
        }

        return res.status(409).json({
          status: "failed",
          message: "Previous request failed. Submit with a new key.",
        });
      }

      throw error;
    }

    let conversation;

    if (conversationId) {
      conversation = await Conversation.findOne({
        _id: conversationId,
        userId,
      });

      if (!conversation) {
        await IdempotencyRequest.findByIdAndUpdate(idempotencyRequest._id, {
          status: "failed",
        });

        return res.status(404).json({
          error: "Conversation not found",
        });
      }
    } else {
      const title = await generateChatTitle(message);

      conversation = await Conversation.create({
        title,
        userId,
        messages: [],
      });
    }

    conversation.messages.push({
      role: "user",
      text: message,
    });

    await conversation.save();

    const history = conversation.messages.map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.text }],
    }));

    const response = await generateWithRetry(history);
    const aireply = response.text?.trim();

    if (!aireply) {
      throw new Error("Gemini returned an empty response");
    }

    conversation.messages.push({
      role: "assistant",
      text: aireply,
    });

    await conversation.save();

    const apiResponse = {
      conversationId: conversation._id,
      reply: aireply,
      messages: conversation.messages,
    };

    await IdempotencyRequest.findOneAndUpdate(
      {
        _id: idempotencyRequest._id,
        userId,
        status: "processing",
      },
      {
        $set: {
          status: "completed",
          response: apiResponse,
          conversationId: conversation._id,
        },
      },
      { runValidators: true },
    );

    return res.status(200).json(apiResponse);
  } catch (error) {
    console.error("Chat error:", error);

    if (idempotencyRequest) {
      try {
        await IdempotencyRequest.updateOne(
          {
            _id: idempotencyRequest._id,
            status: "processing",
          },
          {
            $set: { status: "failed" },
          },
        );
      } catch (updateError) {
        console.error("Idempotency update error:", updateError);
      }
    }

    return res.status(500).json({
      error: "Unable to process chat request",
    });
  }
});

export default router;
