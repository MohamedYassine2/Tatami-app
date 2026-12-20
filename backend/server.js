import express from "express";
import cors from "cors";
import multer from "multer";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Secrets and personal settings come from a .env file (see .env.example),
// which is never committed to GitHub.
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error("Missing JWT_SECRET. Copy .env.example to .env and set a long random value.");
  process.exit(1);
}

// Only this account gets coach features. Checked against the logged-in
// user's email on every admin-only request below — not just hidden in
// the frontend.
const COACH_EMAIL = (process.env.COACH_EMAIL || "").toLowerCase();

// Email sender for verification codes, via Brevo's free SMTP relay (Gmail
// blocks App Passwords on some accounts, and Brevo avoids that entirely).
// Requires EMAIL_USER (your Brevo SMTP login) and EMAIL_PASS (your Brevo
// SMTP key) in a .env file — both come from the Brevo dashboard, not your
// email password.
const transporter = nodemailer.createTransport({
  host: "smtp-relay.brevo.com",
  port: 587,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendVerificationCode(toEmail, code) {
  const info = await transporter.sendMail({
    from: `"Tatami" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: "Your Tatami verification code",
    text: `Your verification code is ${code}. It expires in 10 minutes.`,
    html: `<p>Your verification code is:</p><h2 style="letter-spacing:4px">${code}</h2><p>It expires in 10 minutes.</p>`,
  });
  console.log("Email accepted by Gmail:", info.accepted, "| messageId:", info.messageId);
  if (info.rejected && info.rejected.length) {
    console.log("Email REJECTED for:", info.rejected);
  }
}

const UPLOAD_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

const db = new DatabaseSync(path.join(__dirname, "tatami.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    duration TEXT,
    description TEXT,
    filename TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    video_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    author_email TEXT,
    author_username TEXT,
    author_photo TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    username TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    belt TEXT DEFAULT 'White',
    stripes INTEGER DEFAULT 0,
    academy TEXT,
    profile_photo TEXT,
    verified INTEGER DEFAULT 0,
    verification_code TEXT,
    verification_expires TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// If the users table already existed from before belt was added, add the
// column now. Fails harmlessly if it's already there.
try {
  db.exec("ALTER TABLE users ADD COLUMN belt TEXT DEFAULT 'White'");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE requests ADD COLUMN author_email TEXT");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE users ADD COLUMN academy TEXT");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE users ADD COLUMN profile_photo TEXT");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE users ADD COLUMN username TEXT");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE users ADD COLUMN stripes INTEGER DEFAULT 0");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE requests ADD COLUMN author_username TEXT");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE requests ADD COLUMN author_photo TEXT");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE users ADD COLUMN verified INTEGER DEFAULT 0");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE users ADD COLUMN verification_code TEXT");
} catch {
  // column already exists — fine
}
try {
  db.exec("ALTER TABLE users ADD COLUMN verification_expires TEXT");
} catch {
  // column already exists — fine
}

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  },
});
const upload = multer({ storage, limits: { fileSize: 500 * 1024 * 1024 } }); // 500MB cap for videos
const uploadPhoto = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } }); // 15MB cap for photos

function requireAuth(req, res, next) {
  const header = req.header("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Not logged in" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session" });
  }
}

// Coach-only routes: must be logged in AND be the coach account.
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (!COACH_EMAIL || req.user.email.toLowerCase() !== COACH_EMAIL) {
      return res.status(403).json({ error: "Not authorized" });
    }
    next();
  });
}

// ---- Auth ----
const VALID_BELTS = ["White", "Blue", "Purple", "Brown", "Black"];

function issueToken(user) {
  return jwt.sign({ id: user.id, email: user.email, username: user.username }, JWT_SECRET, {
    expiresIn: "30d",
  });
}

function authPayload(token, user) {
  return {
    token,
    email: user.email,
    username: user.username || "",
    belt: user.belt || "White",
    stripes: user.stripes ?? 0,
    academy: user.academy || "",
    photoUrl: user.profile_photo ? `/uploads/${user.profile_photo}` : null,
  };
}

app.post("/api/signup", async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const username = (req.body.username || "").trim();
  const { password, belt, academy } = req.body;
  if (!email || !email.includes("@")) {
    return res.status(400).json({ error: "Enter a valid email" });
  }
  if (!username || username.length < 2) {
    return res.status(400).json({ error: "Username must be at least 2 characters" });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }
  const chosenBelt = VALID_BELTS.includes(belt) ? belt : "White";

  // Unverified signups don't actually own their email/username — someone
  // who never finished verifying shouldn't be able to permanently block
  // that email or username for everyone else. Only a completed, verified
  // account counts as "taken".
  const existingEmail = db.prepare("SELECT id, verified FROM users WHERE email = ?").get(email);
  if (existingEmail && existingEmail.verified) {
    return res.status(409).json({ error: "An account with that email already exists" });
  }
  const existingUsername = db
    .prepare("SELECT id, verified FROM users WHERE username = ? COLLATE NOCASE")
    .get(username);
  if (existingUsername && existingUsername.verified) {
    return res.status(409).json({ error: "That username is already taken" });
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  try {
    await sendVerificationCode(email, code);
  } catch (err) {
    console.error("Email send failed:", err.message);
    return res.status(500).json({
      error: "Couldn't send the verification email. Check the server's email setup.",
    });
  }

  // Clear out any stale unverified rows holding this email or this
  // username before inserting the fresh one (both columns are UNIQUE).
  db.prepare("DELETE FROM users WHERE email = ? AND verified = 0").run(email);
  db.prepare("DELETE FROM users WHERE username = ? COLLATE NOCASE AND verified = 0").run(username);

  const hash = bcrypt.hashSync(password, 10);
  db.prepare(
    "INSERT INTO users (email, username, password_hash, belt, academy, verified, verification_code, verification_expires) VALUES (?, ?, ?, ?, ?, 0, ?, ?)"
  ).run(email, username, hash, chosenBelt, (academy || "").trim(), code, expires);

  res.json({ needsVerification: true, email });
});

app.post("/api/verify-email", (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const code = (req.body.code || "").trim();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user) return res.status(404).json({ error: "Account not found" });
  if (user.verified) {
    const token = issueToken(user);
    return res.json(authPayload(token, user));
  }
  if (!user.verification_code || user.verification_code !== code) {
    return res.status(400).json({ error: "Incorrect code" });
  }
  if (new Date(user.verification_expires) < new Date()) {
    return res.status(400).json({ error: "That code expired. Request a new one." });
  }

  db.prepare(
    "UPDATE users SET verified = 1, verification_code = NULL, verification_expires = NULL WHERE id = ?"
  ).run(user.id);

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id);
  const token = issueToken(updated);
  res.json(authPayload(token, updated));
});

app.post("/api/resend-code", async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user) return res.status(404).json({ error: "Account not found" });
  if (user.verified) return res.status(400).json({ error: "This account is already verified" });

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  try {
    await sendVerificationCode(email, code);
  } catch (err) {
    console.error("Email send failed:", err.message);
    return res.status(500).json({ error: "Couldn't send the verification email." });
  }

  db.prepare("UPDATE users SET verification_code = ?, verification_expires = ? WHERE id = ?").run(
    code,
    expires,
    user.id
  );
  res.json({ ok: true });
});

app.post("/api/login", (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const { password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user || !bcrypt.compareSync(password || "", user.password_hash)) {
    return res.status(401).json({ error: "Incorrect email or password" });
  }
  if (!user.verified) {
    return res.status(403).json({ error: "Please verify your email first", needsVerification: true, email });
  }
  const token = issueToken(user);
  res.json(authPayload(token, user));
});

app.get("/api/me", requireAuth, (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  if (!user) return res.status(401).json({ error: "User not found" });
  res.json({
    email: user.email,
    username: user.username || "",
    belt: user.belt || "White",
    stripes: user.stripes ?? 0,
    academy: user.academy || "",
    photoUrl: user.profile_photo ? `/uploads/${user.profile_photo}` : null,
    isCoach: !!COACH_EMAIL && user.email.toLowerCase() === COACH_EMAIL,
  });
});

// Update academy, belt, stripes, and/or username
app.patch("/api/profile", requireAuth, (req, res) => {
  const current = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  if (!current) return res.status(404).json({ error: "User not found" });

  const academy = req.body.academy !== undefined ? req.body.academy.trim() : current.academy;
  const belt = VALID_BELTS.includes(req.body.belt) ? req.body.belt : current.belt;
  let stripes = req.body.stripes !== undefined ? Number(req.body.stripes) : current.stripes;
  if (Number.isNaN(stripes)) stripes = current.stripes;
  stripes = Math.max(0, Math.min(4, stripes));

  let username = current.username;
  if (req.body.username !== undefined) {
    const wanted = req.body.username.trim();
    if (wanted.length < 2) {
      return res.status(400).json({ error: "Username must be at least 2 characters" });
    }
    if (wanted.toLowerCase() !== (current.username || "").toLowerCase()) {
      const taken = db
        .prepare("SELECT id FROM users WHERE username = ? COLLATE NOCASE AND id != ? AND verified = 1")
        .get(wanted, current.id);
      if (taken) {
        return res.status(409).json({ error: "That username is already taken" });
      }
    }
    username = wanted;
  }

  db.prepare("UPDATE users SET academy = ?, belt = ?, stripes = ?, username = ? WHERE id = ?").run(
    academy,
    belt,
    stripes,
    username,
    req.user.id
  );
  res.json({ ok: true, academy, belt, stripes, username });
});

// Upload/replace profile photo
app.post("/api/profile/photo", requireAuth, uploadPhoto.single("photo"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No photo received" });

  const existing = db.prepare("SELECT profile_photo FROM users WHERE id = ?").get(req.user.id);
  if (existing?.profile_photo) {
    const oldPath = path.join(UPLOAD_DIR, existing.profile_photo);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }

  db.prepare("UPDATE users SET profile_photo = ? WHERE id = ?").run(req.file.filename, req.user.id);
  res.json({ photoUrl: `/uploads/${req.file.filename}` });
});

// ---- Videos ----
app.get("/api/videos", (req, res) => {
  const videos = db.prepare("SELECT * FROM videos ORDER BY created_at DESC").all();
  const withExtras = videos.map((v) => ({
    ...v,
    url: v.filename ? `/uploads/${v.filename}` : null,
    commentCount: db
      .prepare("SELECT COUNT(*) as c FROM comments WHERE video_id = ?")
      .get(v.id).c,
  }));
  res.json(withExtras);
});

app.post("/api/videos", requireAdmin, upload.single("video"), (req, res) => {
  const { title, category, duration, description } = req.body;
  if (!title || !category) {
    return res.status(400).json({ error: "Title and category are required" });
  }
  const filename = req.file ? req.file.filename : null;
  const info = db
    .prepare(
      "INSERT INTO videos (title, category, duration, description, filename) VALUES (?, ?, ?, ?, ?)"
    )
    .run(title, category, duration || "", description || "", filename);
  res.json({ id: Number(info.lastInsertRowid) });
});

app.patch("/api/videos/:id", requireAdmin, (req, res) => {
  const { title, category, duration, description } = req.body;
  const existing = db.prepare("SELECT * FROM videos WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Video not found" });

  db.prepare(
    "UPDATE videos SET title = ?, category = ?, duration = ?, description = ? WHERE id = ?"
  ).run(
    title ?? existing.title,
    category ?? existing.category,
    duration ?? existing.duration,
    description ?? existing.description,
    req.params.id
  );
  res.json({ ok: true });
});

app.delete("/api/videos/:id", requireAdmin, (req, res) => {
  const existing = db.prepare("SELECT * FROM videos WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Video not found" });

  if (existing.filename) {
    const filePath = path.join(UPLOAD_DIR, existing.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  db.prepare("DELETE FROM comments WHERE video_id = ?").run(req.params.id);
  db.prepare("DELETE FROM videos WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

// ---- Comments ----
app.get("/api/videos/:id/comments", (req, res) => {
  const comments = db
    .prepare("SELECT * FROM comments WHERE video_id = ? ORDER BY created_at ASC")
    .all(req.params.id);
  res.json(comments);
});

app.post("/api/videos/:id/comments", (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ error: "Comment text required" });
  }
  const info = db
    .prepare("INSERT INTO comments (video_id, text) VALUES (?, ?)")
    .run(req.params.id, text.trim());
  res.json({ id: Number(info.lastInsertRowid), video_id: Number(req.params.id), text: text.trim() });
});

// ---- Requests ----
app.get("/api/requests", (req, res) => {
  const requests = db.prepare("SELECT * FROM requests ORDER BY created_at ASC").all();
  const withPhotoUrl = requests.map((r) => ({
    ...r,
    author_photo_url: r.author_photo ? `/uploads/${r.author_photo}` : null,
  }));
  res.json(withPhotoUrl);
});

app.post("/api/requests", requireAuth, (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ error: "Request text required" });
  }
  const author = db.prepare("SELECT username, profile_photo FROM users WHERE id = ?").get(req.user.id);
  const info = db
    .prepare("INSERT INTO requests (text, author_email, author_username, author_photo) VALUES (?, ?, ?, ?)")
    .run(text.trim(), req.user.email, author?.username || "", author?.profile_photo || null);
  res.json({
    id: Number(info.lastInsertRowid),
    text: text.trim(),
    author_email: req.user.email,
    author_username: author?.username || "",
    author_photo_url: author?.profile_photo ? `/uploads/${author.profile_photo}` : null,
  });
});

app.delete("/api/requests/:id", requireAdmin, (req, res) => {
  const existing = db.prepare("SELECT id FROM requests WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Request not found" });
  db.prepare("DELETE FROM requests WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.listen(3001, () => {
  console.log("Tatami backend running on http://localhost:3001");
});