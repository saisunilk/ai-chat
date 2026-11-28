# AI Chat Application

A full-stack AI chat application built with the MERN stack and Gemini API. Users can create conversations, chat with AI, and revisit their chat history.

## Features
- User registration and login with JWT authentication
- AI-powered conversations using Gemini
- Multiple chats with automatic titles
- Conversation history and pagination
- Secure password hashing
- API validation using Zod
- Retry mechanism and idempotency
- Rate limiting and security middleware

## Tech Stack
- **Frontend:** React, Tailwind CSS, Axios
- **Backend:** Node.js, Express.js
- **Database:** MongoDB Atlas
- **AI:** Google Gemini API
- **Authentication:** JWT, bcrypt
- **Deployment:** Vercel, Render

## Run Locally

1. Clone the repository.
2. Install dependencies in both `client` and `server`.
3. Create `.env` files with the required environment variables.
4. Start the backend and frontend using `npm run dev`.

## Environment Variables

**Server**
- `MONGODB_URI`
- `GEMINI_API_KEY`
- `JWT_SECRET`

**Client**
- `VITE_API_URL`

## Live Demo

https://ai-chat-git-main-sunils-projects-88217563.vercel.app/login

## Author

Built as a hands-on full-stack project to explore AI integration, backend development, authentication, and deployment.