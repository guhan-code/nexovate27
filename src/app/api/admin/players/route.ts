import { connection } from "next/server";
import { isAdminRequest } from "@/lib/server/adminAuth";
import { jsonError, jsonOk } from "@/lib/server/http";
import { getAdminData, storageMode } from "@/lib/server/store";
import type { AdminPlayersResponse } from "@/lib/api-types";

/** GET /api/admin/players — everyone who gave their details (admin only). */
export async function GET(request: Request) {
  await connection();
  if (!isAdminRequest(request)) return jsonError("Unauthorized.", 401);
  try {
    const { players, stats } = await getAdminData();
    const body: AdminPlayersResponse = { players, stats, storage: storageMode() };
    return jsonOk(body);
  } catch (err) {
    console.error("[api/admin/players GET]", err);
    return jsonError("Couldn't load the registrations. Try again.", 500);
  }
}
