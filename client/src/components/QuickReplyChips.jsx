const DISTRICTS = [
  "Chennai",
  "Coimbatore",
  "Madurai",
  "Tiruchirappalli",
  "Salem",
  "Tiruppur",
  "Erode",
  "Tirunelveli",
  "Vellore",
  "Thanjavur",
];

const REPLIES = {
  annual_income: [
    { label: "1 lakh-ku keezha · ₹80,000", value: 80000 },
    { label: "1–3 lakh · ₹2,00,000", value: 200000 },
    { label: "3–5 lakh · ₹4,00,000", value: 400000 },
    { label: "Theriyaadhu", value: null },
  ],
  family_size: [1, 2, 3, 4, 5].map((value) => ({ label: value === 5 ? "5+" : String(value), value })),
  occupation: [
    { label: "Daily wage", value: "daily_wage" },
    { label: "Farmer", value: "farmer" },
    { label: "Student", value: "student" },
    { label: "Other", value: "other" },
  ],
  gender: ["Male", "Female", "Other"].map((label) => ({
    label,
    value: label.toLowerCase(),
  })),
  age: [
    { label: "18–25", value: 22 },
    { label: "26–40", value: 33 },
    { label: "41–60", value: 50 },
    { label: "60+", value: 65 },
  ],
  district: DISTRICTS.map((label) => ({ label, value: label })),
};

export default function QuickReplyChips({ field, onSelect, onSkip, disabled = false }) {
  const options = REPLIES[field] || [];
  if (!field) return null;

  return (
    <div className="quick-replies" aria-label="Quick replies">
      {options.length > 0 && (
        <div className="quick-reply-list">
          {options.map((option) => (
            <button
              type="button"
              className="quick-reply-chip"
              key={`${field}-${option.label}`}
              disabled={disabled}
              onClick={() => onSelect(field, option)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="quick-reply-skip"
        disabled={disabled}
        onClick={() => onSkip(field)}
      >
        Theriyaadhu / Skip
      </button>
    </div>
  );
}
