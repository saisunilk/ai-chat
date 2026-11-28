
import express from "express";
import cors from "cors";
import "dotenv/config";
import mongoose from "mongoose";
import helmet from "helmet";

import authRoutes from "./routes/authRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import errorHandler from "./middleware/error.js";

const app = express();
const PORT = process.env.PORT || 3000;

// Global middleware
app.use(cors({
  origin: ["http://localhost:5173", "https://ai-chat-silk-five.vercel.app",
    "https://ai-chat-git-main-sunils-projects-88217563.vercel.app/login",
    "https://ai-chat-6jpmek5cm-sunils-projects-88217563.vercel.app/login"

  ]
}));
app.use(express.json());
app.use(helmet());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api", conversationRoutes);
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "AI Chat API is running"
  });
});

// Global error handler — must be after routes
app.use(errorHandler);

// Connect database and start server
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected successfully!");

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error);
    process.exit(1);
  });
