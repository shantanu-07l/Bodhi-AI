import mongoose from "mongoose";
import { ALLOWED_MODE_IDS, DEFAULT_MODE_ID } from "../utils/aiModes.js";

const MessageSchema = new mongoose.Schema({
    role: {
        type: String,
        enum: ["user", "assistant"],
        required: true,
    },
    
    content: {
        type: String,
        required: true,
    },
    mode: {
        type: String,
        enum: ALLOWED_MODE_IDS,
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
});

const ThreadSchema = new mongoose.Schema({
    threadId: {
        type: String,
        required: true,
    },
    title: {
        type: String,
        required: true,
    },
    messages: [MessageSchema],
    mode: {
        type: String,
        enum: ALLOWED_MODE_IDS,
        default: DEFAULT_MODE_ID,
    },
    summary: {
        type: String,
        default: "",
    },
    summaryMessageCount: {
        type: Number,
        default: 0,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    }
});

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
    },
    password: {
        type: String,
        required: true,
    },
    refreshToken: {
        type: String,
        default: null,
    },
    plan: {
        type: String,
        enum: ["free", "pro", "ultra"],
        default: "free",
    },
    threads: [ThreadSchema],
    createdAt: {
        type: Date,
        default: Date.now,
    }
});

let Thread = mongoose.model("Thread", ThreadSchema);
let User =  mongoose.model("User", userSchema);

export {Thread, User};
