const express = require("express");
const Chat = require("../models/Chat");
const User = require("../models/User");

const router = express.Router();

router.get("/:passId", async (req, res) => {
  try {
    if (!/^[A-Za-z0-9_-]{10}$/.test(req.params.passId)) {
      return res.status(404).json({ error: "Pass not found" });
    }

    const chat = await Chat.findOne({ passId: req.params.passId, done: true });
    if (!chat) return res.status(404).json({ error: "Pass not found" });

    const user = await User.findById(chat.userId).select("name");
    if (!user) return res.status(404).json({ error: "Pass not found" });

    const resultMessage = [...chat.messages]
      .reverse()
      .find((message) => Array.isArray(message.results?.eligible));
    const eligibleSchemes = resultMessage?.results?.eligible || [];

    res.json({
      passId: chat.passId,
      userName: user.name,
      date: (chat.updatedAt || chat.createdAt).toISOString(),
      eligibleSchemes: eligibleSchemes.map((scheme) => ({
        name_en: scheme.name_en,
        name_ta: scheme.name_ta,
        documents: Array.isArray(scheme.documents) ? scheme.documents : [],
        office: scheme.office || "",
        source_url: scheme.source_url || "",
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load pass" });
  }
});

module.exports = router;
