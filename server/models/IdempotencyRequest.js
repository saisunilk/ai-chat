import mongoose from "mongoose";

const idempotencySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true
    },

    requestHash: {
      type: String,
      required: true
    },

    status: {
      type: String,
      enum: ["processing", "completed", "failed"],
      default: "processing"
    },

    response: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },

    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      default: null
    }
  },
  { timestamps: true }
);

const IdempotencyRequest = mongoose.model(
  "IdempotencyRequest",
  idempotencySchema
);

export default IdempotencyRequest;