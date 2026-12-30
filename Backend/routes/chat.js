import express from 'express';
import { Thread, User } from '../models/Thread.js';
import getOpenAPIResponse from '../utils/openai.js';
import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import 'dotenv/config';
import { aiLimiter } from "../middleware/rateLimiter.js";
import upload from "../middleware/upload.js";
import authMiddleware from "../middleware/authMiddleware.js";
import {
    MEMORY_CONFIG,
    buildConversationMessages,
    shouldSummarizeThread,
    summarizeOlderMessages
} from "../utils/memory.js";
import {
    DEFAULT_MODE_ID,
    ALLOWED_MODE_IDS,
    isValidMode,
    resolveModeId,
    getSystemPromptForMode,
    getPublicModes
} from "../utils/aiModes.js";

const router = express.Router();

function isValidThreadId(threadId) {
    if (typeof threadId !== "string") return false;
    const trimmed = threadId.trim();
    if (!trimmed || trimmed.length > 128) return false;
    return !/[\u0000-\u001F\u007F]/.test(trimmed);
}


// --- Sarvam AI Speech-to-Text Route ---
router.post("/transcribe",aiLimiter,authMiddleware, upload.single('audio'), async (req, res) => {
    
        if (!req.file) {
            return res.status(400).json({
                error: "No audio file uploaded",
            });
        }

        try {

            const form = new FormData();

            form.append(
                "file",
                fs.createReadStream(req.file.path)
            );

            form.append("model", "saaras:v3");

            form.append("language_code", "en-IN");

            const sarvamResponse = await axios.post(

                "https://api.sarvam.ai/speech-to-text",

                form,

                {

                    headers: {
                        ...form.getHeaders(),
                        "api-subscription-key":
                            process.env.SARVAM_API_KEY,
                    },

                    timeout: 30000,

                }

            );

            // Async delete
            await fs.promises.unlink(req.file.path);

            return res.json({

                transcript:
                    sarvamResponse.data.transcript,

            });

        } catch (err) {

            if (
                req.file &&
                fs.existsSync(req.file.path)
            ) {
                await fs.promises.unlink(req.file.path);
            }

            console.error(
                "Sarvam Error:",
                err.response?.data || err.message
            );

            return res.status(500).json({

                error: "Failed to transcribe audio",

            });

        }

    }
);

// --- AI Modes Metadata ---
// Exposes mode IDs, display names, descriptions, welcome messages, and suggested prompts.
// System prompts remain strictly backend-only and are never returned.
router.get("/modes", authMiddleware, (req, res) => {
    res.json({
        defaultMode: DEFAULT_MODE_ID,
        modes: getPublicModes()
    });
});

// --- Chat & Thread Management ---

// Get all threads for the user
router.get("/thread", authMiddleware,async (req, res) => {

    try {
        const user = req.user;
        const sortedThreads = [...(user.threads || [])]
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
            .map(thread => {
                const obj = typeof thread.toObject === "function" ? thread.toObject() : { ...thread };
                return {
                    ...obj,
                    mode: resolveModeId(obj.mode)
                };
            });
        res.json(sortedThreads);
    } catch (err) {
        res.status(500).json("failed to fetch threads");
    }
});

// Get specific thread history
router.get("/thread/:threadId",authMiddleware, async (req, res) => {
    const { threadId } = req.params;
    if (!isValidThreadId(threadId)) {
        return res.status(400).json({ error: "Invalid threadId" });
    }
    const cleanThreadId = threadId.trim();

    try {
        const user = req.user;
        if (!user) return res.status(404).json({ error: "User not found" });
        let thread = (user.threads || []).find(t => t.threadId === cleanThreadId);

        if (!thread) return res.status(404).json({ error: "Thread not found" });
        const messages = Array.isArray(thread.messages) ? thread.messages : [];
        if (req.query.includeMeta === "true") {
            return res.json({
                threadId: thread.threadId,
                title: thread.title,
                mode: resolveModeId(thread.mode),
                summary: thread.summary || "",
                messages
            });
        }
        res.json(messages);
    } catch (err) {
        res.status(500).json("failed to fetch thread");
    }
});

// Update an existing thread's saved AI mode (validated & persisted before subsequent messages)
router.patch("/thread/:threadId/mode", authMiddleware, async (req, res) => {
    const { threadId } = req.params;
    const { mode } = req.body || {};

    if (!isValidThreadId(threadId)) {
        return res.status(400).json({ error: "Invalid threadId" });
    }

    if (!isValidMode(mode)) {
        return res.status(400).json({
            error: "Invalid AI mode",
            allowedModes: ALLOWED_MODE_IDS
        });
    }

    const cleanThreadId = threadId.trim();
    const cleanMode = mode.trim();

    try {
        const user = req.user;
        const thread = (user.threads || []).find(t => t.threadId === cleanThreadId);
        if (!thread) {
            return res.status(404).json({ error: "Thread not found" });
        }

        thread.mode = cleanMode;
        thread.updatedAt = new Date();
        user.markModified('threads');
        await user.save();

        res.json({
            threadId: thread.threadId,
            mode: cleanMode
        });
    } catch (err) {
        console.error("Error in PATCH /thread/:threadId/mode:", err);
        res.status(500).json({ error: "Failed to update thread mode" });
    }
});

