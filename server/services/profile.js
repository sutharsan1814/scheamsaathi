const PROFILE_FIELDS = new Set([
  "annual_income",
  "family_size",
  "occupation",
  "gender",
  "age",
  "district",
]);

const ENUM_VALUES = {
  occupation: new Set(["daily_wage", "farmer", "student", "other"]),
  gender: new Set(["male", "female", "other"]),
};

function validateProfile(input, { allowNull = true } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { profile: null, error: "Profile details must be an object" };
  }

  const profile = {};

  for (const [field, rawValue] of Object.entries(input)) {
    if (!PROFILE_FIELDS.has(field)) {
      return { profile: null, error: `Unsupported profile field: ${field}` };
    }

    if (rawValue === null && allowNull) {
      profile[field] = null;
      continue;
    }
    if (rawValue === null || rawValue === undefined || rawValue === "") {
      return { profile: null, error: `${field} cannot be empty` };
    }

    if (["annual_income", "family_size", "age"].includes(field)) {
      const value = Number(rawValue);
      const maximum = field === "annual_income" ? 1000000000 : field === "family_size" ? 50 : 120;
      const minimum = field === "age" ? 0 : 1;
      if (!Number.isInteger(value) || value < minimum || value > maximum) {
        return { profile: null, error: `Invalid ${field.replace("_", " ")}` };
      }
      profile[field] = value;
      continue;
    }

    if (ENUM_VALUES[field]) {
      const value = String(rawValue).trim().toLowerCase().replace(/[\s-]+/g, "_");
      if (!ENUM_VALUES[field].has(value)) {
        return { profile: null, error: `Invalid ${field}` };
      }
      profile[field] = value;
      continue;
    }

    const district = String(rawValue).trim();
    if (
      !district ||
      district.length > 60 ||
      /[\u0000-\u001f\d]/.test(district) ||
      /\b(aadhaar|aadhar|ration|bank|account|certificate)\b/i.test(district)
    ) {
      return { profile: null, error: "Invalid district" };
    }
    profile[field] = district;
  }

  return { profile, error: null };
}

module.exports = { PROFILE_FIELDS, validateProfile };
