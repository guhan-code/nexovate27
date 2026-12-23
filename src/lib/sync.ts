import type {
  ScoresResponse,
  SubmitResponse,
} from "@/lib/api-types";
import type { PlayerClassId } from "@/lib/content";
import type { RunPayload } from "@/lib/api-types";

/** Error thrown by the client helpers with the server's message + status. */
export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

async function errorFrom(res: Response): Promise<ApiRequestError> {
  let message = "Something went wrong. Try again.";
  let code: string | undefined;
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object") {
      const b = body as { error?: unknown; code?: unknown };
      if (typeof b.error === "string" && b.error) message = b.error;
      if (typeof b.code === "string") code = b.code;
    }
  } catch {
    // non-JSON error body
  }
  return new ApiRequestError(message, res.status, code);
}

/** Public top-10 scoreboard of registered players. */
export async function fetchScores(): Promise<ScoresResponse> {
  const res = await fetch("/api/scores", {
    cache: "no-store",
    credentials: "same-origin",
  });
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as ScoresResponse;
}

/** Submit another run for a player who already claimed an invite. */
export async function submitRun(
  playerId: string,
  run: RunPayload,
): Promise<SubmitResponse> {
  const res = await fetch("/api/scores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ playerId, run }),
  });
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as SubmitResponse;
}

/** Claim an invite: saves the player's details + latest run to the board. */
export async function claimInvite(input: {
  name: string;
  email: string;
  classId: PlayerClassId;
  run: RunPayload | null;
}): Promise<SubmitResponse> {
  const res = await fetch("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(input),
  });
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as SubmitResponse;
}
