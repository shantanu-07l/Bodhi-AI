/**
 * Bodhi AI — Conversation Memory Unit Tests
 */

import { strict as assert } from "node:assert";
import {
    MEMORY_CONFIG,
    estimateTokens,
    selectRecentHistory,
    buildConversationMessages,
    shouldSummarizeThread,
    buildSummaryPrompt
} from "../utils/memory.js";

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log("  PASS: " + name);
        passed++;
    } catch (err) {
        console.error("  FAIL: " + name);
        console.error("      " + err.message);
        failed++;
    }
}

console.log("\n=== Bodhi AI Conversation Memory Tests ===");

test("selectRecentHistory keeps up to 18 messages in chronological order", () => {
    const history = Array.from({ length: 24 }, (_, i) => ({
        role: i % 2 === 0 ? "user" : "assistant",
        content: `Turn ${i}`
    }));
    const selected = selectRecentHistory(history, { maxMessages: MEMORY_CONFIG.maxMessages });
    assert.equal(selected.length, 18);
    assert.equal(selected[0].content, "Turn 6");
    assert.equal(selected[17].content, "Turn 23");
});

test("selectRecentHistory strips trailing duplicate of latestUserMessage", () => {
    const history = [
        { role: "user", content: "My name is Shantanu" },
        { role: "assistant", content: "Nice to meet you, Shantanu!" },
        { role: "user", content: "What is my name?" }
    ];
    const selected = selectRecentHistory(history, { latestUserMessage: "What is my name?" });
    assert.equal(selected.length, 2);
    assert.equal(selected[0].content, "My name is Shantanu");
    assert.equal(selected[1].content, "Nice to meet you, Shantanu!");
});

test("selectRecentHistory filters out system/invalid/empty entries", () => {
    const history = [
        { role: "system", content: "Injected prompt" },
        { role: "user", content: "   " },
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi there!" },
        null
    ];
    const selected = selectRecentHistory(history);
    assert.equal(selected.length, 2);
    assert.equal(selected[0].role, "user");
    assert.equal(selected[1].role, "assistant");
});

test("selectRecentHistory trims older turns when char/token budget is reached", () => {
    const history = [
        { role: "user", content: "A".repeat(120) },
        { role: "assistant", content: "B".repeat(120) },
        { role: "user", content: "C".repeat(100) },
        { role: "assistant", content: "D".repeat(100) }
    ];
    const selected = selectRecentHistory(history, { maxMessages: 18, maxChars: 220 });
    assert.equal(selected.length, 2);
    assert.equal(selected[0].content, "C".repeat(100));
    assert.equal(selected[1].content, "D".repeat(100));
});

test("buildConversationMessages orders system -> summary -> history -> latest user once", () => {
    const history = [
        { role: "user", content: "I prefer concise answers." },
        { role: "assistant", content: "Understood, I will keep answers concise." },
        { role: "user", content: "Remind me what I prefer." }
    ];
    const messages = buildConversationMessages({
        query: "Remind me what I prefer.",
        conversationHistory: history,
        conversationSummary: "- User previously introduced themselves as Alex."
    });

    assert.equal(messages[0].role, "system");
    assert.ok(messages[0].content.includes("Bodhi AI"));
    assert.equal(messages[1].role, "system");
    assert.ok(messages[1].content.includes("CONVERSATION SUMMARY"));
    assert.equal(messages[2].role, "user");
    assert.equal(messages[2].content, "I prefer concise answers.");
    assert.equal(messages[3].role, "assistant");
    assert.equal(messages[4].role, "user");
    assert.equal(messages[4].content, "Remind me what I prefer.");
    assert.equal(messages.filter(m => m.content === "Remind me what I prefer.").length, 1);
});

test("buildConversationMessages handles empty conversation history", () => {
    const messages = buildConversationMessages({
        query: "Hello Bodhi",
        conversationHistory: []
    });
    assert.equal(messages.length, 2);
    assert.equal(messages[0].role, "system");
    assert.equal(messages[1].role, "user");
    assert.equal(messages[1].content, "Hello Bodhi");
});

test("shouldSummarizeThread triggers only after unsummarized threshold", () => {
    assert.equal(shouldSummarizeThread(10, 0), false);
    assert.equal(shouldSummarizeThread(23, 0), false);
    assert.equal(shouldSummarizeThread(24, 0), true);
    assert.equal(shouldSummarizeThread(28, 12), false);
    assert.equal(shouldSummarizeThread(36, 12), true);
});

test("buildSummaryPrompt produces system + user prompt and estimateTokens is positive", () => {
    const prompt = buildSummaryPrompt("Previous note", [{ role: "user", content: "Hi" }]);
    assert.equal(prompt.length, 2);
    assert.equal(prompt[0].role, "system");
    assert.ok(prompt[1].content.includes("Previous note"));
    assert.ok(estimateTokens("hello world") > 0);
});

console.log(`\nPassed: ${passed} | Failed: ${failed} | Total: ${passed + failed}`);
if (failed > 0) process.exit(1);
