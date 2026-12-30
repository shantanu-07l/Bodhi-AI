/**
 * Conversation Memory Utility for Bodhi AI.
 *
 * Provides:
 * 1. Token-budget-aware sliding window selection (preserving chronological order).
 * 2. Deduplication guards so the latest user message is never sent twice.
 * 3. Ordered LLM messages assembly (system prompt -> optional summary -> history -> latest user message).
 * 4. Optional rolling conversation summarization for very long threads.
 */

export const MEMORY_CONFIG = {
    maxMessages: 18,             // Latest 18 prior messages (within 15-20 window)
    maxHistoryChars: 16000,      // ~4,000 tokens budget for history (1 token ≈ 4 chars)
    maxSingleMessageChars: 4000, // Cap an abnormally huge historical message
    summaryTriggerCount: 24,     // Summarize once unsummarized older messages reach this count
    keepRecentAfterSummary: 12,  // Keep this many latest messages verbatim after summarizing
    maxSummaryChars: 1500        // Keep stored summary compact inside User.threads[]
};

export const DEFAULT_SYSTEM_PROMPT =
    "You are Bodhi AI, a helpful, clear, and knowledgeable AI assistant. " +
    "Use the conversation history and any provided summary to remember context from earlier turns in the same conversation, " +
    "answer follow-up questions accurately, and stay concise and well-structured.";

/**
 * Rough token estimate (~4 characters per token for English / mixed text).
 */
export function estimateTokens(text) {
    if (!text || typeof text !== "string") return 0;
    return Math.ceil(text.length / 4);
}

/**
 * Validates and filters raw stored messages into clean { role, content } objects.
 * Only "user" and "assistant" messages with non-empty string content are allowed,
 * keeping system prompts strictly separated from conversation history.
 */
export function sanitizeHistoryMessages(messages) {
    if (!Array.isArray(messages)) return [];

    const cleaned = [];
    for (const msg of messages) {
        if (!msg || typeof msg !== "object") continue;
        if (msg.role !== "user" && msg.role !== "assistant") continue;
        if (typeof msg.content !== "string") continue;

        const trimmed = msg.content.trim();
        if (!trimmed) continue;

        cleaned.push({
            role: msg.role,
            content: trimmed
        });
    }
    return cleaned;
}

/**
 * Selects the most recent conversation history messages within both a message count
 * limit and a character/token budget, preserving exact chronological order.
 *
 * Also guards against duplicate trailing copies of `latestUserMessage` so the
 * current user prompt is guaranteed to appear exactly once in the LLM payload.
 */
export function selectRecentHistory(
    messages,
    {
        maxMessages = MEMORY_CONFIG.maxMessages,
        maxChars = MEMORY_CONFIG.maxHistoryChars,
        maxSingleMessageChars = MEMORY_CONFIG.maxSingleMessageChars,
        latestUserMessage = null
    } = {}
) {
    const cleaned = sanitizeHistoryMessages(messages);
    if (cleaned.length === 0 || maxMessages <= 0 || maxChars <= 0) {
        return [];
    }

    // Remove a trailing duplicate of the latest user message if already present
    if (typeof latestUserMessage === "string" && latestUserMessage.trim()) {
        const normalizedLatest = latestUserMessage.trim();
        while (
            cleaned.length > 0 &&
            cleaned[cleaned.length - 1].role === "user" &&
            cleaned[cleaned.length - 1].content === normalizedLatest
        ) {
            cleaned.pop();
        }
    }

    // Collapse accidental exact consecutive duplicates (same role + identical content)
    const deduped = [];
    for (const msg of cleaned) {
        const prev = deduped[deduped.length - 1];
        if (prev && prev.role === msg.role && prev.content === msg.content) {
            continue;
        }
        deduped.push(msg);
    }

    // Walk backward from newest to oldest while respecting count and char/token budget
    const selectedReversed = [];
    let usedChars = 0;

    for (let i = deduped.length - 1; i >= 0; i--) {
        if (selectedReversed.length >= maxMessages) break;

        let content = deduped[i].content;
        if (content.length > maxSingleMessageChars) {
            content = content.slice(0, maxSingleMessageChars) + "... [truncated for context length]";
        }

        if (usedChars + content.length > maxChars) {
            break;
        }

        selectedReversed.push({
            role: deduped[i].role,
            content
        });
        usedChars += content.length;
    }

    return selectedReversed.reverse();
}

