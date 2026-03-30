import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export async function GET(req: NextRequest) {
  const session = req.cookies.get("session")?.value;
  if (session !== process.env.APP_PASSWORD) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const properties = await store.getAll();
  // Sort: pending first, then by date descending
  properties.sort((a, b) => {
    if (a.partner_vote === "pending" && b.partner_vote !== "pending") return -1;
    if (a.partner_vote !== "pending" && b.partner_vote === "pending") return 1;
    return b.date_added.localeCompare(a.date_added);
  });
  return NextResponse.json(properties);
}
