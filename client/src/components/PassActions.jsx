import { useState } from "react";
import QRCode from "qrcode";
import { api } from "../api";

export default function PassActions({ chatId }) {
  const [creating, setCreating] = useState(false);
  const [passLink, setPassLink] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [error, setError] = useState("");

  async function handleCreatePass() {
    setCreating(true);
    setError("");

    try {
      const { passId } = await api.createPass(chatId);
      const url = new URL(`/pass/${encodeURIComponent(passId)}`, window.location.origin).href;
      const image = await QRCode.toDataURL(url, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 220,
        color: { dark: "#0f766e", light: "#ffffff" },
      });
      setPassLink(url);
      setQrCode(image);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <section className="pass-actions" aria-live="polite">
      <button
        type="button"
        className="btn-pass"
        onClick={handleCreatePass}
        disabled={creating}
      >
        {creating ? "Creating pass..." : "Pass create pannu"}
      </button>
      {error && <p className="scheme-tool-error" role="alert">{error}</p>}
      {qrCode && (
        <div className="pass-qr-result">
          <img src={qrCode} alt="QR code to open this Scheme Saathi pass" />
          <a href={passLink} target="_blank" rel="noopener noreferrer">
            Open printable pass
          </a>
        </div>
      )}
    </section>
  );
}
