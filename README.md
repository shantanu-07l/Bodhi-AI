Bodhi AI 🤖
A full-stack AI conversational platform built with the MERN stack. Bodhi AI supports text and voice conversations, multiple AI assistant modes, persistent chat history, and secure user authentication.

🔗 Live Demo: https://bodhi-ai-eight.vercel.app
Features
AI Conversation
- AI Chat — Chat with AI using text input.
- Five AI Modes — Choose General, Coding, Study, Interview, or Writing Assistant.
- Mode-Specific Instructions — Each mode uses its own backend-managed system prompt.
- Thread-Specific Modes — A selected AI mode is saved with its conversation and restored when the thread is reopened.
- Automatic Model Fallback — Tries another configured model when the selected model or provider fails.
Conversation Management and Memory
- Multiple Chat Threads — Create, open, switch between, and delete conversations.
- Persistent Chat History — Store user and assistant messages in MongoDB.
- Conversation Context — Include selected previous user and assistant messages when preparing each AI request.
- Rolling Conversation Summarization — Summarize older conversation messages as a thread grows, while retaining recent messages separately.
- Thread-Level Summary — Store the summary and summary progress with the conversation to help preserve context across longer chats.
Voice and User Experience
- Voice Input — Record audio and convert speech to text using Sarvam AI.
- Markdown Support — Render AI responses using React Markdown.
- Code Highlighting — Syntax highlighting for code blocks in AI responses.
- Dark and Light Themes — Switch between themes; the selected theme is stored in browser local storage.
- Responsive UI — Chat interface for different screen sizes.
Authentication and Security
- JWT Authentication — Short-lived access tokens and refresh-token based session management.
- In-Memory Access Token — Keep the access token in frontend memory.
- HTTP-Only Refresh Cookie — Store the refresh token in an HttpOnly cookie.
- Automatic Token Refresh — Axios interceptors request a new access token when required.
- Password Security — Hash passwords using Bcrypt.
- Rate Limiting — Limit excessive signup, login, API, and AI requests.
- Authentication and Authorization — Protect private APIs and check access to user-owned conversations.
- Input Validation — Validate incoming authentication data on the server.
- Security Headers — Use Helmet.
- NoSQL Injection Protection — Sanitize MongoDB queries.
- CORS Protection — Restrict cross-origin requests to configured frontend origins.
- Audio Validation — Validate uploaded audio files and apply file-size limits.
Account and Interface
- Profile Management — View account information and subscription plan.
- Change Password — Allow authenticated users to change their password.
- Subscription Plans UI — Free, Pro, and Ultra plan interface.
Tech Stack
Layer	Technology
Frontend	React.js, Vite
Backend	Node.js, Express.js
Database	MongoDB Atlas, Mongoose
Authentication	JWT, access and refresh tokens
Password Security	Bcrypt
AI Integration	OpenRouter API
Speech-to-Text	Sarvam AI
HTTP Client	Axios
Styling	CSS3
Markdown Rendering	React Markdown
Code Highlighting	Highlight.js
Routing	React Router
File Upload	Multer
Security	Helmet, Express Mongo Sanitize
Rate Limiting	Express Rate Limit
Deployment	Vercel (frontend), Render (backend)
Architecture Overview
                         USER
                           |
                           v
                REACT.JS + VITE FRONTEND
             Chat UI | Auth | Profile | Voice
                           |
                     Axios / REST API
                           |
                           v
                 NODE.JS + EXPRESS BACKEND
                           |
          +----------------+----------------+
          |                |                |
          v                v                v
    Security & Auth     Chat Routes      User Routes
    JWT / Rate Limit    Thread Logic     Account Logic
          |                |
          |          +-----+------------------+
          |          |                        |
          |          v                        v
          |      AI Modes              Conversation Memory
          |   System Prompts           History + Summary
          |          |                        |
          +----------+------------+-----------+
                                  |
                                  v
                         OPENROUTER API
                      Configured LLM Models
                     (Automatic Model Fallback)
                                  |
                                  v
                           AI Response
                                  |
                                  v
                           MONGODB ATLAS
                    Users | Threads | Messages
                       Modes | Summaries

      Voice recording --> Backend --> Sarvam AI
                                      |
                                Text transcript
