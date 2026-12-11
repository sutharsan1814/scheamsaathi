const express = require("express");
const { randomBytes } = require("crypto");
const multer = require("multer");
const auth = require("../middleware/auth");
const Chat = require("../models/Chat");
const User = require("../models/User");
const { extractFields, extractDocumentProfile, explainResults } = require("../services/gemini");
const { evaluate, whatIf } = require("../services/matcher");
const { validateProfile } = require("../services/profile");

const router = express.Router();
router.use(auth);

const NEEDED = ["annual_income", "family_size", "occupation", "gender", "age", "district"];

const GREETING =
  "வணக்கம்! நான் Scheme Saathi. உங்கள் குடும்பத்திற்குப் பொருந்தும் அரசுத் திட்டங்களைத் தேட உதவுகிறேன். விவரங்களைத் தட்டச்சு செய்யலாம், 🎙️ மைக் மூலம் பேசலாம் அல்லது 📎 ஆவணப் புகைப்படம் பகிரலாம். புகைப்படங்கள் சேமிக்கப்படாது; ஆதார், ரேஷன் அல்லது வங்கி எண்களைப் பதிலில் காட்டமாட்டோம்.";

const SKIP_TEXT = {
  ta: "தெரியாது / தவிர்க்கிறேன்",
  tanglish: "Theriyaadhu / Skip",
  en: "I don't know / Skip",
};

const QUESTIONS = {
  annual_income: {
    en: "What is your family's approximate annual income?",
    tanglish: "Un kudumba varumaanam yevlo irukum, varushathuku?",
    ta: "உங்கள் குடும்பத்தின் ஆண்டு வருமானம் எவ்வளவு?",
  },
  family_size: {
    en: "How many people live in your household?",
    tanglish: "Un veetula evlo per irukkanga?",
    ta: "உங்கள் வீட்டில் எத்தனை பேர் இருக்கிறார்கள்?",
  },
  occupation: {
    en: "What is your main occupation? (daily wage / farmer / student / other)",
    tanglish: "Un mukkiya velai enna? (daily wage / vivasayam / student / vera)",
    ta: "உங்கள் முக்கியத் தொழில் என்ன? (தினக்கூலி / விவசாயம் / மாணவர் / மற்றவை)",
  },
  gender: {
    en: "What is your gender? (male / female / other)",
    tanglish: "Un paalinam enna? (male / female / other)",
    ta: "உங்கள் பாலினம் என்ன? (ஆண் / பெண் / மற்றவை)",
  },
  age: {
    en: "How old are you?",
    tanglish: "Un vayasu enna?",
    ta: "உங்கள் வயது என்ன?",
  },
  district: {
    en: "Which district do you live in?",
    tanglish: "Neenga entha district la irukeenga?",
    ta: "நீங்கள் எந்த மாவட்டத்தில் வசிக்கிறீர்கள்?",
  },
};

function detectLang(text) {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  const tanglishWords = [
    "naan", "neenga", "un", "enna", "romba", "illa", "irukku",
    "varumanam", "veedu", "velai", "kudumbam", "vayasu", "pannunga",
  ];
  const words = text.toLowerCase().match(/[a-z]+/g) || [];
  return words.some((w) => tanglishWords.includes(w)) ? "tanglish" : "en";
}

function responseLanguage(language, text) {
  return ["ta", "tanglish", "en"].includes(language) ? language : detectLang(text);
}

function nextMissingField(chat, profile) {
  const skipped = new Set(chat.skippedFields || []);
  return NEEDED.find((field) => profile[field] == null && !skipped.has(field)) || null;
}

function chatResponse(chat, profile) {
  const response = chat.toObject();
  response.nextField = nextMissingField(chat, profile);
  return response;
}

