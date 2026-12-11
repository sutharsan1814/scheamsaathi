export function parseSchemesFromText(text) {
  if (!text || typeof text !== "string") return [];

  // Split blocks that start with "Scheme Name:" (with optional markdown bullets/bold)
  const blocks = text.split(/(?=(?:^|\n)\s*(?:[-*]\s*)?(?:\*\*)?Scheme Name\s*:)/i);
  const parsed = [];

  for (const block of blocks) {
    const nameMatch = block.match(/Scheme Name\s*:\**\s*(.+)/i);
    if (!nameMatch) continue;

    const benefitMatch = block.match(/Benefit\s*:\**\s*(.+)/i);
    const docsMatch = block.match(/Documents(?:\s+Needed)?\s*:\**\s*(.+)/i);
    const officeMatch = block.match(/Office(?:\s+to\s+Visit)?\s*:\**\s*(.+)/i);
    const verifiedMatch = block.match(/Last Verified\s*:\**\s*(.+)/i);

    const clean = (s) => (s ? s.replace(/\*\*/g, "").trim() : "");
    const docsRaw = clean(docsMatch?.[1]);
    const documents = docsRaw
      ? docsRaw
          .split(/[,;]+/)
          .map((d) => d.trim())
          .filter(Boolean)
      : [];

    parsed.push({
      name_en: clean(nameMatch[1]),
      benefit_en: clean(benefitMatch?.[1]),
      documents,
      office: clean(officeMatch?.[1]),
      last_verified: clean(verifiedMatch?.[1]),
    });
  }

  return parsed;
}
