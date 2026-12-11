import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import SchemeCard from "./SchemeCard";

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function openChecklist(schemes) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;

  const schemeSections = schemes.map((scheme) => {
    const documents = (scheme.documents || [])
      .map((document) => `<li>${escapeHtml(document)}</li>`)
      .join("");
    const source = scheme.source_url
      ? `<p>Source: <a href="${escapeHtml(scheme.source_url)}">${escapeHtml(scheme.source_url)}</a></p>`
      : "";

    return `<section>
      <h2>${escapeHtml(scheme.name_en)}</h2>
      ${scheme.name_ta ? `<p>${escapeHtml(scheme.name_ta)}</p>` : ""}
      <h3>Documents to bring</h3>
      <ul>${documents}</ul>
      <p><strong>Office:</strong> ${escapeHtml(scheme.office || "Confirm with your local office")}</p>
      ${source}
    </section>`;
  }).join("");
  const checklistContent = schemeSections || (
    "<p>No schemes are currently confirmed eligible for this checklist. Please verify eligibility with the relevant office.</p>"
  );

  printWindow.document.write(`<!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Scheme Saathi - Document checklist</title>
        <style>
          body { font: 16px system-ui, sans-serif; max-width: 760px; margin: 32px auto; padding: 0 20px; color: #172a27; }
          h1 { color: #115e59; }
          section { border: 1px solid #cbdedb; border-radius: 8px; margin: 20px 0; padding: 16px; break-inside: avoid; }
          a { overflow-wrap: anywhere; }
          @media print { body { margin: 0; } }
        </style>
      </head>
      <body>
        <h1>Scheme Saathi - Document checklist</h1>
        <p>Eligibility and document requirements should be confirmed with the scheme office.</p>
        ${checklistContent}
      </body>
    </html>`);
  printWindow.document.close();
  window.setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 250);
  return true;
}

export default function ResultCards({ results, chatId }) {
  const eligible = Array.isArray(results?.eligible) ? results.eligible : [];
  const unknown = Array.isArray(results?.unknown) ? results.unknown : [];
  const [income, setIncome] = useState("");
  const [whatIfResult, setWhatIfResult] = useState(null);
  const [whatIfLoading, setWhatIfLoading] = useState(false);
  const [whatIfError, setWhatIfError] = useState("");
  const [printError, setPrintError] = useState("");
  const timeoutRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => () => window.clearTimeout(timeoutRef.current), []);

  function handleIncomeChange(event) {
    const value = event.target.value;
    setIncome(value);
    setWhatIfError("");
    setWhatIfResult(null);
    window.clearTimeout(timeoutRef.current);
    const requestId = ++requestIdRef.current;

    if (!value || !chatId) {
      setWhatIfLoading(false);
      return;
    }

    const numericValue = Number(value);
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      setWhatIfLoading(false);
      setWhatIfError("Enter a valid non-negative income.");
      return;
    }

    setWhatIfLoading(true);
    timeoutRef.current = window.setTimeout(async () => {
      try {
        const simulation = await api.whatIf(chatId, "annual_income", numericValue);
        if (requestId === requestIdRef.current) setWhatIfResult(simulation);
      } catch (err) {
        if (requestId === requestIdRef.current) setWhatIfError(err.message);
      } finally {
        if (requestId === requestIdRef.current) setWhatIfLoading(false);
      }
    }, 350);
  }

  const simulatedEligible = Array.isArray(whatIfResult?.eligible) ? whatIfResult.eligible : [];
  const simulatedUnknown = Array.isArray(whatIfResult?.unknown) ? whatIfResult.unknown : [];

  return (
    <div className="scheme-cards-list">
      {eligible.map((scheme, idx) => (
        <SchemeCard key={scheme.id || `eligible-${idx}`} scheme={scheme} status="eligible" />
      ))}
      {unknown.map((scheme, idx) => (
        <SchemeCard key={scheme.id || `unknown-${idx}`} scheme={scheme} status="unknown" />
      ))}
      {eligible.length === 0 && unknown.length === 0 && (
        <p className="scheme-empty">Ippo eligible scheme illa.</p>
      )}

      {chatId && (
        <section className="scheme-tools">
          <label className="whatif-income">
            <span>Income maathi paarkka</span>
            <input
              type="number"
              min="0"
              step="1"
              value={income}
              onChange={handleIncomeChange}
              placeholder="Annual income"
              aria-label="What-if annual income"
            />
          </label>
          {whatIfLoading && <p className="scheme-tool-status">Checking schemes...</p>}
          {whatIfError && <p className="scheme-tool-error" role="alert">{whatIfError}</p>}
          {whatIfResult && (
            <div className="whatif-results" aria-live="polite">
              <h4>Indha income-ku kidaikkakoodiya schemes (office-la verify pannunga)</h4>
              {simulatedEligible.length === 0 && simulatedUnknown.length === 0 && (
                <p className="scheme-empty">Indha income-ku eligible scheme edhuvum confirm aagala.</p>
              )}
              {simulatedEligible.map((scheme, idx) => (
                <SchemeCard key={scheme.id || `whatif-eligible-${idx}`} scheme={scheme} status="eligible" />
              ))}
              {simulatedUnknown.map((scheme, idx) => (
                <SchemeCard key={scheme.id || `whatif-unknown-${idx}`} scheme={scheme} status="unknown" />
              ))}
            </div>
          )}
        </section>
      )}

      <div className="checklist-tools">
        <button
          type="button"
          className="btn-checklist"
          onClick={() => setPrintError(openChecklist(eligible) ? "" : "Allow pop-ups to print your checklist.")}
        >
          Print checklist
        </button>
        {printError && <p className="scheme-tool-error" role="alert">{printError}</p>}
      </div>
    </div>
  );
}
