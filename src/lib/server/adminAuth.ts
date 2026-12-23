import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "nex_admin";
export const ADMIN_SESSION_MAX_AGE = 12 * 60 * 60; // 12 hours

// Defaults are the requested 123 / 123 for local + first deploy. Override
// ADMIN_USER / ADMIN_PASSWORD / ADMIN_SESSION_SECRET before going public.
function adminUser(): string {
  return (process.env.ADMIN_USER ?? "123").trim();
}

function adminPassword(): string {
  return process.env.ADMIN_PASSWORD ?? "123";
}

function sessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    "nexovate27-admin-dev-session-secret-change-before-publish"
  );
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function checkCredentials(username: unknown, password: unknown): boolean {
  if (typeof username !== "string" || typeof password !== "string") {
    return false;
  }
  const userOk = timingSafeEqual(sha256(username.trim()), sha256(adminUser()));
  const passOk = timingSafeEqual(sha256(password), sha256(adminPassword()));
  return userOk && passOk;
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret())
    .update(payload)
    .digest("base64url");
}

export function createSessionToken(now = Date.now()): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: "admin",
      exp: Math.floor(now / 1000) + ADMIN_SESSION_MAX_AGE,
    }),
    "utf8",
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  try {
    const expected = sign(payload);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { role?: unknown; exp?: unknown };
    return (
      parsed.role === "admin" &&
      typeof parsed.exp === "number" &&
      parsed.exp * 1000 > Date.now()
    );
  } catch {
    return false;
  }
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() !== name) continue;
    const raw = part.slice(idx + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

export function isAdminRequest(request: Request): boolean {
  return verifySessionToken(readCookie(request, ADMIN_COOKIE));
}

export function isSecureRequest(request: Request): boolean {
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}
