import { useEffect, useState } from "react";
import { api } from "../api";
import ResultCards from "./ResultCards";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function ResultActions({ chatId, results }) {
  const [incomeInput, setIncomeInput] = useState("");
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState("");

  const eligible = Array.isArray(results?.eligible) ? results.eligible : [];

  useEffect(() => {
    const trimmed = incomeInput.trim();
    if (!trimmed) {
      setSimResult(null);
      setSimError("");
      return;
    }

    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      setSimError("Enter a valid income amount");
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSimLoading(true);
      setSimError("");
      try {
        const data = await api.whatIf(chatId, "annual_income", num);
        if (!cancelled) setSimResult(data);
      } catch (err) {
        if (!cancelled) setSimError(err.message);
      } finally {
        if (!cancelled) setSimLoading(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [chatId, incomeInput]);

  function handlePrintChecklist() {
    const win = window.open("", "_blank", "width=800,height=700");
    if (!win) {
      alert("Please allow popups to print the document checklist.");
      return;
    }

    const itemsHtml = eligible
      .map((s) => {
        const docs = (s.documents || [])
          .map((d) => `<li>&#9744; ${escapeHtml(d)}</li>`)
          .join("");
        return `
          <section class="scheme">
            <h2>${escapeHtml(s.name_en)}</h2>
            ${s.name_ta ? `<p class="ta">${escapeHtml(s.name_ta)}</p>` : ""}
            <p><strong>Documents needed:</strong></p>
            <ul>${docs || "<li>Check with office</li>"}</ul>
            <p><strong>Office:</strong> ${escapeHtml(s.office || "Official office")}</p>
            ${
              s.source_url
                ? `<p><strong>Official source:</strong> <a href="${escapeHtml(s.source_url)}">${escapeHtml(s.source_url)}</a></p>`
                : ""
            }
          </section>
        `;
      })
      .join("");

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Scheme Saathi - Document Checklist</title>
  <style>
    body { font-family: system-ui, sans-serif; color: #0f2926; padding: 24px; max-width: 760px; margin: 0 auto; }
    h1 { color: #0f766e; border-bottom: 2px solid #99f6e4; padding-bottom: 8px; }
    .scheme { border: 1px solid #d7ece9; border-left: 4px solid #0d9488; border-radius: 8px; padding: 14px 16px; margin-bottom: 16px; }
    .scheme h2 { margin: 0 0 4px; font-size: 1.05rem; }
    .ta { margin: 0 0 8px; color: #0f766e; font-size: 0.9rem; }
    ul { list-style: none; padding-left: 4px; margin: 6px 0 10px; }
    li { margin: 4px 0; }
    p { margin: 4px 0; font-size: 0.92rem; }
    .note { margin-top: 20px; font-size: 0.84rem; color: #52736f; }
  </style>
</head>
<body>
  <h1>Scheme Saathi — Document Checklist</h1>
  ${itemsHtml}
  <p class="note">Note: Please verify all eligibility rules and documents at the official office.</p>
</body>
</html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <div className="result-actions">
      <div className="result-actions-bar">
        <label className="whatif-box">
          <span>Income maathi paarkka:</span>
          <input
            type="number"
            min="0"
            placeholder="e.g. 90000"
            value={incomeInput}
            onChange={(e) => setIncomeInput(e.target.value)}
          />
        </label>

        {eligible.length > 0 && (
          <button type="button" className="btn-print-checklist" onClick={handlePrintChecklist}>
            Print checklist
          </button>
        )}
      </div>

      {simLoading && <p className="whatif-status">Checking schemes...</p>}
      {simError && <p className="whatif-error">{simError}</p>}

      {simResult && !simLoading && (
        <div className="whatif-results">
          <p className="whatif-heading">Idhu vandhaa intha schemes kidaikum:</p>
          <ResultCards results={{ eligible: simResult.eligible, unknown: simResult.unknown }} />
        </div>
      )}
    </div>
  );
}
