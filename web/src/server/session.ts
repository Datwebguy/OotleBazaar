/** Signed session cookie: `userId.expiry.mac`. The id alone is never trusted. */
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "bazaar_session";
const DEV_SECRET = "dev-only-session-secret-never-use-in-production";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  // Without an explicit secret, derive one from the database credential, which only the server holds.
  if (process.env.DATABASE_URL) return createHmac("sha256", process.env.DATABASE_URL).update("ootle-bazaar/session/v1").digest("hex");
  if (process.env.NODE_ENV !== "production") return DEV_SECRET;
  throw new Error("Set SESSION_SECRET (32+ characters) or DATABASE_URL");
}
const mac = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export function signSession(userId: string, ttlMs: number, now = Date.now()): string {
  const body = `${userId}.${now + ttlMs}`;
  return `${body}.${mac(body)}`;
}

export function readSession(value: string | undefined | null, now = Date.now()): string | null {
  if (!value) return null;
  const i = value.lastIndexOf(".");
  if (i < 1) return null;
  const body = value.slice(0, i), given = Buffer.from(value.slice(i + 1)), want = Buffer.from(mac(body));
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  const j = body.lastIndexOf(".");
  const exp = Number(body.slice(j + 1));
  if (!Number.isFinite(exp) || exp < now) return null;
  return body.slice(0, j) || null;
}
