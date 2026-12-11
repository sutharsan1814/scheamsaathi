require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const authRoutes = require("./routes/auth");
const chatRoutes = require("./routes/chat");
const passRoutes = require("./routes/pass");

const app = express();

const corsOrigin =
  process.env.CLIENT_URL || (process.env.VERCEL ? true : "http://localhost:5173");
app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true, app: "Scheme Saathi" }));

async function ensureDB(req, res, next) {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("Database connection error:", err.message);
    res.status(500).json({ error: "Database connection failed", details: err.message });
  }
}

app.use("/api/auth", ensureDB, authRoutes);
app.use("/api/pass", ensureDB, passRoutes);
app.use("/api/chat", ensureDB, chatRoutes);

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
    })
    .catch((err) => {
      console.error("Failed to start server:", err.message);
      process.exit(1);
    });
}

module.exports = app;
