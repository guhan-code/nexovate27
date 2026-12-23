import { NextResponse } from "next/server";
import { ADMIN_COOKIE, isSecureRequest } from "@/lib/server/adminAuth";

/** POST /api/admin/logout — clears the admin session cookie. */
export async function POST(request: Request) {
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set({
    name: ADMIN_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: 0,
  });
  return res;
}