/**
 * Builds the ordered OpenRouter `messages` array:
 *   1. System prompt (kept strictly separate from conversation history)
 *   2. Optional rolling conversation summary (for long threads)
 *   3. Previous user/assistant messages in chronological order
 *   4. Latest user message (included exactly once)
 */
export function buildConversationMessages({
    query,
    conversationHistory = [],
    conversationSummary = "",
    systemPrompt = DEFAULT_SYSTEM_PROMPT,
    maxHistoryMessages = MEMORY_CONFIG.maxMessages,
    maxHistoryChars = MEMORY_CONFIG.maxHistoryChars
}) {
    const messages = [
        {
            role: "system",
            content: systemPrompt
        }
    ];

    if (typeof conversationSummary === "string" && conversationSummary.trim()) {
        messages.push({
            role: "system",
            content:
                `=== CONVERSATION SUMMARY (EARLIER TURNS) ===\n` +
                `${conversationSummary.trim().slice(0, MEMORY_CONFIG.maxSummaryChars)}\n` +
                `=== END OF CONVERSATION SUMMARY ===\n` +
                `Use this summary only to remember facts and context from earlier in this conversation.`
        });
    }

    const normalizedQuery = typeof query === "string" ? query.trim() : "";
    const recentHistory = selectRecentHistory(conversationHistory, {
        maxMessages: maxHistoryMessages,
        maxChars: maxHistoryChars,
        latestUserMessage: normalizedQuery
    });

    for (const msg of recentHistory) {
        messages.push({
            role: msg.role,
            content: msg.content
        });
    }

    messages.push({
        role: "user",
        content: normalizedQuery || query
    });

    return messages;
}

/**
 * Determines whether the thread has accumulated enough unsummarized older messages
 * to generate/refresh a rolling summary without touching recent verbatim turns.
 */
export function shouldSummarizeThread(
    totalMessages,
    summaryMessageCount = 0,
    {
        summaryTriggerCount = MEMORY_CONFIG.summaryTriggerCount,
        keepRecentAfterSummary = MEMORY_CONFIG.keepRecentAfterSummary
    } = {}
) {
    if (typeof totalMessages !== "number" || totalMessages <= keepRecentAfterSummary) {
        return false;
    }
    const unsummarizedCount = totalMessages - Math.max(0, summaryMessageCount || 0);
    return unsummarizedCount >= summaryTriggerCount;
}

/**
 * Builds the OpenRouter prompt messages to condense older conversation turns
 * into a concise rolling summary.
 */
export function buildSummaryPrompt(existingSummary = "", messagesToSummarize = []) {
    const cleaned = sanitizeHistoryMessages(messagesToSummarize);
    const transcript = cleaned
        .map(m => `${m.role === "user" ? "User" : "Assistant"}: ${m.content.slice(0, 600)}`)
        .join("\n");

    const promptParts = [];
    if (existingSummary && existingSummary.trim()) {
        promptParts.push(`Existing summary:\n${existingSummary.trim().slice(0, MEMORY_CONFIG.maxSummaryChars)}`);
    }
    promptParts.push(`New conversation messages to incorporate:\n${transcript}`);

    return [
        {
            role: "system",
            content: "Summarize the key facts from this conversation so Bodhi AI can remember context later. Include the user's stated preferences/details, main topics discussed, questions answered, and any pending items. Keep it factual, concise, and under 180 words as plain bullet points."
        },
        {
            role: "user",
            content: promptParts.join("\n\n")
        }
    ];
}

/**
 * Updates a thread's rolling summary using the existing OpenRouter helper.
 * Fails gracefully by returning null so a summary failure never interrupts chat.
 */
export async function summarizeOlderMessages({
    existingSummary = "",
    messagesToSummarize = [],
    callLLM
}) {
    if (typeof callLLM !== "function" || !Array.isArray(messagesToSummarize) || messagesToSummarize.length === 0) {
        return null;
    }

    try {
        const promptMessages = buildSummaryPrompt(existingSummary, messagesToSummarize);
        const summaryText = await callLLM(promptMessages);
        if (typeof summaryText !== "string" || !summaryText.trim()) {
            return null;
        }
        return summaryText.trim().slice(0, MEMORY_CONFIG.maxSummaryChars);
    } catch (err) {
        console.warn("[Memory] Rolling summarization skipped:", err.message);
        return null;
    }
}