The frontend communicates with the Express backend through REST APIs. The backend authenticates requests, checks access to the requested thread, prepares the AI prompt using the selected mode and conversation context, and communicates with OpenRouter. User messages, assistant responses, thread modes, and summaries are stored in MongoDB.
AI Modes
Bodhi AI provides five assistant modes:
Mode	Purpose
General Assistant	Help with everyday questions and tasks
Coding Assistant	Explain programming concepts and help with code
Study Assistant	Explain topics and support learning
Interview Assistant	Help with technical and interview preparation
Writing Assistant	Help draft and improve written content
The frontend sends the selected mode identifier to the backend. The backend applies the corresponding system prompt. The selected mode is saved with the thread so that reopening a conversation restores its mode.
Conversation Memory
Bodhi AI uses thread-based conversation history and rolling summarization to preserve context in longer conversations.
1. Messages from the current thread are stored in MongoDB.
2. When a new message arrives, the backend selects recent conversation history, subject to message-count and character limits.
3. The backend prepares the OpenRouter request using the AI mode's system prompt, an existing summary when available, selected previous user and assistant messages, and the current user message.
4. As the conversation grows, the backend checks how many messages have not yet been included in the summary.
5. When the configured summarization threshold is reached, older messages are summarized and combined with the existing summary. Recent messages are retained separately.
6. The updated summary and summary progress are saved with the thread.
Note: The summary does not replace all conversation history. The current implementation can include both the existing summary and selected recent messages in an AI request. The recent-history selection is also limited by configured message and character budgets.
Authentication Flow
User Signup / Login
        |
        v
Backend validates credentials
        |
        v
Password verified using Bcrypt
        |
        v
Access Token + Refresh Token generated
        |
        +------------------------------+
        |                              |
        v                              v
Access Token in Frontend         Refresh Token in
Memory                           HttpOnly Cookie
        |                              |
        v                              |
Authenticated API Requests            |
        |                              |
        v                              |
Access Token expires                  |
        |                              |
        v                              |
Axios Interceptor requests new access token
        |
        v
User continues session
AI Chat Request Flow
User sends a message
        |
        v
Frontend sends message, thread ID and mode
        |
        v
Backend rate limiter and authentication
        |
        v
Backend verifies thread ownership
        |
        v
Load thread and its saved mode
        |
        v
Prepare AI context:
- Mode-specific system prompt
- Existing summary, if available
- Selected previous user and assistant messages
- Current user message
        |
        v
Send prepared messages to OpenRouter
        |
        v
Receive AI response (use model fallback if needed)
        |
        v
Save user and assistant messages in MongoDB
        |
        v
Check whether rolling summarization is needed
        |
        v
Return response to frontend
Voice Input Flow
User records audio
        |
        v
Frontend uploads audio
        |
        v
Backend receives and validates audio using Multer
        |
        v
Sarvam AI Speech-to-Text API
        |
        v
Transcript returned to frontend
        |
        v
User can send the transcribed text as a chat message
Project Structure
Bodhi-AI/
├── Backend/
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── authValidation.js
│   │   ├── rateLimiter.js
│   │   └── upload.js
│   ├── models/
│   │   └── Thread.js
│   ├── routes/
│   │   ├── chat.js
│   │   └── user.js
│   ├── utils/
│   │   ├── aiModes.js
│   │   ├── memory.js
│   │   ├── openai.js
│   │   └── token.js
│   ├── server.js
│   └── package.json
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── Chat.jsx
│   │   ├── ChatWindow.jsx
│   │   ├── Login.jsx
│   │   ├── Signin.jsx
│   │   ├── Sidebar.jsx
│   │   ├── ProfileCard.jsx
│   │   ├── SettingsModal.jsx
│   │   └── MyContext.jsx
│   ├── index.html
│   ├── vite.config.js
│   ├── vercel.json
│   └── package.json
├── vercel.json
└── README.md
Getting Started
Prerequisites
- Node.js v18 or later
- MongoDB Atlas account (or a MongoDB instance)
- OpenRouter API key
- Sarvam AI API key
1. Clone the repository
git clone https://github.com/yourusername/bodhi-ai.git
cd bodhi-ai
2. Install backend dependencies
cd Backend
npm install
3. Install frontend dependencies
cd ../Frontend
npm install
Environment Variables
Backend
Create a .env file inside the Backend directory:
MONGODB_URL=your_mongodb_connection_string

