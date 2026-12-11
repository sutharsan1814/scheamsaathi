import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";

export default function PassPage() {
  const { passId } = useParams();
  const [pass, setPass] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadPass() {
      setLoading(true);
      setError("");
      try {
        const data = await api.getPass(passId);
        if (!cancelled) setPass(data);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPass();
    return () => {
      cancelled = true;
    };
  }, [passId]);

  if (loading) return <main className="pass-state">Loading pass...</main>;
  if (error) return <main className="pass-state pass-error" role="alert">{error}</main>;
  if (!pass) return <main className="pass-state">Pass not found.</main>;

  const date = new Date(pass.date);
  const formattedDate = Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString();

  return (
    <main className="pass-page">
      <header className="pass-header">
        <div className="pass-brand">
          <span className="pass-brand-mark">SS</span>
          <div>
            <p className="pass-eyebrow">Government scheme assistant</p>
            <h1>Scheme Saathi</h1>
          </div>
        </div>
        <div className="pass-heading">
          <h2>Scheme eligibility pass</h2>
          <p>Pass ID: {pass.passId}</p>
        </div>
      </header>

      <section className="pass-content">
        <div className="pass-owner">
          <div>
            <span className="pass-label">Name</span>
            <strong>{pass.userName}</strong>
          </div>
          <div>
            <span className="pass-label">Date</span>
            <strong>{formattedDate}</strong>
          </div>
        </div>

        <h2 className="pass-section-title">Eligible schemes</h2>
        {pass.eligibleSchemes.length === 0 ? (
          <p className="pass-empty">No eligible schemes were recorded for this check.</p>
        ) : (
          <div className="pass-schemes">
            {pass.eligibleSchemes.map((scheme, index) => (
              <article className="pass-scheme" key={`${scheme.name_en}-${index}`}>
                <h3>{scheme.name_en}</h3>
                {scheme.name_ta && <p className="pass-scheme-ta">{scheme.name_ta}</p>}
                <h4>Documents</h4>
                {scheme.documents.length ? (
                  <ul>
                    {scheme.documents.map((document, documentIndex) => (
                      <li key={`${document}-${documentIndex}`}>{document}</li>
                    ))}
                  </ul>
                ) : (
                  <p>Confirm required documents with the office.</p>
                )}
                {scheme.office && <p><strong>Office:</strong> {scheme.office}</p>}
                {scheme.source_url && (
                  <p className="pass-source">
                    <strong>Source:</strong> <a href={scheme.source_url}>{scheme.source_url}</a>
                  </p>
                )}
              </article>
            ))}
          </div>
        )}

        <footer className="pass-footer">Official office makes final decision.</footer>
        <button type="button" className="btn-pass-print" onClick={() => window.print()}>
          Print pass
        </button>
      </section>
    </main>
  );
}
