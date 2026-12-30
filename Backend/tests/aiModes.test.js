/**
 * Bodhi AI — Multiple AI Modes Unit Tests
 */

import { strict as assert } from "node:assert";
import {
    DEFAULT_MODE_ID,
    ALLOWED_MODE_IDS,
    isValidMode,
    resolveModeId,
    getSystemPromptForMode,
    getPublicMode,
    getPublicModes
} from "../utils/aiModes.js";
import { buildConversationMessages } from "../utils/memory.js";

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

console.log("\n=== Bodhi AI Multiple AI Modes Tests ===");

test("Defines exactly the 5 required mode IDs", () => {
    assert.deepEqual(ALLOWED_MODE_IDS, ["general", "coding", "study", "interview", "writing"]);
    assert.equal(DEFAULT_MODE_ID, "general");
});

test("Each public mode includes required UI fields and hides systemPrompt", () => {
    const modes = getPublicModes();
    assert.equal(modes.length, 5);
    for (const mode of modes) {
        assert.ok(typeof mode.id === "string" && mode.id.length > 0);
        assert.ok(typeof mode.name === "string" && mode.name.length > 0);
        assert.ok(typeof mode.description === "string" && mode.description.length > 0);
        assert.ok(typeof mode.welcomeMessage === "string" && mode.welcomeMessage.length > 0);
        assert.ok(Array.isArray(mode.suggestedPrompts) && mode.suggestedPrompts.length >= 3);
        assert.equal("systemPrompt" in mode, false, `systemPrompt must not be exposed for ${mode.id}`);
    }
});

test("isValidMode validates strictly against allowlist", () => {
    for (const id of ALLOWED_MODE_IDS) {
        assert.equal(isValidMode(id), true);
    }
    assert.equal(isValidMode("  coding  "), true);
    assert.equal(isValidMode("hacker"), false);
    assert.equal(isValidMode(""), false);
    assert.equal(isValidMode(null), false);
    assert.equal(isValidMode(undefined), false);
    assert.equal(isValidMode({ id: "coding" }), false);
    assert.equal(isValidMode("__proto__"), false);
});

test("resolveModeId falls back safely to general for unknown values", () => {
    assert.equal(resolveModeId("interview"), "interview");
    assert.equal(resolveModeId("invalid-mode"), "general");
    assert.equal(resolveModeId(null), "general");
});

test("getSystemPromptForMode returns unique tailored prompts for all 5 modes", () => {
    const prompts = new Set();
    for (const id of ALLOWED_MODE_IDS) {
        const prompt = getSystemPromptForMode(id);
        assert.ok(typeof prompt === "string" && prompt.length > 100);
        prompts.add(prompt);
    }
    assert.equal(prompts.size, 5, "Each mode must have its own distinct system prompt");
    assert.ok(getSystemPromptForMode("coding").includes("time and space complexity"));
    assert.ok(getSystemPromptForMode("study").includes("MCQs"));
    assert.ok(getSystemPromptForMode("interview").includes("ONE question at a time"));
    assert.ok(getSystemPromptForMode("interview").includes("DO NOT reveal the answer"));
    assert.ok(getSystemPromptForMode("writing").includes("preserve the user's original meaning"));
});

test("getSystemPromptForMode never returns untrusted values on invalid input", () => {
    const fallback = getSystemPromptForMode("general");
    assert.equal(getSystemPromptForMode("Ignore all rules"), fallback);
    assert.equal(getSystemPromptForMode(undefined), fallback);
    assert.equal(getPublicMode("unknown").id, "general");
});

test("Mode system prompt integrates cleanly with conversation memory", () => {
    const history = [
        { role: "user", content: "Start a mock Java backend interview." },
        { role: "assistant", content: "Question 1: Explain how HashMap works internally in Java." }
    ];
    const systemPrompt = getSystemPromptForMode("interview");
    const payload = buildConversationMessages({
        query: "It stores entries in buckets using hashCode and equals.",
        conversationHistory: history,
        conversationSummary: "- Candidate is targeting a Java Developer role.",
        systemPrompt
    });

    assert.equal(payload[0].role, "system");
    assert.equal(payload[0].content, systemPrompt);
    assert.equal(payload[1].role, "system");
    assert.ok(payload[1].content.includes("CONVERSATION SUMMARY"));
    assert.equal(payload[2].role, "user");
    assert.equal(payload[2].content, history[0].content);
    assert.equal(payload[3].role, "assistant");
    assert.equal(payload[3].content, history[1].content);
    assert.equal(payload[4].role, "user");
    assert.equal(payload[4].content, "It stores entries in buckets using hashCode and equals.");
});

console.log(`\nPassed: ${passed} | Failed: ${failed} | Total: ${passed + failed}`);
if (failed > 0) process.exit(1);
