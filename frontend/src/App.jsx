import React, { useState, useEffect, useRef } from "react";
import {
  BookOpen,
  Video,
  User,
  ChevronRight,
  ChevronLeft,
  Play,
  Upload,
  Eye,
  EyeOff,
  MessageSquare,
  Send,
  Lock,
  Unlock,
  Sparkles,
  Pencil,
  Trash2,
  Volume2,
  VolumeX,
  LogOut,
  Landmark,
  Minus,
  Plus,
  Check,
  X,
  ZoomIn,
} from "lucide-react";

// Uses whatever host the page was loaded from, so this works both on this
// PC (localhost) and from another device on the same WiFi (PC's LAN IP).
const API_BASE = `http://${window.location.hostname}:3001`;
// Set VITE_COACH_EMAIL in a local .env file (see .env.example). The backend
// also checks this on every admin request, so this only controls what the UI shows.
const COACH_EMAIL = (import.meta.env.VITE_COACH_EMAIL || "").toLowerCase();

// ---- Design tokens ----
const COLORS = {
  bg: "#15171C",
  surface: "#1D2027",
  surfaceAlt: "#242832",
  line: "#2E323C",
  gi: "#EDEAE2",
  giDim: "#9CA1AC",
  belt: "#2E5DA6",
  beltDark: "#1F4380",
  stripe: "#EDEAE2",
  amber: "#E2A23D",
  danger: "#E2683D",
};

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');`;

const CATEGORIES = ["Guard passing", "Closed guard armbars", "De la Riva", "Escapes"];
const BELTS = ["White", "Blue", "Purple", "Brown", "Black"];
const BELT_COLORS = {
  White: "#D8D4C8",
  Blue: "#2E5DA6",
  Purple: "#6B3FA0",
  Brown: "#6B4226",
  Black: "#1A1A1A",
};

function BeltBar({ stripes = 4, width = 120, color = "#0E0F12" }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        height: 14,
        width,
        background: color,
        borderRadius: 3,
        overflow: "hidden",
        boxShadow: "inset 0 1px 2px rgba(0,0,0,0.4)",
        border: color === "#D8D4C8" ? "1px solid #00000022" : "none",
      }}
    >
      <div style={{ flex: 1 }} />
      {Array.from({ length: stripes }).map((_, i) => (
        <div
          key={i}
          style={{
            width: 6,
            height: "100%",
            background: color === "#D8D4C8" ? "#15171C" : COLORS.stripe,
            marginRight: i === stripes - 1 ? 10 : 6,
          }}
        />
      ))}
    </div>
  );
}

const labelStyle = {
  display: "block",
  color: COLORS.giDim,
  fontSize: 11.5,
  textTransform: "uppercase",
  letterSpacing: 0.6,
  marginBottom: 6,
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  background: COLORS.surfaceAlt,
  border: `1px solid ${COLORS.line}`,
  borderRadius: 7,
  padding: "10px 12px",
  color: COLORS.gi,
  fontSize: 14,
  fontFamily: "Inter, sans-serif",
  outline: "none",
};

const rowCard = {
  display: "flex",
  alignItems: "center",
  background: COLORS.surface,
  border: `1px solid ${COLORS.line}`,
  borderRadius: 9,
  padding: "12px 14px",
  marginBottom: 10,
};

function ScreenShell({ title, subtitle, children, onBack, headerExtra }) {
  return (
    <div style={{ padding: "20px 16px 100px" }}>
      {onBack && (
        <button
          onClick={onBack}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            background: "none",
            border: "none",
            color: COLORS.giDim,
            fontSize: 13,
            cursor: "pointer",
            marginBottom: 12,
            padding: 0,
          }}
        >
          <ChevronLeft size={16} /> Back
        </button>
      )}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <div
            style={{
              fontFamily: "Oswald, sans-serif",
              fontWeight: 600,
              fontSize: 22,
              color: COLORS.gi,
              letterSpacing: 0.5,
            }}
          >
            {title}
          </div>
          <div style={{ color: COLORS.giDim, fontSize: 13, marginBottom: 18 }}>{subtitle}</div>
        </div>
        {headerExtra}
      </div>
      {children}
    </div>
  );
}

function ErrorNote({ children }) {
  return (
    <div
      style={{
        color: COLORS.danger,
        fontSize: 12.5,
        background: "rgba(226,104,61,0.1)",
        border: `1px solid rgba(226,104,61,0.3)`,
        borderRadius: 8,
        padding: "10px 12px",
        marginBottom: 14,
      }}
    >
      {children}
    </div>
  );
}

