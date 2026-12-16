import { Router } from "express";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { User, Session } from "../models/User.js";

const derive = promisify(scrypt);
const digest = token => createHash("sha256").update(token).digest("hex");
const lifetime = 7 * 24 * 60 * 60 * 1000;
const cookie = "studypilot_sid";
const options = {
  httpOnly: true, sameSite: "lax", path: "/api",
  secure: process.env.NODE_ENV === "production",
};

function sessionId(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)studypilot_sid=([a-f0-9]{64})(?:;|$)/)?.[1];
  return token && digest(token);
}

export async function requireUser(req, res, next) {
  const id = sessionId(req);
  const session = id && await Session.findOne({ _id: id, expiresAt: { $gt: new Date() } })
    .populate("user", "email");
  if (!session?.user) return res.status(401).json({ error: "Please sign in." });
  req.owner = session.user._id;
  req.user = { id: session.user.id, email: session.user.email };
  next();
}

export function apiGuard(req, res, next) {
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.get("Origin");
    if ((origin && origin !== (process.env.CLIENT_ORIGIN || "http://localhost:5173")) ||
        req.get("X-StudyPilot") !== "1") {
      return res.status(403).json({ error: "Invalid request origin or header." });
    }
  }
  next();
}

// Limit expensive password checks on this classroom server.
const attempts = new Map();
setInterval(() => {
  for (const [key, entry] of attempts) if (entry.until <= Date.now()) attempts.delete(key);
}, 60000).unref();

function credentials(signup) {
  return async (req, res) => {
    const { email, password } = req.body ?? {};
    const address = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254 ||
        typeof password !== "string" || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: "Enter a valid email and an 8–128 character password." });
    }
    const key = req.ip + ":" + address;
    let entry = attempts.get(key);
    if (!entry || entry.until <= Date.now()) {
      entry = { count: 0, until: Date.now() + 60000 };
      attempts.set(key, entry);
    }
    if (++entry.count > 10) return res.status(429).json({ error: "Try again in a minute." });

    let user = signup ? null : await User.findOne({ email: address }).select("+salt +passwordHash");
    const salt = user?.salt || randomBytes(16).toString("hex");
    const hash = await derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
    if (signup) {
      try {
        user = await User.create({ email: address, salt, passwordHash: hash.toString("hex") });
      } catch (err) {
        if (err.code !== 11000) throw err;
        return res.status(409).json({ error: "Email already registered. Sign in instead." });
      }
    } else if (!user || !timingSafeEqual(hash, Buffer.from(user.passwordHash, "hex"))) {
      return res.status(401).json({ error: "Incorrect email or password." });
    }

    const previous = sessionId(req);
    if (previous) await Session.deleteOne({ _id: previous });
    const token = randomBytes(32).toString("hex");
    await Session.create({ _id: digest(token), user: user._id, expiresAt: new Date(Date.now() + lifetime) });
    res.cookie(cookie, token, { ...options, maxAge: lifetime });
    res.status(signup ? 201 : 200).json({ id: user.id, email: user.email });
  };
}

const router = Router();
router.post("/signup", credentials(true));
router.post("/login", credentials(false));
router.get("/me", requireUser, (req, res) => res.json(req.user));
router.post("/logout", async (req, res) => {
  const id = sessionId(req);
  if (id) await Session.deleteOne({ _id: id });
  res.clearCookie(cookie, options).sendStatus(204);
});
export default router;
