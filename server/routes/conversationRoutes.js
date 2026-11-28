import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import Conversation from "../models/Conversation.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();
const objectIdSchema = z.string().refine((id) => mongoose.isValidObjectId(id), {
  message: "Invalid conversation ID",
});

router.get("/conversations", authMiddleware, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 10;

    const skip = (page - 1) * limit;
    const conversations = await Conversation.find({
      userId: req.user.userId,
    }).sort({ updatedAt: -1 }).skip(skip).limit(limit);

    const totalConversations = await Conversation.countDocuments({
    userId: req.user.userId,
  });


    res.status(200).json({
    success: true,
    conversations,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalConversations / limit),
      totalConversations,
      hasNextPage: page * limit < totalConversations,
      hasPreviousPage: page > 1,
    },
  });
  } catch (error) {
    console.error("Fetch conversations error:", error);

    return res.status(500).json({
      error: "Unable to fetch conversations",
    });
  }
});

router.get("/chat/:conversationId", authMiddleware, async (req, res) => {
  try {
    const result = objectIdSchema.safeParse(req.params.conversationId);

    if (!result.success) {
      return res.status(400).json({
        error: result.error.issues,
      });
    }

    const conversation = await Conversation.findOne({
      _id: result.data,
      userId: req.user.userId,
    });

    if (!conversation) {
      return res.status(404).json({
        error: "Conversation not found",
      });
    }

    return res.status(200).json({
      conversationId: conversation._id,
      title: conversation.title,
      messages: conversation.messages,
    });
  } catch (error) {
    console.error("Fetch conversation error:", error);

    return res.status(500).json({
      error: "Unable to fetch conversation",
    });
  }
});

router.delete("/chat/:conversationId", authMiddleware, async (req, res) => {
  try {
    const result = objectIdSchema.safeParse(req.params.conversationId);

    if (!result.success) {
      return res.status(400).json({
        error: result.error.issues,
      });
    }

    const deletedConversation = await Conversation.findOneAndDelete({
      _id: result.data,
      userId: req.user.userId,
    });

    if (!deletedConversation) {
      return res.status(404).json({
        error: "Conversation not found",
      });
    }

    return res.status(200).json({
      message: "Successfully deleted",
    });
  } catch (error) {
    console.error("Delete conversation error:", error);

    return res.status(500).json({
      error: "Unable to delete conversation",
    });
  }
});

export default router;