async function finishChat(chat, user, lang) {
  const result = evaluate(user.toObject().profile);
  const intro = await explainResults(lang, result);
  chat.messages.push({
    role: "bot",
    text: intro,
    results: { eligible: result.eligible, unknown: result.unknown },
  });
  chat.done = true;
  await chat.save();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

function receivePhoto(req, res, next) {
  upload.single("photo")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "Photo must be 5 MB or smaller" });
    }
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: "Could not read uploaded photo" });
    }
    next(err);
  });
}

// GET /api/chat/list  -> sidebar list of past chats
router.get("/list", async (req, res) => {
  const chats = await Chat.find({ userId: req.userId })
    .select("title done updatedAt")
    .sort({ updatedAt: -1 });
  res.json(chats);
});

// POST /api/chat/new  -> start a new chat
router.post("/new", async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    const chat = await Chat.create({
      userId: req.userId,
      title: "New chat",
      messages: [{ role: "bot", text: GREETING }],
    });
    res.status(201).json(chatResponse(chat, user.profile));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not start a new chat" });
  }
});

// GET /api/chat/:id  -> open one chat
router.get("/:id", async (req, res) => {
  const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
  if (!chat) return res.status(404).json({ error: "Chat not found" });
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(chatResponse(chat, user.profile));
});

// POST /api/chat/:id/message  -> send a message, get bot reply
router.post("/:id/message", async (req, res) => {
  try {
    const text = typeof req.body.message === "string" ? req.body.message.trim() : "";
    if (!text) return res.status(400).json({ error: "Message is empty" });

    const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    if (chat.done) {
      return res.status(400).json({ error: "This chat is finished. Start a new chat." });
    }

    const user = await User.findById(req.userId);
    const lang = responseLanguage(req.body.language, text);
    chat.language = lang;

    // Title the chat from the first user message
    if (chat.title === "New chat") chat.title = text.slice(0, 40);
    chat.messages.push({ role: "user", text });

    // 1. Save any profile fields found in this message
    const missingBefore = NEEDED.filter((f) => user.profile[f] == null);
    if (req.body.answer) {
      const { field, value } = req.body.answer;
      if (field !== nextMissingField(chat, user.profile)) {
        return res.status(400).json({ error: "This quick reply is no longer current" });
      }
      const checked = validateProfile({ [field]: value }, { allowNull: false });
      if (checked.error) return res.status(400).json({ error: checked.error });
      user.profile[field] = checked.profile[field];
      chat.skippedFields = (chat.skippedFields || []).filter((skipped) => skipped !== field);
      user.markModified("profile");
      await user.save();
    } else if (missingBefore.length) {
      const extracted = await extractFields(text, missingBefore);
      for (const [key, value] of Object.entries(extracted)) {
        user.profile[key] = value;
      }
      if (Object.keys(extracted).length) {
        chat.skippedFields = (chat.skippedFields || []).filter((field) => user.profile[field] == null);
        user.markModified("profile");
        await user.save();
      }
    }

    // 2. Ask the next missing question (one at a time)
    const next = nextMissingField(chat, user.profile);
    if (next) {
      const question = QUESTIONS[next][lang] || QUESTIONS[next].en;
      chat.messages.push({ role: "bot", text: question });
      await chat.save();
      return res.json({ chat: chatResponse(chat, user.profile), profile: user.profile });
    }

    // 3. Profile complete: check rules in code, then explain with Gemini
    await finishChat(chat, user, lang);

    res.json({ chat: chatResponse(chat, user.profile), profile: user.profile });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong, please try again" });
  }
});

router.post("/:id/skip", async (req, res) => {
  try {
    const { field } = req.body || {};
    const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    if (chat.done) return res.status(400).json({ error: "This chat is already finished" });
    if (!NEEDED.includes(field)) return res.status(400).json({ error: "Invalid profile field" });

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.profile[field] != null || nextMissingField(chat, user.profile) !== field) {
      return res.status(400).json({ error: "That field cannot be skipped right now" });
    }

    const lang = responseLanguage(req.body.language, "");
    chat.language = lang;
    chat.skippedFields = [...new Set([...(chat.skippedFields || []), field])];
    chat.messages.push({ role: "user", text: SKIP_TEXT[lang] });

    const next = nextMissingField(chat, user.profile);
    if (next) {
      chat.messages.push({ role: "bot", text: QUESTIONS[next][lang] || QUESTIONS[next].en });
      await chat.save();
      return res.json({ chat: chatResponse(chat, user.profile), profile: user.profile });
    }

    await finishChat(chat, user, lang);
    res.json({ chat: chatResponse(chat, user.profile), profile: user.profile });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not skip this question" });
  }
});