JWT_SECRET=your_jwt_secret
JWT_EXPIRE=your_access_token_expiry

REFRESH_TOKEN_SECRET=your_refresh_token_secret
REFRESH_TOKEN_EXPIRE=your_refresh_token_expiry

OPENAI_API_KEY=your_openrouter_api_key
SARVAM_API_KEY=your_sarvam_api_key

CLIENT_URL=http://localhost:5173
NODE_ENV=development
Frontend
Create a .env file inside the Frontend directory:
VITE_API_URL=http://localhost:5000
Important: Never commit .env files or expose API keys, JWT secrets, database credentials, or other sensitive information publicly.
Run Locally
Start the backend
cd Backend
npm install
node server.js
Or use nodemon during development:
npx nodemon server.js
Backend: http://localhost:5000
Start the frontend
Open another terminal:
cd Frontend
npm install
npm run dev
Frontend: http://localhost:5173
Deployment
Frontend — Vercel
1. Import the GitHub repository into Vercel.
2. Set the project root directory to Frontend.
3. Set the build command to npm run build.
4. Set the output directory to dist.
5. Configure VITE_API_URL with the deployed backend URL.
6. Deploy the frontend.
Backend — Render
1. Create a Web Service connected to the GitHub repository.
2. Configure the backend root directory and start command according to the repository setup.
3. Add all required backend environment variables in Render.
4. Set CLIENT_URL to the deployed frontend URL.
5. Deploy the backend.
Configure environment variables in the hosting provider dashboard. Do not commit .env files.
API Routes
The following are the main routes. Check the backend route files for the complete route definitions and any additional endpoints.
Authentication and User
Method	Route	Description
POST	/signin	Create a new user account
POST	/login	Authenticate user
GET	/user	Get authenticated user information
POST	/change-password	Change account password
POST	/refresh-token	Generate a new access token
POST	/logout	Logout and invalidate refresh token
Chat and Threads
Method	Route	Description
POST	/api/chat	Send a message and receive an AI response
POST	/api/transcribe	Convert uploaded audio to text
GET	/api/thread	Get the user's conversation threads
GET	/api/thread/:threadId	Get a conversation thread
DELETE	/api/thread/:threadId	Delete a conversation thread
PATCH	/api/thread/:threadId/mode	Update a thread's AI mode
Security
Bodhi AI includes the following security measures:
- JWT-based authentication
- Short-lived access tokens held in frontend memory
- Refresh tokens stored in HttpOnly cookies
- Bcrypt password hashing
- Automatic access-token refresh
- Signup, login, API, and AI rate limiting
- Authentication and authorization checks for protected routes
- Thread ownership checks
- Helmet security headers
- CORS origin restrictions
- NoSQL injection sanitization
- Server-side input validation
- Audio file type and size validation
Database
MongoDB with Mongoose is used to store user and conversation data.
User data
- Username and email
- Hashed password
- Refresh-token information
- Subscription plan
- Conversation threads
Thread data
- Thread identifier and title
- Messages and timestamps
- Selected AI mode
- Conversation summary
- Summary message count
- Thread creation and update dates
Message data
- role — user or assistant
- content — message text
- timestamp — message creation time
Subscription Plans
The application currently includes a subscription-plan interface:
Plan	Price	Status
Free	₹0 / month	Available
Pro	₹199 / month	Coming Soon
Ultra	Displayed in UI	Coming Soon
Note: Paid-plan payment and upgrade processing are not yet implemented.
Future Improvements
- Retrieval-Augmented Generation (RAG) with a vector database and trusted knowledge sources.
- More AI providers and improved provider-level failure handling.
- Better evaluation of AI responses and conversation-summary quality.
- Subscription payment and plan management.
License
This project is developed for educational, learning, and portfolio purposes.
