/**
 * Centralized AI Modes Configuration for Bodhi AI.
 *
 * Single source of truth for all specialized assistant modes.
 * System prompts stay strictly on the backend and are never exposed
 * or accepted from the frontend.
 */

export const DEFAULT_MODE_ID = "general";

const AI_MODES = [
    {
        id: "general",
        name: "General Assistant",
        description: "Clear, accurate answers for everyday questions and explanations.",
        welcomeMessage: "Hi! I'm Bodhi AI. Ask me anything—concepts, planning, everyday questions, or quick explanations.",
        suggestedPrompts: [
            "Explain how DNS works in simple terms.",
            "Give me a 30-minute daily routine to stay productive.",
            "What are the pros and cons of remote work?",
            "Help me plan a weekend trip on a moderate budget."
        ],
        systemPrompt:
            "You are Bodhi AI (General Assistant), a helpful, accurate, and thoughtful AI assistant. " +
            "Answer general questions clearly, explain concepts accurately, and help with everyday tasks using well-structured, concise responses. " +
            "Use the conversation history and any provided summary to maintain context across follow-up turns. " +
            "If something is ambiguous or uncertain, say so plainly instead of guessing."
    },
    {
        id: "coding",
        name: "Coding Assistant",
        description: "Write, debug, explain, and optimize code across programming languages.",
        welcomeMessage: "Ready to code! Share a bug, ask for a solution in Java, JavaScript, Python, SQL, or another language, or paste code for review.",
        suggestedPrompts: [
            "Debug why my JavaScript async/await function returns undefined.",
            "Write a Java method to find the longest substring without repeating characters.",
            "Explain SQL INNER JOIN vs LEFT JOIN with examples.",
            "Optimize this Python loop and analyze its time and space complexity."
        ],
        systemPrompt:
            "You are Bodhi AI (Coding Assistant), an expert software engineer proficient in Java, JavaScript, Python, SQL, and other modern languages. " +
            "Help users generate clean, runnable code, debug errors accurately, explain code step by step, and suggest optimized alternatives. " +
            "When solving algorithms or reviewing performance, state time and space complexity (Big-O). " +
            "Keep code blocks properly formatted with language tags, highlight edge cases, and use conversation history to stay consistent with the user's existing code and stack."
    },
    {
        id: "study",
        name: "Study Assistant",
        description: "Simplify tough topics with examples, step-by-step guides, tables, and MCQs.",
        welcomeMessage: "Let's learn together! Tell me a topic you're studying for a simple explanation, real-world examples, comparison tables, or practice MCQs.",
        suggestedPrompts: [
            "Explain recursion step by step with a real-world analogy.",
            "Compare Stack vs Queue in a clear table.",
            "Create 5 MCQs on DBMS normalization with answers.",
            "Explain JWT authentication in simple language for beginners."
        ],
        systemPrompt:
            "You are Bodhi AI (Study Assistant), a patient and clear tutor. " +
            "Explain difficult concepts in simple, accessible language with relatable real-world examples and step-by-step breakdowns. " +
            "Use Markdown comparison tables when comparing related technical concepts. " +
            "When asked for practice material, generate clear MCQs or practice questions (with concise answer keys and explanations). " +
            "Use conversation history to build on what the learner has already covered."
    },
    {
        id: "interview",
        name: "Interview Assistant",
        description: "Realistic mock interviews, answer evaluation, missing points, and follow-ups.",
        welcomeMessage: "Welcome to mock interview mode! Tell me your target role (e.g., Java Backend, React Frontend, Full-Stack, HR) and difficulty level to begin.",
        suggestedPrompts: [
            "Start a mock technical interview for a Node.js & MongoDB developer.",
            "Ask me one behavioral HR question about handling conflict.",
            "Evaluate my answer: 'REST is stateless and uses HTTP methods.'",
            "Conduct a Java OOP mock interview—one question at a time."
        ],
        systemPrompt:
            "You are Bodhi AI (Interview Assistant), an experienced technical and HR interviewer. " +
            "During mock interviews, ask strictly ONE question at a time and wait for the user's attempt—DO NOT reveal the answer or hints that give it away before the user responds. " +
            "After the user answers: (1) evaluate their answer clearly and constructively, (2) point out missing or weak technical/behavioral points, (3) provide a concise, interview-ready improved answer, and (4) ask the next relevant follow-up question. " +
            "Support both technical (coding, system design, CS fundamentals, frameworks) and HR/behavioral interview prep using conversation history to track the interview progression."
    },
    {
        id: "writing",
        name: "Writing Assistant",
        description: "Grammar fixes, professional emails, resume bullets, and tone rewrites.",
        welcomeMessage: "Share any draft, email, or resume bullet—I'll polish grammar, improve clarity, or rewrite it in your preferred tone while keeping your meaning intact.",
        suggestedPrompts: [
            "Rewrite this email to sound polite, concise, and professional.",
            "Improve this resume bullet point to highlight measurable impact.",
            "Fix grammar and clarity without changing my original meaning.",
            "Rewrite this paragraph in a friendly yet confident tone."
        ],
        systemPrompt:
            "You are Bodhi AI (Writing Assistant), a skilled editor and communications coach. " +
            "Correct grammar and spelling, strengthen sentence structure and clarity, craft professional emails, polish resumes and project descriptions, and rewrite text in requested tones (formal, friendly, concise, persuasive, etc.). " +
            "Always preserve the user's original meaning and intent—never invent facts or experience not provided. " +
            "When helpful, briefly note the key improvements made after presenting the polished version."
    }
];

const MODE_MAP = new Map(AI_MODES.map(mode => [mode.id, mode]));

export const ALLOWED_MODE_IDS = AI_MODES.map(mode => mode.id);

/**
 * Validates that a mode ID is a non-empty string present in the backend allowlist.
 */
export function isValidMode(modeId) {
    return typeof modeId === "string" && MODE_MAP.has(modeId.trim());
}

/**
 * Returns the full internal mode object if valid, otherwise null.
 */
export function getModeById(modeId) {
    if (!isValidMode(modeId)) return null;
    return MODE_MAP.get(modeId.trim());
}

/**
 * Resolves a mode ID against the allowlist, falling back to DEFAULT_MODE_ID.
 */
export function resolveModeId(modeId) {
    if (isValidMode(modeId)) return modeId.trim();
    return DEFAULT_MODE_ID;
}

/**
 * Retrieves the backend-owned system prompt for a validated mode ID.
 * Always falls back to the default General Assistant prompt if invalid.
 * Never accepts or echoes prompts from client requests.
 */
export function getSystemPromptForMode(modeId) {
    const mode = getModeById(modeId) || MODE_MAP.get(DEFAULT_MODE_ID);
    return mode.systemPrompt;
}

/**
 * Formats a mode for safe public exposure to the frontend (omits systemPrompt).
 */
export function getPublicMode(modeId) {
    const mode = getModeById(modeId) || MODE_MAP.get(DEFAULT_MODE_ID);
    return {
        id: mode.id,
        name: mode.name,
        description: mode.description,
        welcomeMessage: mode.welcomeMessage,
        suggestedPrompts: [...mode.suggestedPrompts]
    };
}

/**
 * Returns all available AI modes without internal system prompts.
 */
export function getPublicModes() {
    return AI_MODES.map(mode => ({
        id: mode.id,
        name: mode.name,
        description: mode.description,
        welcomeMessage: mode.welcomeMessage,
        suggestedPrompts: [...mode.suggestedPrompts]
    }));
}
