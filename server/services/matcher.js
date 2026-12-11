// Eligibility is decided here in code, never by the AI.
const schemes = require("../data/schemes.json");

// Maps each rule in schemes.json to the profile field it depends on
const FIELD_FOR_RULE = {
  income_max: "annual_income",
  occupation_in: "occupation",
  gender_in: "gender",
  age_min: "age",
  age_max: "age",
  district_in: "district",
};

const CHECKS = {
  income_max: (v, r) => [v <= r, "Income is within the limit", "Income is above the limit"],
  occupation_in: (v, r) => [r.includes(v), "Occupation matches", "Occupation does not match"],
  gender_in: (v, r) => [r.includes(v), "Gender matches", "Gender does not match"],
  age_min: (v, r) => [v >= r, "Age is eligible", "Too young for this scheme"],
  age_max: (v, r) => [v <= r, "Age is eligible", "Too old for this scheme"],
  district_in: (v, r) => [
    r.map((d) => d.toLowerCase()).includes(String(v).toLowerCase()),
    "District is covered",
    "District is not covered",
  ],
};

function checkOne(profile, scheme) {
  const rules = scheme.eligibility || {};
  const reasons = [];
  let hasUnknown = false;
  let hasFailure = false;

  for (const [rule, value] of Object.entries(rules)) {
    if (value === null || value === undefined) continue;

    const field = FIELD_FOR_RULE[rule];
    if (!field || !CHECKS[rule]) continue;

    const actual = profile[field];
    if (actual === null || actual === undefined) {
      hasUnknown = true;
      continue;
    }

    const [ok, goodMsg, badMsg] = CHECKS[rule](actual, value);
    if (!ok) {
      hasFailure = true;
      reasons.push(badMsg);
    } else {
      reasons.push(goodMsg);
    }
  }

  if (hasFailure) return { status: "not_eligible", reasons };

  if (scheme.verification_note) {
    if (!scheme.is_sample) hasUnknown = true;
    reasons.push(scheme.verification_note);
  }

  return { status: hasUnknown ? "unknown" : "eligible", reasons };
}

function evaluate(profile) {
  const result = { eligible: [], unknown: [], not_eligible: [] };

  for (const scheme of schemes) {
    if (scheme.exclude_from_matching) continue;

    const { status, reasons } = checkOne(profile, scheme);
    result[status].push({
      id: scheme.id,
      name_en: scheme.name_en,
      name_ta: scheme.name_ta,
      benefit_en: scheme.benefit_en,
      documents: scheme.documents,
      office: scheme.office,
      source_url: scheme.source_url,
      last_verified: scheme.last_verified,
      is_sample: scheme.is_sample,
      eligibility_rule_status: scheme.eligibility_rule_status,
      verification_note: scheme.verification_note,
      reasons,
    });
  }

  return result;
}

function whatIf(profile, field, newValue) {
  const updated = { ...(profile || {}), [field]: newValue };
  const result = evaluate(updated);
  return {
    field,
    value: newValue,
    eligible: result.eligible,
    unknown: result.unknown,
    not_eligible: result.not_eligible,
    eligibleNames: result.eligible.map((s) => s.name_en),
  };
}

module.exports = { evaluate, checkOne, whatIf };
