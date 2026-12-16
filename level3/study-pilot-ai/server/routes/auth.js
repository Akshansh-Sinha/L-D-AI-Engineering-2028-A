import { Router } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import {
  hashPassword, verifyPassword, readSession, startSession, revokeSession, clearSessionCookie,
} from "../services/auth.service.js";

export async function requireUser(req, res, next) {
  const session = await readSession(req);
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
    if (signup && bcrypt.truncates(password)) {
      return res.status(400).json({ error: "Password exceeds 72 UTF-8 bytes. Choose a shorter password." });
    }
    const key = req.ip + ":" + address;
    let entry = attempts.get(key);
    if (!entry || entry.until <= Date.now()) {
      entry = { count: 0, until: Date.now() + 60000 };
      attempts.set(key, entry);
    }
    if (++entry.count > 10) return res.status(429).json({ error: "Try again in a minute." });

    let user = signup ? null : await User.findOne({ email: address }).select("+salt +passwordHash");
    if (signup) {
      try {
        user = await User.create({ email: address, passwordHash: await hashPassword(password) });
      } catch (err) {
        if (err.code !== 11000) throw err;
        return res.status(409).json({ error: "Email already registered. Sign in instead." });
      }
    } else if (!await verifyPassword(user, password)) {
      return res.status(401).json({ error: "Incorrect email or password." });
    }

    await startSession(req, res, user);
    res.status(signup ? 201 : 200).json({ id: user.id, email: user.email });
  };
}

const router = Router();
router.post("/signup", credentials(true));
router.post("/login", credentials(false));
router.get("/me", requireUser, (req, res) => res.json(req.user));
router.post("/logout", async (req, res) => {
  await revokeSession(req);
  clearSessionCookie(res);
  res.sendStatus(204);
});
export default router;
