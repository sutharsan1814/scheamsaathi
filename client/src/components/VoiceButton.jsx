import { useEffect, useRef, useState } from "react";

export default function VoiceButton({ onResult, lang = "en-IN", disabled = false, onError }) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, []);

  function handleClick() {
    if (disabled) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
      onError?.("");
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        onResult?.(transcript);
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      let msg = "Voice recognition failed. Please try again.";
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        msg = "Microphone permission denied. Please allow mic access in your browser settings.";
      } else if (event.error === "no-speech") {
        msg = "No speech detected. Please speak clearly and try again.";
      } else if (event.error === "audio-capture") {
        msg = "No microphone found. Please connect a microphone and try again.";
      }
      if (onError) {
        onError(msg);
      } else {
        alert(msg);
      }
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      const msg = "Could not start microphone. Please try again.";
      if (onError) onError(msg);
    }
  }

  return (
    <button
      type="button"
      className={`mic-btn ${listening ? "listening" : ""}`}
      onClick={handleClick}
      disabled={disabled}
      title={listening ? "Listening... Click to stop" : "Speak"}
      aria-label={listening ? "Stop voice input" : "Start voice input"}
      aria-pressed={listening}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="23" />
        <line x1="8" y1="23" x2="16" y2="23" />
      </svg>
    </button>
  );
}