router.post("/:id/photo", receivePhoto, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose an image to upload" });
  if (!["image/jpeg", "image/png", "image/webp"].includes(req.file.mimetype)) {
    return res.status(415).json({ error: "Use a JPEG, PNG, or WebP image" });
  }

  try {
    const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    if (chat.done) return res.status(400).json({ error: "This chat is already finished" });

    const candidates = await extractDocumentProfile(req.file.buffer, req.file.mimetype);
    res.json({ candidates });
  } catch (err) {
    console.error("Document image analysis failed:", err.message);
    res.status(500).json({ error: "Could not read the image. Try a clear photo or enter the details manually." });
  }
});

router.post("/:id/photo/confirm", async (req, res) => {
  try {
    const { candidates } = req.body || {};
    const checked = validateProfile(candidates, { allowNull: false });
    if (checked.error) return res.status(400).json({ error: checked.error });
    if (!Object.keys(checked.profile).length) {
      return res.status(400).json({ error: "No readable profile details to confirm" });
    }

    const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    if (chat.done) return res.status(400).json({ error: "This chat is already finished" });
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    for (const [field, value] of Object.entries(checked.profile)) {
      user.profile[field] = value;
    }
    user.markModified("profile");
    await user.save();

    chat.skippedFields = (chat.skippedFields || []).filter(
      (field) => !Object.hasOwn(checked.profile, field),
    );
    chat.messages.push({
      role: "user",
      text: "Confirmed safe profile details from document photo",
    });
    const lang = responseLanguage(req.body.language, "");
    chat.language = lang;

    const next = nextMissingField(chat, user.profile);
    if (next) {
      chat.messages.push({ role: "bot", text: QUESTIONS[next][lang] || QUESTIONS[next].en });
      await chat.save();
      return res.json({ chat: chatResponse(chat, user.profile), profile: user.profile });
    }

    await finishChat(chat, user, lang);
    res.json({ chat: chatResponse(chat, user.profile), profile: user.profile });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not save confirmed profile details" });
  }
});

// POST /api/chat/:id/whatif -> simulate changing one profile field (e.g. annual_income)
router.post("/:id/whatif", async (req, res) => {
  try {
    const { field, value } = req.body || {};
    if (!field || !NEEDED.includes(field)) {
      return res.status(400).json({ error: "Invalid profile field" });
    }

    let parsedValue = value;
    if (["annual_income", "family_size", "age"].includes(field)) {
      if (value === null || value === undefined || String(value).trim() === "") {
        return res.status(400).json({ error: "Please enter a valid number" });
      }
      parsedValue = Number(value);
      if (!Number.isFinite(parsedValue) || parsedValue < 0) {
        return res.status(400).json({ error: "Please enter a valid number" });
      }
    }

    const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
    if (!chat) return res.status(404).json({ error: "Chat not found" });

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    const sim = whatIf(user.toObject().profile, field, parsedValue);
    res.json(sim);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not run what-if check" });
  }
});

// POST /api/chat/:id/pass -> create or reuse this completed chat's public pass ID
router.post("/:id/pass", async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    if (!chat.done) {
      return res.status(400).json({ error: "Complete the eligibility check before creating a pass" });
    }

    if (!chat.passId) {
      chat.passId = randomBytes(8).toString("base64url").slice(0, 10);
      await chat.save();
    }

    res.json({ passId: chat.passId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not create pass" });
  }
});

module.exports = router;
