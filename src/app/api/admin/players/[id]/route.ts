import { isAdminRequest } from "@/lib/server/adminAuth";
import { isSameOrigin, jsonError, jsonOk } from "@/lib/server/http";
import { deletePlayer } from "@/lib/server/store";
import { parsePlayerId } from "@/lib/server/validation";

/** DELETE /api/admin/players/[id] — remove one registration and its score. */
export async function DELETE(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) return jsonError("Forbidden.", 403);
  if (!isAdminRequest(request)) return jsonError("Unauthorized.", 401);

  const { id } = await ctx.params;
  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    // keep raw id
  }
  const playerId = parsePlayerId(decoded);
  if (!playerId) return jsonError("Invalid player id.", 400);

  try {
    const removed = await deletePlayer(playerId);
    if (!removed) return jsonError("That player is no longer on the board.", 404);
    return jsonOk({ ok: true, id: playerId });
  } catch (err) {
    console.error("[api/admin/players DELETE]", err);
    return jsonError("Couldn't delete that entry. Try again.", 500);
  }
}
