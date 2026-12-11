import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, clearAuth, getStoredUser } from "../api";
import ResultCards from "../components/ResultCards";
import PassActions from "../components/PassActions";
import QuickReplyChips from "../components/QuickReplyChips";
import VoiceButton from "../components/VoiceButton";
import { speak } from "../speech";

export default function ChatPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = getStoredUser();

  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [chatLanguage, setChatLanguage] = useState("tanglish");
  const [readAloud, setReadAloud] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoReview, setPhotoReview] = useState(null);

  const bottomRef = useRef(null);
  const photoInputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChat?.messages?.length, sending]);

  // Load sidebar chat list on mount
  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoadingList(true);
      setError("");
      try {
        const list = await api.listChats();
        if (cancelled) return;
        setChats(list);

        if (!id) {
          if (list.length > 0) {
            navigate(`/chat/${list[0]._id}`, { replace: true });
          } else {
            const created = await api.newChat();
            if (cancelled) return;
            setChats([created]);
            setActiveChat(created);
            if (created.language) setChatLanguage(created.language);
            navigate(`/chat/${created._id}`, { replace: true });
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  // Load selected chat when :id changes
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function fetchChat() {
      setLoadingChat(true);
      setError("");
      try {
        const data = await api.getChat(id);
          if (!cancelled) {
            setActiveChat(data);
            if (data.language) setChatLanguage(data.language);
          }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoadingChat(false);
      }
    }
    fetchChat();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleNewChat() {
    setError("");
    try {
      const created = await api.newChat();
      setChats((prev) => [created, ...prev]);
      setActiveChat(created);
      if (created.language) setChatLanguage(created.language);
      setSidebarOpen(false);
      navigate(`/chat/${created._id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitMessage(text, answer) {
    if (!text || !activeChat || sending || photoLoading || photoReview || activeChat.done) return;

    setError("");
    setInput("");
    setSending(true);

    const optimisticMsg = { _id: `temp-${Date.now()}`, role: "user", text };
    setActiveChat((prev) => ({
      ...prev,
      title: prev.title === "New chat" ? text.slice(0, 40) : prev.title,
      messages: [...prev.messages, optimisticMsg],
    }));

    try {
      const response = answer?.value === null
        ? await api.skipField(activeChat._id, answer.field, chatLanguage)
        : await api.sendMessage(activeChat._id, text, chatLanguage, answer);
      const { chat } = response;
      setActiveChat(chat);
      if (chat.language) setChatLanguage(chat.language);
      if (readAloud) {
        const lastMsg = chat?.messages?.[chat.messages.length - 1];
        if (lastMsg?.role === "bot") {
          speak(lastMsg.text, voiceLang);
        }
      }
      setChats((prev) => {
        const others = prev.filter((c) => c._id !== chat._id);
        return [
          { _id: chat._id, title: chat.title, done: chat.done, updatedAt: chat.updatedAt },
          ...others,
        ];
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = input.trim();
    setInput("");
    await submitMessage(text);
  }

  function handleQuickReply(field, option) {
    submitMessage(option.label, { field, value: option.value });
  }

  function handleSkip(field) {
    const label = chatLanguage === "ta"
      ? "தெரியாது / தவிர்க்கிறேன்"
      : chatLanguage === "en"
        ? "I don't know / Skip"
        : "Theriyaadhu / Skip";
    submitMessage(label, { field, value: null });
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !activeChat || sending || photoLoading) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Photo must be 5 MB or smaller.");
      return;
    }

    setError("");
    setPhotoReview(null);
    setPhotoLoading(true);
    try {
      const { candidates } = await api.uploadPhoto(activeChat._id, file);
      setPhotoReview(candidates || {});
    } catch (err) {
      setError(err.message);
    } finally {
      setPhotoLoading(false);
    }
  }

  async function handleConfirmPhoto() {
    if (!activeChat || !photoReview || sending) return;
    setError("");
    setSending(true);
    try {
      const { chat } = await api.confirmPhoto(activeChat._id, photoReview, chatLanguage);
      setActiveChat(chat);
      if (chat.language) setChatLanguage(chat.language);
      setPhotoReview(null);
      setChats((previous) => [
        { _id: chat._id, title: chat.title, done: chat.done, updatedAt: chat.updatedAt },
        ...previous.filter((item) => item._id !== chat._id),
      ]);
      if (readAloud) {
        const lastMsg = chat?.messages?.[chat.messages.length - 1];
        if (lastMsg?.role === "bot") speak(lastMsg.text, voiceLang);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  function handleLogout() {
    clearAuth();
    navigate("/login", { replace: true });
  }

  return (
    <div className="chat-layout">
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}

      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <div className="brand-inline">
            <div className="brand-badge sm">SS</div>
            <span className="brand-name">Scheme Saathi</span>
          </div>
          <button className="icon-btn mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            ✕
          </button>
        </div>

        <button className="btn-new-chat" onClick={handleNewChat}>
          + New chat
        </button>

        <div className="chat-list">
          {loadingList && chats.length === 0 ? (
            <p className="sidebar-empty">Loading chats...</p>
          ) : chats.length === 0 ? (
            <p className="sidebar-empty">No chats yet</p>
          ) : (
            chats.map((c) => (
              <button
                key={c._id}
                className={`chat-list-item ${c._id === id ? "active" : ""}`}
                onClick={() => {
                  setSidebarOpen(false);
                  navigate(`/chat/${c._id}`);
                }}
              >
                <span className="chat-item-title">{c.title || "New chat"}</span>
                {c.done && <span className="chat-done-pill">Done</span>}
              </button>
            ))
          )}
        </div>

        <div className="sidebar-footer">
          <Link to="/profile" className="sidebar-profile-link" onClick={() => setSidebarOpen(false)}>
            Profile
          </Link>
          <div className="user-chip">
            <div className="user-avatar">{(user?.name || "U")[0].toUpperCase()}</div>
            <div className="user-meta">
              <div className="user-name">{user?.name || "User"}</div>
              <div className="user-email">{user?.email || ""}</div>
            </div>
          </div>
          <button className="btn-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="chat-main">
        <header className="chat-topbar">
          <button className="icon-btn mobile-only" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            ☰
          </button>
          <div className="topbar-brand">
            <div className="brand-badge sm">SS</div>
            <div>
              <strong>Scheme Saathi</strong>
              <span>உங்கள் நலத்திட்டத் துணை</span>
            </div>
          </div>
          <div className="topbar-title">
            <h2>{activeChat?.title || "Scheme Saathi"}</h2>
            <span className="topbar-subtitle">Ask in English, Tamil, or Tanglish</span>
          </div>
          <button className="btn-new-mini" onClick={handleNewChat}>
            + New
          </button>
        </header>

        <div className="messages-scroll">
          {loadingChat && !activeChat ? (
            <div className="center-state">Loading conversation...</div>
          ) : (
            <div className="messages-container">
              {activeChat?.messages?.map((msg, idx) => (
                <div key={msg._id || idx} className={`message-row ${msg.role}`}>
                  {msg.role === "bot" && <span className="bot-avatar" aria-hidden="true">🏛️</span>}
                  <div className={`message-bubble ${msg.role}`}>
                    <div className="message-role">{msg.role === "bot" ? "Scheme Saathi" : "You"}</div>
                    <div className="message-text">{msg.text}</div>
                    {msg.results && (
                      <>
                        <ResultCards results={msg.results} chatId={activeChat?._id} />
                        {activeChat?.done && <PassActions chatId={activeChat._id} />}
                      </>
                    )}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="message-row bot">
                  <span className="bot-avatar" aria-hidden="true">🏛️</span>
                  <div className="message-bubble bot typing">
                    <span className="dot" />
                    <span className="dot" />
                    <span className="dot" />
                  </div>
                </div>
              )}

              {activeChat?.nextField && !activeChat.done && (
                <QuickReplyChips
                  field={activeChat.nextField}
                  onSelect={handleQuickReply}
                  onSkip={handleSkip}
                  disabled={sending || photoLoading || Boolean(photoReview)}
                />
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {error && <div className="chat-error">{error}</div>}
        {photoLoading && <div className="photo-loading">Reading photo details securely...</div>}
        {photoReview && (
          <section className="photo-review" aria-live="polite">
            <h3>
              {chatLanguage === "ta"
                ? "இந்த விவரங்கள் சரியா?"
                : chatLanguage === "en"
                  ? "Are these details correct?"
                  : "Indha details correct-aa?"}
            </h3>
            {Object.keys(photoReview).length ? (
              <ul>
                {Object.entries(photoReview).map(([field, value]) => (
                  <li key={field}><strong>{field.replace("_", " ")}:</strong> {String(value)}</li>
                ))}
              </ul>
            ) : (
              <p>No safe profile details could be read. Please enter them manually.</p>
            )}
            <div className="photo-review-actions">
              {Object.keys(photoReview).length > 0 && (
                <button type="button" className="btn-primary-inline" onClick={handleConfirmPhoto} disabled={sending}>
                  Confirm details
                </button>
              )}
              <button type="button" className="btn-photo-cancel" onClick={() => setPhotoReview(null)} disabled={sending}>
                Cancel
              </button>
            </div>
          </section>
        )}

        {activeChat?.done ? (
          <div className="chat-done-bar">
            <span>Eligibility check complete for this chat.</span>
            <button className="btn-primary-inline" onClick={handleNewChat}>
              Start New Chat
            </button>
          </div>
        ) : (
          <form className="composer" onSubmit={handleSend}>
            <div className="composer-controls">
              <select
                className="lang-select"
                value={chatLanguage}
                onChange={(e) => setChatLanguage(e.target.value)}
                disabled={sending || photoLoading || Boolean(photoReview) || !activeChat}
                aria-label="Reply language"
              >
                <option value="ta">தமிழ்</option>
                <option value="tanglish">Tanglish</option>
                <option value="en">English</option>
              </select>
              <select
                className="lang-select"
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value)}
                disabled={sending || photoLoading || Boolean(photoReview) || !activeChat}
                aria-label="Voice language"
              >
                <option value="en-IN">English / Tanglish (en-IN)</option>
                <option value="ta-IN">Tamil (ta-IN)</option>
              </select>

              <label className="read-aloud-toggle">
                <input
                  type="checkbox"
                  checked={readAloud}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setReadAloud(next);
                    if (!next && "speechSynthesis" in window) {
                      window.speechSynthesis.cancel();
                    }
                  }}
                />
                <span>Read aloud</span>
              </label>
            </div>

            <div className="composer-row">
              <input
                type="text"
                placeholder="Type or speak your reply (e.g. annual income 1.5 lakh, 4 members, farmer...)"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending || photoLoading || Boolean(photoReview) || !activeChat}
              />
              <input
                ref={photoInputRef}
                className="photo-input-hidden"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                disabled={sending || photoLoading || Boolean(photoReview) || !activeChat}
                aria-label="Upload a document photo"
              />
              <button
                type="button"
                className="photo-btn"
                onClick={() => photoInputRef.current?.click()}
                disabled={sending || photoLoading || Boolean(photoReview) || !activeChat}
                aria-label="Attach a document photo"
                title="Attach a document photo"
              >
                📎
              </button>
              <VoiceButton
                lang={voiceLang}
                onResult={(text) => setInput(text)}
                onError={setError}
                disabled={sending || photoLoading || Boolean(photoReview) || !activeChat}
              />
              <button
                type="submit"
                className="btn-send"
                disabled={sending || photoLoading || Boolean(photoReview) || !input.trim() || !activeChat}
                aria-label="Send message"
                title="Send message"
              >
                <span aria-hidden="true">➤</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