// Delete a thread
router.delete("/thread/:threadId",authMiddleware, async (req, res) => {
    const { threadId } = req.params;
    if (!isValidThreadId(threadId)) {
        return res.status(400).json({ error: "Invalid threadId" });
    }
    const cleanThreadId = threadId.trim();

    try {
        const user = req.user;
        const threadIndex = (user.threads || []).findIndex(t => t.threadId === cleanThreadId);
        if (threadIndex === -1) return res.status(404).json({ error: "Thread not found" });

        user.threads.splice(threadIndex, 1);
        user.markModified('threads');
        await user.save();

        res.status(200).json({ success: "Thread deleted successfully" });
    } catch (err) {
        res.status(500).json({ error: "failed to delete thread" });
    }
});

// OpenRouter Chat Interaction (with Conversation Memory + Multiple AI Modes)
router.post("/chat", aiLimiter,authMiddleware, async (req, res) => {
    const { threadId, message, mode } = req.body || {};
    // Explicitly ignore any client-supplied system prompt fields (never trusted)

    if (!isValidThreadId(threadId)) {
        return res.status(400).json({ error: "Invalid or missing threadId" });
    }

    if (typeof message !== "string" || !message.trim()) {
        return res.status(400).json({ error: "missing required field" });
    }

    // Validate requested mode strictly against backend allowlist when provided
    if (mode !== undefined && mode !== null && !isValidMode(mode)) {
        return res.status(400).json({
            error: "Invalid AI mode",
            allowedModes: ALLOWED_MODE_IDS
        });
    }

    const cleanThreadId = threadId.trim();
    const cleanMessage = message.trim();

    try {
        let user = req.user;
        if (!user.threads) user.threads = [];

        // Strictly scoped to the authenticated user's embedded threads
        let thread = user.threads.find(t => t.threadId === cleanThreadId);

        // Determine active mode with strict per-thread isolation:
        // - Existing thread: ALWAYS use the thread's saved mode in MongoDB (older threads without mode -> "general").
        //   Mode changes on existing threads must be explicitly persisted via PATCH /api/thread/:threadId/mode.
        // - New thread: use validated requested mode, or default to "general".
        const activeMode = thread
            ? resolveModeId(thread.mode)
            : (mode !== undefined && mode !== null ? mode.trim() : DEFAULT_MODE_ID);

        // Retrieve backend-owned system prompt strictly by validated mode ID
        const systemPrompt = getSystemPromptForMode(activeMode);

        // Snapshot prior history BEFORE mutating thread so failed AI calls never save orphans/duplicates
        const priorMessages = thread && Array.isArray(thread.messages)
            ? thread.messages.slice()
            : [];
        const existingSummary = thread?.summary || "";

        // Construct messages payload: mode system prompt -> optional summary -> recent history -> latest user message
        const conversationMessages = buildConversationMessages({
            query: cleanMessage,
            conversationHistory: priorMessages,
            conversationSummary: existingSummary,
            systemPrompt,
            maxHistoryMessages: MEMORY_CONFIG.maxMessages,
            maxHistoryChars: MEMORY_CONFIG.maxHistoryChars
        });

        // Query existing OpenRouter integration with the same configured model(s)
        let assistantReply;
        try {
            assistantReply = await getOpenAPIResponse(conversationMessages);
        } catch (aiErr) {
            console.error("OpenRouter error in /chat:", aiErr.message);
            return res.status(502).json({ error: "AI service temporarily unavailable. Please try again." });
        }

        // Persist latest user + assistant messages ONLY after successful AI response
        // Re-check thread reference so concurrent requests never create duplicate threadId entries
        if (!thread) {
            thread = user.threads.find(t => t.threadId === cleanThreadId);
        }
        if (!thread) {
            const titleSnippet = cleanMessage.substring(0, 30);
            user.threads.push({
                threadId: cleanThreadId,
                title: cleanMessage.length > 30 ? `${titleSnippet}...` : titleSnippet,
                mode: activeMode,
                messages: [],
                summary: "",
                summaryMessageCount: 0
            });
            thread = user.threads[user.threads.length - 1];
        } else if (!isValidMode(thread.mode)) {
            // Backfill legacy threads missing a mode field without overwriting valid saved modes
            thread.mode = DEFAULT_MODE_ID;
        }

        thread.messages.push(
            { role: "user", content: cleanMessage, mode: activeMode },
            { role: "assistant", content: assistantReply, mode: activeMode }
        );
        thread.updatedAt = new Date();

        // Optional rolling summary for long threads (fails gracefully without interrupting chat)
        if (shouldSummarizeThread(thread.messages.length, thread.summaryMessageCount)) {
            const summarizeUpTo = thread.messages.length - MEMORY_CONFIG.keepRecentAfterSummary;
            const startIndex = Math.max(0, thread.summaryMessageCount || 0);
            const messagesToSummarize = thread.messages.slice(startIndex, summarizeUpTo);

            const updatedSummary = await summarizeOlderMessages({
                existingSummary: thread.summary || "",
                messagesToSummarize,
                callLLM: getOpenAPIResponse
            });

            if (updatedSummary) {
                thread.summary = updatedSummary;
                thread.summaryMessageCount = summarizeUpTo;
            }
        }

        user.markModified('threads');
        await user.save();

        res.json({
            reply: assistantReply,
            mode: activeMode
        });

    } catch (err) {
        console.error("Error in /chat:", err);
        res.status(500).json({ error: "Internal server error" });
    }
});

export default router;
