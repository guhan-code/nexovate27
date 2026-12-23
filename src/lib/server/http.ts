import { NextResponse } from "next/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

export function jsonError(error: string, status: number, code?: string) {
  return NextResponse.json(
    code ? { error, code } : { error },
    { status, headers: NO_STORE },
  );
}

export async function readBody(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await request.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Blocks cross-site browser requests to our write endpoints. Non-browser
 * callers (curl, server-to-server) don't send an Origin header and pass;
 * the admin routes still require the signed session cookie.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
