import { jsonError, jsonOk, isSameOrigin, readBody } from "@/lib/server/http";
import {
  getBoardWithPlacement,
  registerPlayer,
  toPublicScore,
} from "@/lib/server/store";
import {
  parseClassId,
  parseEmail,
  parseName,
  parseRun,
} from "@/lib/server/validation";
import type { RunPayload, SubmitResponse } from "@/lib/api-types";

/** POST /api/register — claim an invite with name, email, class + last run. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Forbidden.", 403);
  const body = await readBody(request);
  if (!body) return jsonError("Invalid request.", 400);

  const name = parseName(body.name);
  if (!name) {
    return jsonError("Give us a name between 2 and 24 characters.", 400);
  }
  const email = parseEmail(body.email);
  if (!email) {
    return jsonError("That email doesn't look right. Double-check it?", 400);
  }
  const classId = parseClassId(body.classId);
  if (!classId) return jsonError("Pick a player class.", 400);

  let run: RunPayload | null = null;
  if (body.run !== null && body.run !== undefined) {
    run = parseRun(body.run);
    if (!run) return jsonError("Invalid run data.", 400);
  }

  try {
    const player = await registerPlayer({ name, email, classId, run });
    const { board, placement } = await getBoardWithPlacement(player.playerId);
    const response: SubmitResponse = {
      player: toPublicScore(player),
      placement,
      board,
    };
    return jsonOk(response, 201);
  } catch (err) {
    console.error("[api/register POST]", err);
    return jsonError(
      "Couldn't save your invite. Check your connection and try again.",
      500,
    );
  }
}
