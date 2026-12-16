import "dotenv/config";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Session, User } from "../models/User.js";

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret.trim()) < 32) {
  throw new Error("Set JWT_SECRET in server/.env to a random secret of at least 32 bytes");
}

const derive = promisify(scrypt);
const rounds = 12;
const dummyHash = await bcrypt.hash(randomUUID(), rounds);
export const hashPassword = password => bcrypt.hash(password, rounds);

export async function verifyPassword(user, password) {
  if (!user || !user.salt) {
    if (bcrypt.truncates(password)) return false;
    const valid = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
    return !!user && valid;
  }

  // Existing scrypt users upgrade on login. Never truncate a legacy password.
  const derived = await derive(password, user.salt, 64, {
    N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024,
  });
  if (!timingSafeEqual(derived, Buffer.from(user.passwordHash, "hex"))) return false;
  if (!bcrypt.truncates(password)) {
    await User.updateOne({ _id: user._id, passwordHash: user.passwordHash }, {
      $set: { passwordHash: await hashPassword(password) }, $unset: { salt: 1 },
    });
  }
  return true;
}

const cookie = "studypilot_sid";
const options = {
  httpOnly: true, sameSite: "lax", path: "/api",
  secure: process.env.NODE_ENV === "production",
};
const issuer = "studypilot-api";
const audience = "studypilot-web";
const lifetime = 7 * 24 * 60 * 60;
const digest = token => createHash("sha256").update(token).digest("hex");

export async function readSession(req) {
  const token = req.cookies[cookie];
  if (typeof token !== "string") return null;
  let claims;
  try {
    claims = jwt.verify(token, secret, { algorithms: ["HS256"], issuer, audience });
  } catch {
    return null;
  }
  if (!claims.exp || !claims.jti || !/^[a-f0-9]{24}$/.test(claims.sub)) return null;
  // Require a live session as well as a valid signature so logout takes effect immediately.
  return Session.findOne({
    _id: digest(token), user: claims.sub, expiresAt: { $gt: new Date() },
  }).populate("user", "email");
}

export async function revokeSession(req) {
  const token = req.cookies[cookie];
  if (typeof token === "string") await Session.deleteOne({ _id: digest(token) });
}

export async function startSession(req, res, user) {
  const token = jwt.sign({}, secret, {
    algorithm: "HS256", issuer, audience, subject: user.id,
    jwtid: randomUUID(), expiresIn: lifetime,
  });
  await revokeSession(req);
  await Session.create({
    _id: digest(token), user: user._id, expiresAt: new Date(Date.now() + lifetime * 1000),
  });
  res.cookie(cookie, token, { ...options, maxAge: lifetime * 1000 });
}

export function clearSessionCookie(res) {
  res.clearCookie(cookie, options);
}
