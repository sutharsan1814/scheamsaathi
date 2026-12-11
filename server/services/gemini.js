const { GoogleGenAI } = require("@google/genai");
const { validateProfile } = require("./profile");

const MODEL = "gemini-3.5-flash-lite";

let ai = null;
function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing in server/.env");
  }
  if (!ai) ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return ai;
}

async function generate(prompt, config = {}) {
  const res = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
    config,
  });
  return res.text;
}

// Pull structured profile fields out of a Tamil / English / Tanglish message
async function extractFields(message, wanted) {
  if (!wanted.length) return {};

  const prompt = `
Extract these fields from the user's message. The message may be Tamil, English, or Tanglish.
Return ONLY a JSON object. Use null for anything not clearly mentioned.

Rules:
- annual_income: integer rupees per YEAR. "2 lakh" -> 200000. "monthly 15000" -> 180000.
- family_size: integer
- occupation: "daily_wage" | "farmer" | "student" | "other"
- gender: "male" | "female" | "other"
- age: integer
- district: Tamil Nadu district name in English, title case

Fields to extract: ${JSON.stringify(wanted)}
Message: ${message}`;

  try {
    const raw = await generate(prompt, {
      responseMimeType: "application/json",
      temperature: 0.1,
    });
    const data = JSON.parse(raw);
    const out = {};
    for (const key of wanted) {
      if (data[key] !== null && data[key] !== undefined && data[key] !== "") {
        out[key] = data[key];
      }
    }
    return out;
  } catch (err) {
    console.error("Field extraction failed:", err.message);
    return {};
  }
}

async function extractDocumentProfile(imageBuffer, mimeType) {
  const prompt = `
Read this image only for the following profile details when they are clearly visible:
annual_income (annual rupees), family_size, occupation, gender, age, and district.
Return only a JSON object with these fields and use null when unclear.
For annual_income, return an object with amount and annual_label_visible.
Set annual_label_visible to true only when the image explicitly labels the amount
as annual income. Otherwise set it to false and do not return that amount.
Do not transcribe or return names, Aadhaar numbers, ration-card numbers, bank/account numbers,
certificate numbers, addresses, or any other document identifiers. Do not infer missing details.
Only treat an amount as annual_income when the document clearly labels it as annual income.
`;
  const raw = await generate(
    [
      { text: prompt },
      { inlineData: { mimeType, data: imageBuffer.toString("base64") } },
    ],
    { responseMimeType: "application/json", temperature: 0.1 },
  );
  const parsed = JSON.parse(raw || "{}");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

  const candidates = {};
  for (const field of ["annual_income", "family_size", "occupation", "gender", "age", "district"]) {
    let value = parsed[field];
    if (field === "annual_income") {
      if (!value || typeof value !== "object" || value.annual_label_visible !== true) continue;
      value = value.amount;
    }
    if (value === null || value === undefined || value === "") continue;
    const checked = validateProfile({ [field]: value }, { allowNull: false });
    if (!checked.error) candidates[field] = checked.profile[field];
  }
  return candidates;
}

const STYLE = {
  ta: "Reply in Tamil script.",
  tanglish: "Reply in Tanglish (Tamil words written in English letters), casual and friendly.",
  en: "Reply in simple English.",
};

// Explain the matched results in a short plain-text intro (no markdown)
async function explainResults(lang, result) {
  const hasEligible = Array.isArray(result?.eligible) && result.eligible.length > 0;
  const prompt = `
You are Scheme Saathi, a friendly helper for Indian families.
Write ONLY a 2-3 sentence plain-text intro.
Do NOT use markdown, asterisks (* or **), bullet points, numbered lists, or headings.
Use ONLY the counts and facts below; never invent schemes, amounts, or rules.
${
  hasEligible
    ? `Mention that ${result.eligible.length} eligible scheme(s) matched and that the scheme cards are shown below.`
    : "Mention that no scheme matched right now and suggest checking with the official office."
}
End by saying the official office makes the final decision.
${STYLE[lang] || STYLE.en}

Counts:
- eligible: ${result?.eligible?.length || 0}
- unknown: ${result?.unknown?.length || 0}
- not_eligible: ${result?.not_eligible?.length || 0}`;

  const text = await generate(prompt, { temperature: 0.3 });
  return (text || "").replace(/\*\*/g, "").replace(/^\s*[-*#]+\s*/gm, "").trim();
}

module.exports = { extractFields, extractDocumentProfile, explainResults };
