import { connection } from "next/server";
import { jsonError, jsonOk, isSameOrigin, readBody } from "@/lib/server/http";
import {
  countPlayers,
  getBoardWithPlacement,
  listTopPlayers,
  toPublicScore,
  updatePlayerRun,
} from "@/lib/server/store";
import { parsePlayerId, parseRun } from "@/lib/server/validation";
import type { ScoresResponse, SubmitResponse } from "@/lib/api-types";

/** GET /api/scores — public top-10 of registered players. */
export async function GET() {
  await connection();
  try {
    const [rows, total] = await Promise.all([listTopPlayers(10), countPlayers()]);
    const body: ScoresResponse = { scores: rows.map(toPublicScore), total };
    return jsonOk(body);
  } catch (err) {
    console.error("[api/scores GET]", err);
    return jsonError("The scoreboard is taking a breather. Try again in a moment.", 500);
  }
}

/** POST /api/scores — a registered player finished another run. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Forbidden.", 403);
  const body = await readBody(request);
  if (!body) return jsonError("Invalid request.", 400);

  const playerId = parsePlayerId(body.playerId);
  if (!playerId) return jsonError("Invalid player id.", 400);
  const run = parseRun(body.run);
  if (!run) return jsonError("Invalid run data.", 400);

  try {
    const updated = await updatePlayerRun(playerId, run);
    if (!updated) {
      return jsonError(
        "We couldn't find that player id. Claim your invite to join the board.",
        404,
        "NOT_FOUND",
      );
    }
    const { board, placement } = await getBoardWithPlacement(playerId);
    const response: SubmitResponse = {
      player: toPublicScore(updated),
      placement,
      board,
    };
    return jsonOk(response);
  } catch (err) {
    console.error("[api/scores POST]", err);
    return jsonError("Couldn't save your run. Try again in a moment.", 500);
  }
}
