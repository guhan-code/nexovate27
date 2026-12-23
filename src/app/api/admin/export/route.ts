import { NextResponse, connection } from "next/server";
import { isAdminRequest } from "@/lib/server/adminAuth";
import { jsonError } from "@/lib/server/http";
import { getAdminData } from "@/lib/server/store";
import { playerClasses, type PlayerClassId } from "@/lib/content";

function classLabel(id: PlayerClassId): string {
  return playerClasses.find((c) => c.id === id)?.label ?? id.toUpperCase();
}

function csvCell(value: string | number): string {
  let text = String(value);
  // Guard against spreadsheet formula injection in user-supplied fields.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function iso(ms: number): string {
  try {
    return new Date(ms).toISOString();
  } catch {
    return "";
  }
}

/** GET /api/admin/export — CSV of everyone who gave their details. */
export async function GET(request: Request) {
  await connection();
  if (!isAdminRequest(request)) return jsonError("Unauthorized.", 401);

  try {
    const { players } = await getAdminData();
    const header = [
      "Player ID",
      "Name",
      "Email",
      "Class",
      "Best Score",
      "Rank",
      "Caught",
      "Best Streak",
      "Bugs Hit",
      "Runs Played",
      "Registered At",
      "Last Played",
    ];
    const lines = [header.join(",")];
    for (const p of players) {
      lines.push(
        [
          p.id,
          p.name,
          p.email,
          classLabel(p.classId),
          p.score,
          p.rank,
          p.caught,
          p.maxCombo,
          p.bugs,
          p.runs,
          iso(p.createdAt),
          iso(p.lastRunAt),
        ]
          .map(csvCell)
          .join(","),
      );
    }
    const csv = `\uFEFF${lines.join("\r\n")}\r\n`;
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="nexovate27-registrations-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[api/admin/export GET]", err);
    return jsonError("Couldn't build the CSV export. Try again.", 500);
  }
}
