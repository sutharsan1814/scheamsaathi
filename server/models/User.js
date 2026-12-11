const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    // Profile is collected once through chat and reused in every new chat
    profile: {
      annual_income: { type: Number, default: null },
      family_size: { type: Number, default: null },
      occupation: { type: String, default: null },
      gender: { type: String, default: null },
      age: { type: Number, default: null },
      district: { type: String, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
