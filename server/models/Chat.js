const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "bot"], required: true },
    text: { type: String, required: true },
    results: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

const chatSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, default: "New chat" },
    passId: { type: String, unique: true, sparse: true },
    skippedFields: { type: [String], default: [] },
    language: { type: String, enum: ["ta", "tanglish", "en"], default: "tanglish" },
    messages: [messageSchema],
    done: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Chat", chatSchema);
