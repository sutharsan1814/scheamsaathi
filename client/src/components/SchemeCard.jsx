export default function SchemeCard({ scheme, status = "eligible" }) {
  const isEligible = status === "eligible";
  const documents = Array.isArray(scheme.documents) ? scheme.documents : [];
  const reasons = Array.isArray(scheme.reasons)
    ? scheme.reasons.filter((reason) => reason !== scheme.verification_note)
    : [];

  return (
    <article className="scheme-card">
      <div className="scheme-card-header">
        <div className="scheme-card-titles">
          <h3 className="scheme-card-title">{scheme.name_en || "Scheme"}</h3>
          {scheme.name_ta && <p className="scheme-card-subtitle">{scheme.name_ta}</p>}
        </div>
        <span className={`scheme-badge ${isEligible ? "eligible" : "unknown"}`}>
          {isEligible ? "Eligible" : "More detail venum"}
        </span>
      </div>

      {scheme.benefit_en && <p className="scheme-card-benefit">{scheme.benefit_en}</p>}

      {scheme.eligibility_rule_status === "sample_pending" && (
        <p className="scheme-sample-rule">Sample rule - official verify pending</p>
      )}

      {documents.length > 0 && (
        <div className="scheme-card-section">
          <div className="scheme-card-label">Documents</div>
          <ul className="scheme-doc-list">
            {documents.map((doc, i) => (
              <li key={i}>{doc}</li>
            ))}
          </ul>
        </div>
      )}

      {status === "unknown" && reasons.length > 0 && (
        <p className="scheme-card-reasons">
          {scheme.eligibility_rule_status === "sample_pending" ? "Sample-rule match:" : "Needed:"}{" "}
          {reasons.join(", ")}
        </p>
      )}
      {scheme.verification_note && (
        <p className="scheme-card-reasons">{scheme.verification_note}</p>
      )}

      <div className="scheme-card-meta">
        {scheme.office && <span>📍 {scheme.office}</span>}
        {scheme.last_verified && <span>✅ {scheme.last_verified}</span>}
        {scheme.source_url && (
          <a
            href={scheme.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="scheme-source-link"
          >
            Official source →
          </a>
        )}
      </div>
    </article>
  );
}