// ---- Login / Signup (real accounts) ----
function LoginScreen({ onAuthed }) {
  const [mode, setMode] = useState("login"); // login | signup
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [belt, setBelt] = useState("White");
  const [academy, setAcademy] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [verifying, setVerifying] = useState(false);
  const [code, setCode] = useState("");
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendMsg, setResendMsg] = useState("");

  const submit = async () => {
    setError("");
    if (!email.trim() || !password) {
      setError("Enter an email and password.");
      return;
    }
    if (mode === "signup" && username.trim().length < 2) {
      setError("Choose a username (at least 2 characters).");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/${mode === "login" ? "login" : "signup"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          belt,
          academy: academy.trim(),
          username: username.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsVerification) {
          setVerifying(true);
          return;
        }
        setError(data.error || "Something went wrong.");
        return;
      }
      if (data.needsVerification) {
        setVerifying(true);
        return;
      }
      onAuthed(data.token, data.email, data.username, data.belt, data.stripes, data.academy, data.photoUrl);
    } catch {
      setError("Couldn't reach the server. Is the backend running on port 3001?");
    } finally {
      setLoading(false);
    }
  };

  const submitCode = async () => {
    if (code.trim().length !== 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    setError("");
    setVerifyLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't verify that code.");
        return;
      }
      onAuthed(data.token, data.email, data.username, data.belt, data.stripes, data.academy, data.photoUrl);
    } catch {
      setError("Couldn't reach the server. Is the backend running on port 3001?");
    } finally {
      setVerifyLoading(false);
    }
  };

  const resendCode = async () => {
    setError("");
    setResendMsg("");
    try {
      const res = await fetch(`${API_BASE}/api/resend-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't resend the code.");
        return;
      }
      setResendMsg("New code sent — check your inbox.");
    } catch {
      setError("Couldn't reach the server. Is the backend running on port 3001?");
    }
  };

  return (
    <div
      style={{
        minHeight: "100%",
        background: `radial-gradient(circle at 50% -10%, #1B2C4A 0%, ${COLORS.bg} 55%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 20px",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <style>{FONT_IMPORT}</style>
      <div style={{ marginBottom: 28, textAlign: "center" }}>
        <div
          style={{
            fontFamily: "Oswald, sans-serif",
            fontWeight: 700,
            fontSize: 34,
            letterSpacing: 3,
            color: COLORS.gi,
            textTransform: "uppercase",
          }}
        >
          Tatami
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}>
          <BeltBar stripes={4} width={140} />
        </div>
        <div style={{ color: COLORS.giDim, fontSize: 13, marginTop: 10 }}>
          Technique library &amp; roll review
        </div>
      </div>

      <div
        style={{
          background: COLORS.surface,
          border: `1px solid ${COLORS.line}`,
          borderRadius: 10,
          padding: 24,
          width: "100%",
          maxWidth: 340,
        }}
      >
        {error && <ErrorNote>{error}</ErrorNote>}

        {verifying ? (
          <>
            <div style={{ color: COLORS.gi, fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
              Check your email
            </div>
            <div style={{ color: COLORS.giDim, fontSize: 12.5, marginBottom: 16 }}>
              We sent a 6-digit code to {email}. Enter it below to finish.
            </div>
            <label style={labelStyle}>Verification code</label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              onKeyDown={(e) => e.key === "Enter" && submitCode()}
              placeholder="123456"
              style={{ ...inputStyle, textAlign: "center", letterSpacing: 4, fontSize: 18 }}
            />
            {resendMsg && (
              <div style={{ color: "#3E7A4F", fontSize: 12, marginTop: 8 }}>{resendMsg}</div>
            )}
            <button
              onClick={submitCode}
              disabled={verifyLoading}
              style={{
                width: "100%",
                marginTop: 18,
                background: COLORS.belt,
                color: COLORS.gi,
                border: "none",
                borderRadius: 7,
                padding: "12px 0",
                fontFamily: "Oswald, sans-serif",
                fontWeight: 600,
                fontSize: 15,
                letterSpacing: 1,
                textTransform: "uppercase",
                cursor: verifyLoading ? "default" : "pointer",
              }}
            >
              {verifyLoading ? "..." : "Verify"}
            </button>
            <div style={{ textAlign: "center", color: COLORS.giDim, fontSize: 12.5, marginTop: 16 }}>
              Didn't get it?{" "}
              <span
                onClick={resendCode}
                style={{ color: COLORS.gi, cursor: "pointer", textDecoration: "underline" }}
              >
                Resend code
              </span>
            </div>
            <div style={{ textAlign: "center", color: COLORS.giDim, fontSize: 12.5, marginTop: 8 }}>
              <span
                onClick={() => {
                  setVerifying(false);
                  setCode("");
                  setError("");
                }}
                style={{ cursor: "pointer", textDecoration: "underline" }}
              >
                Back
              </span>
            </div>
          </>
        ) : (
          <>
        <label style={labelStyle}>Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          style={inputStyle}
        />

        {mode === "signup" && (
          <>
            <label style={{ ...labelStyle, marginTop: 16 }}>Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. yassine_bjj"
              style={inputStyle}
            />
          </>
        )}

        <label style={{ ...labelStyle, marginTop: 16 }}>Password</label>
        <div style={{ position: "relative" }}>
          <input
            type={showPw ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder={mode === "signup" ? "At least 6 characters" : "••••••••"}
            style={{ ...inputStyle, paddingRight: 40 }}
          />
          <button
            onClick={() => setShowPw((s) => !s)}
            style={{
              position: "absolute",
              right: 10,
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              color: COLORS.giDim,
              cursor: "pointer",
              padding: 4,
            }}
          >
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        {mode === "signup" && (
          <>
            <label style={{ ...labelStyle, marginTop: 16 }}>Belt</label>
            <select value={belt} onChange={(e) => setBelt(e.target.value)} style={inputStyle}>
              {BELTS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <label style={{ ...labelStyle, marginTop: 16 }}>Academy (optional)</label>
            <input
              value={academy}
              onChange={(e) => setAcademy(e.target.value)}
              placeholder="e.g. Gracie Barra Rabat"
              style={inputStyle}
            />
          </>
        )}

        <button
          onClick={submit}
          disabled={loading}
          style={{
            width: "100%",
            marginTop: 22,
            background: COLORS.belt,
            color: COLORS.gi,
            border: "none",
            borderRadius: 7,
            padding: "12px 0",
            fontFamily: "Oswald, sans-serif",
            fontWeight: 600,
            fontSize: 15,
            letterSpacing: 1,
            textTransform: "uppercase",
            cursor: loading ? "default" : "pointer",
          }}
        >
          {loading ? "..." : mode === "login" ? "Step on the mat" : "Create account"}
        </button>

        <div style={{ textAlign: "center", color: COLORS.giDim, fontSize: 12.5, marginTop: 16 }}>
          {mode === "login" ? (
            <>
              New here?{" "}
              <span
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
                style={{ color: COLORS.gi, cursor: "pointer", textDecoration: "underline" }}
              >
                Create an account
              </span>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <span
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                style={{ color: COLORS.gi, cursor: "pointer", textDecoration: "underline" }}
              >
                Log in
              </span>
            </>
          )}
        </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---- Edit video (admin only) ----
function EditVideo({ video, token, onClose, onSaved }) {
  const [title, setTitle] = useState(video.title);
  const [category, setCategory] = useState(video.category);
  const [duration, setDuration] = useState(video.duration || "");
  const [description, setDescription] = useState(video.description || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!title.trim()) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/videos/${video.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: title.trim(),
          category,
          duration: duration.trim(),
          description: description.trim(),
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      onSaved();
    } catch {
      setError("Couldn't save changes. Is the backend running?");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenShell title="Edit video" subtitle="Update details or move it to another case" onBack={onClose}>
      {error && <ErrorNote>{error}</ErrorNote>}

      <label style={labelStyle}>Title</label>
      <input value={title} onChange={(e) => setTitle(e.target.value)} style={{ ...inputStyle, marginBottom: 14 }} />

      <label style={labelStyle}>Category</label>
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        style={{ ...inputStyle, marginBottom: 14 }}
      >
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <label style={labelStyle}>Duration</label>
      <input
        value={duration}
        onChange={(e) => setDuration(e.target.value)}
        style={{ ...inputStyle, marginBottom: 14 }}
      />

      <label style={labelStyle}>Description</label>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={3}
        style={{ ...inputStyle, marginBottom: 18, resize: "vertical", fontFamily: "Inter, sans-serif" }}
      />

      <button
        onClick={submit}
        disabled={saving}
        style={{
          width: "100%",
          background: COLORS.belt,
          color: COLORS.gi,
          border: "none",
          borderRadius: 7,
          padding: "12px 0",
          fontFamily: "Oswald, sans-serif",
          fontWeight: 600,
          fontSize: 14,
          letterSpacing: 0.5,
          textTransform: "uppercase",
          cursor: saving ? "default" : "pointer",
        }}
      >
        {saving ? "Saving..." : "Save changes"}
      </button>
    </ScreenShell>
  );
}

// ---- Custom video player (native volume popup gets clipped by our layout,
// so we add our own slider that always works) ----
function VideoPlayer({ url }) {
  const videoRef = useRef(null);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);

  const changeVolume = (v) => {
    setVolume(v);
    if (videoRef.current) videoRef.current.volume = v;
    if (v > 0 && muted) setMuted(false);
  };

  const toggleMute = () => {
    setMuted((m) => !m);
  };

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  return (
    <div style={{ marginBottom: 16 }}>
      <video
        ref={videoRef}
        src={url}
        controls
        style={{ width: "100%", borderRadius: 9, display: "block", background: "#000" }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginTop: 8,
          background: COLORS.surface,
          border: `1px solid ${COLORS.line}`,
          borderRadius: 8,
          padding: "8px 12px",
        }}
      >
        <button
          onClick={toggleMute}
          aria-label={muted ? "Unmute" : "Mute"}
          style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}
        >
          {muted || volume === 0 ? (
            <VolumeX size={16} color={COLORS.giDim} />
          ) : (
            <Volume2 size={16} color={COLORS.giDim} />
          )}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={muted ? 0 : volume}
          onChange={(e) => changeVolume(Number(e.target.value))}
          style={{ flex: 1, accentColor: COLORS.belt }}
        />
      </div>
    </div>
  );
}

// ---- Video detail (with real comments, admin edit/delete) ----
function VideoDetail({ video, onBack, isAdmin, token, onChanged }) {
  const [comments, setComments] = useState([]);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadComments = () => {
    setLoading(true);
    fetch(`${API_BASE}/api/videos/${video.id}/comments`)
      .then((r) => r.json())
      .then((data) => {
        setComments(data);
        setError("");
      })
      .catch(() => setError("Couldn't reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  };

  useEffect(loadComments, [video.id]);

  const submit = async () => {
    if (!comment.trim()) return;
    try {
      await fetch(`${API_BASE}/api/videos/${video.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: comment.trim() }),
      });
      setComment("");
      loadComments();
    } catch {
      setError("Couldn't post your comment. Is the backend running?");
    }
  };

  const deleteVideo = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`${API_BASE}/api/videos/${video.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Delete failed");
      onChanged();
      onBack();
    } catch {
      setError("Couldn't delete the video. Is the backend running?");
      setDeleting(false);
    }
  };

  if (editing) {
    return (
      <EditVideo
        video={video}
        token={token}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          onChanged();
          onBack();
        }}
      />
    );
  }

  return (
    <ScreenShell
      title={video.title}
      subtitle={video.category}
      onBack={onBack}
      headerExtra={
        isAdmin && (
          <div style={{ display: "flex", gap: 8, marginTop: 2 }}>
            <button
              onClick={() => setEditing(true)}
              aria-label="Edit video"
              style={{
                background: COLORS.surfaceAlt,
                border: `1px solid ${COLORS.line}`,
                borderRadius: 6,
                padding: 6,
                cursor: "pointer",
              }}
            >
              <Pencil size={14} color={COLORS.giDim} />
            </button>
            <button
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete video"
              style={{
                background: COLORS.surfaceAlt,
                border: `1px solid ${COLORS.line}`,
                borderRadius: 6,
                padding: 6,
                cursor: "pointer",
              }}
            >
              <Trash2 size={14} color={COLORS.danger} />
            </button>
          </div>
        )
      }
    >
      {confirmDelete && (
        <div
          style={{
            background: COLORS.surface,
            border: `1px solid ${COLORS.danger}`,
            borderRadius: 9,
            padding: 14,
            marginBottom: 16,
          }}
        >
          <div style={{ color: COLORS.gi, fontSize: 13.5, marginBottom: 10 }}>
            Delete "{video.title}"? This can't be undone.
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={deleteVideo}
              disabled={deleting}
              style={{
                background: COLORS.danger,
                color: COLORS.gi,
                border: "none",
                borderRadius: 6,
                padding: "8px 14px",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              style={{
                background: COLORS.surfaceAlt,
                color: COLORS.giDim,
                border: `1px solid ${COLORS.line}`,
                borderRadius: 6,
                padding: "8px 14px",
                fontSize: 12.5,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {video.url ? (
        <VideoPlayer url={`${API_BASE}${video.url}`} />
      ) : (
        <div
          style={{
            width: "100%",
            aspectRatio: "16/9",
            background: "#0E0F12",
            borderRadius: 9,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
            border: `1px solid ${COLORS.line}`,
          }}
        >
          <Play size={28} color={COLORS.giDim} />
        </div>
      )}
      {video.description && (
        <div style={{ color: COLORS.giDim, fontSize: 13, marginBottom: 16, lineHeight: 1.5 }}>
          {video.description}
        </div>
      )}

      <div
        style={{
          color: COLORS.giDim,
          fontSize: 12,
          textTransform: "uppercase",
          letterSpacing: 0.5,
          marginBottom: 8,
        }}
      >
        Questions &amp; comments
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {!loading && !error && comments.length === 0 && (
        <div style={{ color: COLORS.giDim, fontSize: 13, marginBottom: 12 }}>
          No questions yet — be the first to ask something about this video.
        </div>
      )}
      {comments.map((c) => (
        <div key={c.id} style={{ ...rowCard, display: "block" }}>
          <div style={{ color: COLORS.gi, fontSize: 13.5 }}>{c.text}</div>
        </div>
      ))}

      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <input
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Ask a question about this technique..."
          style={{ ...inputStyle, flex: 1 }}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button
          onClick={submit}
          style={{
            background: COLORS.belt,
            border: "none",
            color: COLORS.gi,
            borderRadius: 7,
            padding: "0 16px",
            cursor: "pointer",
          }}
        >
          <Send size={15} />
        </button>
      </div>
    </ScreenShell>
  );
}

// ---- Library ----
function LibraryScreen({ videos, loading, error, isAdmin, token, isDesktop, onChanged }) {
  const [expandedCat, setExpandedCat] = useState(null);
  const [selectedVideoId, setSelectedVideoId] = useState(null);

  const selectedVideo = videos.find((v) => v.id === selectedVideoId);
  if (selectedVideo) {
    return (
      <VideoDetail
        video={selectedVideo}
        onBack={() => setSelectedVideoId(null)}
        isAdmin={isAdmin}
        token={token}
        onChanged={onChanged}
      />
    );
  }

  return (
    <ScreenShell title="Library">
      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && <div style={{ color: COLORS.giDim, fontSize: 13 }}>Loading videos...</div>}

      {!loading &&
        !error &&
        CATEGORIES.map((cat) => {
          const catVideos = videos.filter((v) => v.category === cat);
          const isOpen = expandedCat === cat;
          return (
            <div key={cat}>
              <div
                onClick={() => setExpandedCat(isOpen ? null : cat)}
                style={{ ...rowCard, cursor: "pointer" }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 7,
                    background: COLORS.beltDark,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 12,
                    flexShrink: 0,
                  }}
                >
                  <Play size={16} color={COLORS.gi} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ color: COLORS.gi, fontSize: 14.5, fontWeight: 600 }}>{cat}</div>
                  <div style={{ color: COLORS.giDim, fontSize: 12.5 }}>
                    {catVideos.length} video{catVideos.length !== 1 ? "s" : ""}
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  color={COLORS.giDim}
                  style={{ transform: isOpen ? "rotate(90deg)" : "none" }}
                />
              </div>
              {isOpen && (
                <div
                  style={
                    isDesktop
                      ? {
                          marginTop: -4,
                          marginBottom: 12,
                          paddingLeft: 8,
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                          gap: 10,
                        }
                      : { marginTop: -4, marginBottom: 12, paddingLeft: 8 }
                  }
                >
                  {catVideos.length === 0 && (
                    <div style={{ color: COLORS.giDim, fontSize: 12.5, padding: "6px 6px 10px" }}>
                      No videos posted here yet.
                    </div>
                  )}
                  {catVideos.map((v) => (
                    <div
                      key={v.id}
                      onClick={() => setSelectedVideoId(v.id)}
                      style={{
                        ...rowCard,
                        background: COLORS.surfaceAlt,
                        cursor: "pointer",
                        padding: "10px 12px",
                        marginBottom: isDesktop ? 0 : 10,
                      }}
                    >
                      <div style={{ flex: 1, color: COLORS.gi, fontSize: 13.5 }}>{v.title}</div>
                      <div style={{ color: COLORS.giDim, fontSize: 12, marginRight: 8 }}>
                        {v.duration}
                      </div>
                      <ChevronRight size={14} color={COLORS.giDim} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
    </ScreenShell>
  );
}

const AVATAR_COLORS = ["#2E5DA6", "#6B3FA0", "#B0563D", "#3E7A4F", "#A0447A", "#4A7A9E"];
// Switches the app between a phone-style layout (bottom tabs, narrow
// column) and a desktop-style layout (sidebar nav, wider content) based on
// window width, live — resizing the browser flips it immediately.
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== "undefined" && window.innerWidth >= 900
  );
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 900);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return isDesktop;
}

function colorForEmail(email) {
  let hash = 0;
  for (let i = 0; i < email.length; i++) hash = email.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}
function formatWhen(iso) {
  const d = new Date(iso + "Z");
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
}

// ---- Requests ----
function RequestsScreen({ token, isAdmin }) {
  const [requests, setRequests] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    fetch(`${API_BASE}/api/requests`)
      .then((r) => r.json())
      .then((data) => {
        setRequests(data);
        setError("");
      })
      .catch(() => setError("Couldn't reach the server. Is the backend running?"))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const send = async () => {
    if (!text.trim()) return;
    try {
      await fetch(`${API_BASE}/api/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text: text.trim() }),
      });
      setText("");
      load();
    } catch {
      setError("Couldn't send your request. Is the backend running?");
    }
  };

  const removeRequest = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/api/requests/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Delete failed");
      load();
    } catch {
      setError("Couldn't delete that request. Is the backend running?");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ padding: "20px 16px 8px" }}>
        <div
          style={{
            fontFamily: "Oswald, sans-serif",
            fontWeight: 600,
            fontSize: 22,
            color: COLORS.gi,
            letterSpacing: 0.5,
          }}
        >
          Requests
        </div>
        <div style={{ color: COLORS.giDim, fontSize: 13, marginBottom: 10 }}>
          Ask for a video you'd like added next
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "0 16px" }}>
        {error && <ErrorNote>{error}</ErrorNote>}
        {loading && <div style={{ color: COLORS.giDim, fontSize: 13 }}>Loading...</div>}
        {!loading &&
          !error &&
          requests.map((r) => {
            const name = r.author_username || (r.author_email ? r.author_email.split("@")[0] : "Guest");
            const initial = name.charAt(0).toUpperCase();
            return (
              <div
                key={r.id}
                style={{
                  display: "flex",
                  gap: 10,
                  marginBottom: 14,
                  alignItems: "flex-start",
                }}
              >
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    background: r.author_photo_url ? "transparent" : colorForEmail(r.author_email || "guest"),
                    color: COLORS.gi,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: "Oswald, sans-serif",
                    flexShrink: 0,
                    overflow: "hidden",
                  }}
                >
                  {r.author_photo_url ? (
                    <img
                      src={`${API_BASE}${r.author_photo_url}`}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    initial
                  )}
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      gap: 8,
                      marginBottom: 3,
                    }}
                  >
                    <span style={{ color: COLORS.gi, fontSize: 12.5, fontWeight: 600 }}>{name}</span>
                    <span style={{ color: COLORS.giDim, fontSize: 11 }}>{formatWhen(r.created_at)}</span>
                  </div>
                  <div
                    style={{
                      background: COLORS.surface,
                      border: `1px solid ${COLORS.line}`,
                      borderRadius: "3px 12px 12px 12px",
                      padding: "10px 14px",
                      color: COLORS.gi,
                      fontSize: 13.5,
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <span>{r.text}</span>
                    {isAdmin && (
                      <button
                        onClick={() => removeRequest(r.id)}
                        aria-label="Delete request"
                        style={{
                          background: "none",
                          border: "none",
                          color: COLORS.giDim,
                          cursor: "pointer",
                          flexShrink: 0,
                          display: "flex",
                          padding: 2,
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      <div
        style={{
          display: "flex",
          gap: 8,
          padding: "10px 16px 90px",
          borderTop: `1px solid ${COLORS.line}`,
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="e.g. Can you post one on kimura from side control?"
          style={{ ...inputStyle, flex: 1 }}
        />
        <button
          onClick={send}
          style={{
            background: COLORS.belt,
            border: "none",
            color: COLORS.gi,
            borderRadius: 7,
            padding: "0 16px",
            cursor: "pointer",
          }}
        >
          <Send size={15} />
        </button>
      </div>
    </div>
  );
}

// ---- Analyze (locked, coming soon) ----
function AnalyzeScreen() {
  return (
    <ScreenShell title="Analyze" subtitle="AI-powered roll review">
      <div
        style={{
          border: `1px solid ${COLORS.line}`,
          background: COLORS.surface,
          borderRadius: 12,
          padding: "40px 20px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: COLORS.beltDark,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
          }}
        >
          <Sparkles size={22} color={COLORS.amber} />
        </div>
        <div
          style={{
            display: "inline-block",
            background: "rgba(226,162,61,0.15)",
            color: COLORS.amber,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: 0.6,
            textTransform: "uppercase",
            padding: "4px 10px",
            borderRadius: 20,
            marginBottom: 12,
          }}
        >
          Coming soon
        </div>
        <div style={{ color: COLORS.gi, fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
          AI Roll Analysis
        </div>
        <div style={{ color: COLORS.giDim, fontSize: 13, lineHeight: 1.5 }}>
          Upload your sparring or competition footage, mark key moments, and get
          personalized feedback on your mistakes. This feature is still in
          development.
        </div>
      </div>
    </ScreenShell>
  );
}

// ---- Photo crop/zoom modal ----
// Lets the person zoom and drag their photo before it's saved, instead of
// uploading whatever crop the OS file picker happened to give.
function PhotoEditModal({ file, onCancel, onSave }) {
  const VP = 240; // on-screen viewport size (px)
  const OUT = 480; // exported image size (px)
  const imgRef = useRef(null);
  const dragRef = useRef(null);
  const [src, setSrc] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onPointerDown = (e) => {
    setDragging(true);
    dragRef.current = { startX: e.clientX, startY: e.clientY, offset };
  };
  const onPointerMove = (e) => {
    if (!dragging || !dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({ x: dragRef.current.offset.x + dx, y: dragRef.current.offset.y + dy });
  };
  const stopDrag = () => setDragging(false);

  const save = () => {
    const img = imgRef.current;
    if (!img) return;
    setSaving(true);
    const canvas = document.createElement("canvas");
    canvas.width = OUT;
    canvas.height = OUT;
    const ctx = canvas.getContext("2d");

    const naturalW = img.naturalWidth;
    const naturalH = img.naturalHeight;
    const baseScale = Math.max(OUT / naturalW, OUT / naturalH);
    const totalScale = baseScale * zoom;
    const drawW = naturalW * totalScale;
    const drawH = naturalH * totalScale;
    const ratio = OUT / VP;
    const centerX = OUT / 2 + offset.x * ratio;
    const centerY = OUT / 2 + offset.y * ratio;

    ctx.drawImage(img, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
    canvas.toBlob(
      (blob) => {
        setSaving(false);
        if (blob) onSave(blob);
      },
      "image/jpeg",
      0.9
    );
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(10,11,14,0.85)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
        padding: 20,
      }}
      onPointerMove={onPointerMove}
      onPointerUp={stopDrag}
      onPointerLeave={stopDrag}
    >
      <div style={{ color: COLORS.gi, fontSize: 14, fontWeight: 600, marginBottom: 14 }}>
        Adjust your photo
      </div>

      <div
        onPointerDown={onPointerDown}
        style={{
          width: VP,
          height: VP,
          borderRadius: "50%",
          overflow: "hidden",
          position: "relative",
          background: COLORS.surfaceAlt,
          border: `2px solid ${COLORS.line}`,
          cursor: dragging ? "grabbing" : "grab",
          touchAction: "none",
        }}
      >
        {src && (
          <img
            ref={imgRef}
            src={src}
            alt=""
            draggable={false}
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              pointerEvents: "none",
            }}
          />
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, width: VP, marginTop: 18 }}>
        <ZoomIn size={15} color={COLORS.giDim} />
        <input
          type="range"
          min="1"
          max="3"
          step="0.01"
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          style={{ flex: 1, accentColor: COLORS.belt }}
        />
      </div>
      <div style={{ color: COLORS.giDim, fontSize: 11.5, marginTop: 6 }}>Drag to reposition</div>

      <div style={{ display: "flex", gap: 10, marginTop: 22 }}>
        <button
          onClick={onCancel}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "none",
            border: `1px solid ${COLORS.line}`,
            color: COLORS.giDim,
            borderRadius: 7,
            padding: "9px 18px",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          <X size={14} /> Cancel
        </button>
        <button
          onClick={save}
          disabled={saving}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: COLORS.belt,
            border: "none",
            color: COLORS.gi,
            borderRadius: 7,
            padding: "9px 18px",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Check size={14} /> {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

function ProfileScreen({ email, username, belt, stripes, academy, photoUrl, token, onLogout, onProfileChanged }) {
  const beltColor = BELT_COLORS[belt] || BELT_COLORS.White;
  const textColor = belt === "White" ? "#15171C" : COLORS.gi;
  const fileInputRef = useRef(null);

  const [academyInput, setAcademyInput] = useState(academy || "");
  const [editingAcademy, setEditingAcademy] = useState(false);
  const [savingAcademy, setSavingAcademy] = useState(false);
  const [usernameInput, setUsernameInput] = useState(username || "");
  const [editingUsername, setEditingUsername] = useState(false);
  const [savingUsername, setSavingUsername] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [savingBelt, setSavingBelt] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => setAcademyInput(academy || ""), [academy]);
  useEffect(() => setUsernameInput(username || ""), [username]);

  const saveUsername = async () => {
    if (usernameInput.trim().length < 2) {
      setError("Username must be at least 2 characters.");
      return;
    }
    setSavingUsername(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ username: usernameInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't save your username.");
        return;
      }
      setEditingUsername(false);
      onProfileChanged();
    } catch {
      setError("Couldn't save your username. Is the backend running?");
    } finally {
      setSavingUsername(false);
    }
  };

  const saveAcademy = async () => {
    setSavingAcademy(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ academy: academyInput.trim() }),
      });
      if (!res.ok) throw new Error("Save failed");
      setEditingAcademy(false);
      onProfileChanged();
    } catch {
      setError("Couldn't save your academy. Is the backend running?");
    } finally {
      setSavingAcademy(false);
    }
  };

  const saveBeltStripes = async (newBelt, newStripes) => {
    setSavingBelt(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ belt: newBelt, stripes: newStripes }),
      });
      if (!res.ok) throw new Error("Save failed");
      onProfileChanged();
    } catch {
      setError("Couldn't save your belt. Is the backend running?");
    } finally {
      setSavingBelt(false);
    }
  };

  const handlePhotoPick = (e) => {
    const file = e.target.files[0];
    if (file) setPendingFile(file);
    e.target.value = "";
  };

  const uploadCroppedPhoto = async (blob) => {
    setPendingFile(null);
    setUploadingPhoto(true);
    setError("");
    try {
      const form = new FormData();
      form.append("photo", blob, "profile.jpg");
      const res = await fetch(`${API_BASE}/api/profile/photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");
      onProfileChanged();
    } catch {
      setError("Couldn't upload your photo. Is the backend running?");
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <ScreenShell title="Profile" subtitle="Your account">
      {error && <ErrorNote>{error}</ErrorNote>}
      {pendingFile && (
        <PhotoEditModal
          file={pendingFile}
          onCancel={() => setPendingFile(null)}
          onSave={uploadCroppedPhoto}
        />
      )}

      {/* Header card */}
      <div
        style={{
          background: `linear-gradient(180deg, ${beltColor}22 0%, ${COLORS.surface} 65%)`,
          border: `1px solid ${COLORS.line}`,
          borderRadius: 14,
          padding: "24px 18px 18px",
          textAlign: "center",
          marginBottom: 16,
        }}
      >
        <div
          onClick={() => fileInputRef.current?.click()}
          style={{
            width: 84,
            height: 84,
            borderRadius: "50%",
            background: photoUrl ? "transparent" : beltColor,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Oswald, sans-serif",
            color: textColor,
            fontWeight: 700,
            fontSize: 26,
            cursor: "pointer",
            position: "relative",
            overflow: "hidden",
            border: `3px solid ${beltColor}`,
            boxShadow: `0 0 0 3px ${COLORS.bg}`,
            margin: "0 auto",
          }}
        >
          {photoUrl ? (
            <img
              src={`${API_BASE}${photoUrl}`}
              alt="Profile"
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            (username || email || "?").charAt(0).toUpperCase()
          )}
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              background: "rgba(0,0,0,0.55)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "4px 0",
            }}
          >
            <Pencil size={11} color={COLORS.gi} />
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoPick}
          style={{ display: "none" }}
        />
        {uploadingPhoto && (
          <div style={{ color: COLORS.giDim, fontSize: 11.5, marginTop: 6 }}>Uploading...</div>
        )}

        {editingUsername ? (
          <div style={{ marginTop: 12 }}>
            <input
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveUsername()}
              autoFocus
              style={{ ...inputStyle, textAlign: "center", fontFamily: "Oswald, sans-serif", fontSize: 16 }}
            />
            <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 8 }}>
              <button
                onClick={saveUsername}
                disabled={savingUsername}
                style={{
                  background: COLORS.belt,
                  color: COLORS.gi,
                  border: "none",
                  borderRadius: 6,
                  padding: "6px 14px",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {savingUsername ? "Saving..." : "Save"}
              </button>
              <button
                onClick={() => {
                  setEditingUsername(false);
                  setUsernameInput(username || "");
                  setError("");
                }}
                style={{
                  background: "none",
                  border: `1px solid ${COLORS.line}`,
                  color: COLORS.giDim,
                  borderRadius: 6,
                  padding: "6px 14px",
                  fontSize: 12.5,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div
            onClick={() => setEditingUsername(true)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              marginTop: 12,
              cursor: "pointer",
            }}
          >
            <div
              style={{
                fontFamily: "Oswald, sans-serif",
                fontWeight: 600,
                fontSize: 19,
                color: COLORS.gi,
              }}
            >
              {username || "Unnamed"}
            </div>
            <Pencil size={12} color={COLORS.giDim} />
          </div>
        )}
        {email && <div style={{ color: COLORS.giDim, fontSize: 12, marginTop: 2 }}>{email}</div>}

        <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
          <BeltBar stripes={stripes || 0} width={110} color={beltColor} />
        </div>
        <div style={{ color: COLORS.giDim, fontSize: 12, marginTop: 6 }}>
          {belt || "White"} belt{(stripes || 0) > 0 ? ` · ${stripes} stripe${stripes > 1 ? "s" : ""}` : ""}
        </div>
      </div>

      {/* Belt & stripes editor */}
      <div style={{ ...rowCard, flexDirection: "column", alignItems: "stretch" }}>
        <span style={{ ...labelStyle, marginBottom: 10 }}>Belt & stripes</span>

        <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
          {BELTS.map((b) => (
            <button
              key={b}
              onClick={() => saveBeltStripes(b, stripes || 0)}
              disabled={savingBelt}
              aria-label={b}
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                background: BELT_COLORS[b],
                border: b === belt ? `2px solid ${COLORS.gi}` : `2px solid transparent`,
                boxShadow: b === belt ? `0 0 0 2px ${BELT_COLORS[b]}` : "none",
                cursor: savingBelt ? "default" : "pointer",
                padding: 0,
              }}
            />
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ color: COLORS.gi, fontSize: 13 }}>Stripes</span>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              onClick={() => saveBeltStripes(belt, Math.max(0, (stripes || 0) - 1))}
              disabled={savingBelt || (stripes || 0) <= 0}
              style={{
                width: 26,
                height: 26,
                borderRadius: 6,
                background: COLORS.surfaceAlt,
                border: `1px solid ${COLORS.line}`,
                color: COLORS.gi,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Minus size={13} />
            </button>
            <span style={{ color: COLORS.gi, fontSize: 14, fontWeight: 600, minWidth: 14, textAlign: "center" }}>
              {stripes || 0}
            </span>
            <button
              onClick={() => saveBeltStripes(belt, Math.min(4, (stripes || 0) + 1))}
              disabled={savingBelt || (stripes || 0) >= 4}
              style={{
                width: 26,
                height: 26,
                borderRadius: 6,
                background: COLORS.surfaceAlt,
                border: `1px solid ${COLORS.line}`,
                color: COLORS.gi,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Plus size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Academy */}
      <div style={{ ...rowCard, flexDirection: "column", alignItems: "stretch" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, ...labelStyle, marginBottom: 0 }}>
            <Landmark size={12} /> Academy
          </span>
          {!editingAcademy && (
            <button
              onClick={() => setEditingAcademy(true)}
              style={{ background: "none", border: "none", color: COLORS.giDim, cursor: "pointer", display: "flex" }}
            >
              <Pencil size={13} />
            </button>
          )}
        </div>
        {editingAcademy ? (
          <>
            <input
              value={academyInput}
              onChange={(e) => setAcademyInput(e.target.value)}
              placeholder="e.g. Gracie Barra Rabat"
              style={{ ...inputStyle, marginTop: 8 }}
              onKeyDown={(e) => e.key === "Enter" && saveAcademy()}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button
                onClick={saveAcademy}
                disabled={savingAcademy}
                style={{
                  background: COLORS.belt,
                  color: COLORS.gi,
                  border: "none",
                  borderRadius: 6,
                  padding: "7px 14px",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {savingAcademy ? "Saving..." : "Save"}
              </button>
              <button
                onClick={() => {
                  setEditingAcademy(false);
                  setAcademyInput(academy || "");
                }}
                style={{
                  background: "none",
                  border: `1px solid ${COLORS.line}`,
                  color: COLORS.giDim,
                  borderRadius: 6,
                  padding: "7px 14px",
                  fontSize: 12.5,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <div style={{ color: academy ? COLORS.gi : COLORS.giDim, fontSize: 13.5, marginTop: 4 }}>
            {academy || "Not set — tap the pencil to add it"}
          </div>
        )}
      </div>

      <button
        onClick={onLogout}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          width: "100%",
          marginTop: 20,
          background: "none",
          border: `1px solid ${COLORS.line}`,
          color: COLORS.giDim,
          borderRadius: 7,
          padding: "10px 0",
          fontSize: 13,
          cursor: "pointer",
        }}
      >
        <LogOut size={14} /> Log out
      </button>
    </ScreenShell>
  );
}

// ---- Admin: upload (no code needed — access is tied to the coach's account) ----
function AdminUpload({ token, onClose, onPosted }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!title.trim()) return;
    setPosting(true);
    setError("");
    try {
      const form = new FormData();
      form.append("title", title.trim());
      form.append("category", category);
      form.append("description", description.trim());
      if (file) form.append("video", file);

      const res = await fetch(`${API_BASE}/api/videos`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");

      setPosted(true);
      setTitle("");
      setDescription("");
      setFile(null);
      onPosted();
      setTimeout(() => setPosted(false), 2000);
    } catch {
      setError("Couldn't post the video. Is the backend running on port 3001?");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: COLORS.bg,
        overflowY: "auto",
        zIndex: 10,
      }}
    >
      <ScreenShell title="Post a tutorial" subtitle="Visible only to you" onBack={onClose}>
        {error && <ErrorNote>{error}</ErrorNote>}

        <label style={labelStyle}>Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Armbar from closed guard"
          style={{ ...inputStyle, marginBottom: 14 }}
        />

        <label style={labelStyle}>Category</label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          style={{ ...inputStyle, marginBottom: 14 }}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <label style={labelStyle}>Description (optional)</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What this video covers..."
          rows={3}
          style={{ ...inputStyle, marginBottom: 14, resize: "vertical", fontFamily: "Inter, sans-serif" }}
        />

        <label style={labelStyle}>Video file</label>
        <label
          style={{
            display: "block",
            border: `2px dashed ${COLORS.line}`,
            borderRadius: 9,
            padding: "18px 14px",
            textAlign: "center",
            marginBottom: 18,
            color: COLORS.giDim,
            fontSize: 12.5,
            cursor: "pointer",
          }}
        >
          <Upload size={18} style={{ marginBottom: 6 }} />
          <div>{file ? file.name : "Tap to choose a video file"}</div>
          <input
            type="file"
            accept="video/*"
            onChange={(e) => setFile(e.target.files[0] || null)}
            style={{ display: "none" }}
          />
        </label>

        <button
          onClick={submit}
          disabled={posting}
          style={{
            width: "100%",
            background: posted ? "#3E7A4F" : COLORS.belt,
            color: COLORS.gi,
            border: "none",
            borderRadius: 7,
            padding: "12px 0",
            fontFamily: "Oswald, sans-serif",
            fontWeight: 600,
            fontSize: 14,
            letterSpacing: 0.5,
            textTransform: "uppercase",
            cursor: posting ? "default" : "pointer",
          }}
        >
          {posting ? "Uploading..." : posted ? "Posted ✓" : "Post video"}
        </button>
      </ScreenShell>
    </div>
  );
}

const TABS = [
  { key: "library", label: "Library", icon: BookOpen },
  { key: "requests", label: "Requests", icon: MessageSquare },
  { key: "analyze", label: "Analyze", icon: Video },
  { key: "profile", label: "Profile", icon: User },
];

function MainApp({ email, username, belt, stripes, academy, photoUrl, token, onLogout, onProfileChanged }) {
  const [tab, setTab] = useState("library");
  const [videos, setVideos] = useState([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [videosError, setVideosError] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const isAdmin = !!COACH_EMAIL && email?.toLowerCase() === COACH_EMAIL;
  const isDesktop = useIsDesktop();

  const loadVideos = () => {
    setVideosLoading(true);
    fetch(`${API_BASE}/api/videos`)
      .then((r) => r.json())
      .then((data) => {
        setVideos(data);
        setVideosError("");
      })
      .catch(() =>
        setVideosError("Couldn't reach the server. Make sure the backend is running on port 3001.")
      )
      .finally(() => setVideosLoading(false));
  };

  useEffect(loadVideos, []);

  const screen = (
    <>
      {tab === "library" && (
        <LibraryScreen
          videos={videos}
          loading={videosLoading}
          error={videosError}
          isAdmin={isAdmin}
          token={token}
          isDesktop={isDesktop}
          onChanged={loadVideos}
        />
      )}
      {tab === "requests" && <RequestsScreen token={token} isAdmin={isAdmin} />}
      {tab === "analyze" && <AnalyzeScreen />}
      {tab === "profile" && (
        <ProfileScreen
          email={email}
          username={username}
          belt={belt}
          stripes={stripes}
          academy={academy}
          photoUrl={photoUrl}
          token={token}
          onLogout={onLogout}
          onProfileChanged={onProfileChanged}
        />
      )}
    </>
  );

  if (isDesktop) {
    return (
      <div style={{ height: "100%", display: "flex", background: COLORS.bg }}>
        <style>{FONT_IMPORT}</style>

        {/* Sidebar */}
        <div
          style={{
            width: 220,
            flexShrink: 0,
            borderRight: `1px solid ${COLORS.line}`,
            display: "flex",
            flexDirection: "column",
            padding: "24px 16px",
          }}
        >
          <div
            style={{
              fontFamily: "Oswald, sans-serif",
              fontWeight: 700,
              fontSize: 20,
              letterSpacing: 2,
              color: COLORS.gi,
              textTransform: "uppercase",
              marginBottom: 4,
              paddingLeft: 8,
            }}
          >
            Tatami
          </div>
          <div style={{ paddingLeft: 8, marginBottom: 28 }}>
            <BeltBar stripes={stripes || 0} width={90} color={BELT_COLORS[belt] || BELT_COLORS.White} />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {TABS.map(({ key, label, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 12px",
                    background: active ? COLORS.surface : "none",
                    border: "none",
                    borderRadius: 8,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <Icon size={17} color={active ? COLORS.gi : COLORS.giDim} />
                  <span
                    style={{
                      fontSize: 13.5,
                      color: active ? COLORS.gi : COLORS.giDim,
                      fontFamily: "Inter, sans-serif",
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <button
              onClick={() => setUploadOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginTop: 24,
                padding: "10px 12px",
                background: "rgba(226,162,61,0.12)",
                border: `1px solid rgba(226,162,61,0.3)`,
                borderRadius: 8,
                cursor: "pointer",
                color: COLORS.amber,
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <Unlock size={15} /> Post a tutorial
            </button>
          )}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto" }}>
          <div style={{ maxWidth: 900, margin: "0 auto" }}>{screen}</div>
        </div>

        {uploadOpen && (
          <AdminUpload token={token} onClose={() => setUploadOpen(false)} onPosted={loadVideos} />
        )}
      </div>
    );
  }

  return (
    <div style={{ height: "100%", position: "relative", display: "flex", flexDirection: "column", background: COLORS.bg }}>
      <style>{FONT_IMPORT}</style>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 16px 10px",
          borderBottom: `1px solid ${COLORS.line}`,
        }}
      >
        <div
          style={{
            fontFamily: "Oswald, sans-serif",
            fontWeight: 700,
            fontSize: 18,
            letterSpacing: 2,
            color: COLORS.gi,
            textTransform: "uppercase",
          }}
        >
          Tatami
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {isAdmin && (
            <button
              onClick={() => setUploadOpen(true)}
              aria-label="Post a tutorial"
              style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}
            >
              <Unlock size={16} color={COLORS.amber} />
            </button>
          )}
          <BeltBar stripes={stripes || 0} width={54} color={BELT_COLORS[belt] || BELT_COLORS.White} />
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto" }}>{screen}</div>

      <div
        style={{
          position: "sticky",
          bottom: 0,
          display: "flex",
          borderTop: `1px solid ${COLORS.line}`,
          background: COLORS.surface,
        }}
      >
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              onClick={() => setTab(key)}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
                padding: "10px 0 12px",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              <Icon size={18} color={active ? COLORS.gi : COLORS.giDim} />
              <span
                style={{
                  fontSize: 10.5,
                  color: active ? COLORS.gi : COLORS.giDim,
                  fontFamily: "Inter, sans-serif",
                  fontWeight: active ? 600 : 400,
                }}
              >
                {label}
              </span>
              {active && (
                <div
                  style={{ width: 16, height: 2.5, borderRadius: 2, background: COLORS.belt, marginTop: 1 }}
                />
              )}
            </button>
          );
        })}
      </div>

      {uploadOpen && (
        <AdminUpload token={token} onClose={() => setUploadOpen(false)} onPosted={loadVideos} />
      )}
    </div>
  );
}

export default function TatamiApp() {
  const [auth, setAuth] = useState(null); // { token, email, username, belt, stripes, academy, photoUrl } | null
  const [checking, setChecking] = useState(true);
  const isDesktop = useIsDesktop();

  const refreshMe = (token) => {
    fetch(`${API_BASE}/api/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) =>
        setAuth({
          token,
          email: data.email,
          username: data.username,
          belt: data.belt,
          stripes: data.stripes,
          academy: data.academy,
          photoUrl: data.photoUrl,
        })
      )
      .catch(() => {});
  };

  // On load, check for a saved session and verify it's still valid
  useEffect(() => {
    const token = localStorage.getItem("tatami_token");
    if (!token) {
      setChecking(false);
      return;
    }
    fetch(`${API_BASE}/api/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) =>
        setAuth({
          token,
          email: data.email,
          username: data.username,
          belt: data.belt,
          stripes: data.stripes,
          academy: data.academy,
          photoUrl: data.photoUrl,
        })
      )
      .catch(() => localStorage.removeItem("tatami_token"))
      .finally(() => setChecking(false));
  }, []);

  const handleAuthed = (token, email, username, belt, stripes, academy, photoUrl) => {
    localStorage.setItem("tatami_token", token);
    setAuth({ token, email, username, belt, stripes, academy, photoUrl });
  };

  const handleLogout = () => {
    localStorage.removeItem("tatami_token");
    setAuth(null);
  };

  return (
    <div
      style={{
        height: "100vh",
        maxWidth: isDesktop ? "none" : 420,
        margin: "0 auto",
        background: COLORS.bg,
        overflow: "hidden",
      }}
    >
      {checking ? null : auth ? (
        <MainApp
          email={auth.email}
          username={auth.username}
          belt={auth.belt}
          stripes={auth.stripes}
          academy={auth.academy}
          photoUrl={auth.photoUrl}
          token={auth.token}
          onLogout={handleLogout}
          onProfileChanged={() => refreshMe(auth.token)}
        />
      ) : (
        <LoginScreen onAuthed={handleAuthed} />
      )}
    </div>
  );
}
