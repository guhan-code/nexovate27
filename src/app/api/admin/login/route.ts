import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  checkCredentials,
  createSessionToken,
  isSecureRequest,
} from "@/lib/server/adminAuth";
import { isSameOrigin, jsonError, readBody } from "@/lib/server/http";

/** POST /api/admin/login — sets the signed admin session cookie. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Forbidden.", 403);
  const body = await readBody(request);
  if (!body || !checkCredentials(body.username, body.password)) {
    // Small delay to slow down guessing.
    await new Promise((resolve) => setTimeout(resolve, 450));
    return jsonError("Wrong username or password.", 401);
  }

  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set({
    name: ADMIN_COOKIE,
    value: createSessionToken(),
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
  return res;
}
