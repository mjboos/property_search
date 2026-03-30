import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export async function POST(req: NextRequest) {
  const session = req.cookies.get("session")?.value;
  if (session !== process.env.APP_PASSWORD) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, vote, comment } = await req.json();
  if (!id || !["yes", "no", "maybe"].includes(vote)) {
    return NextResponse.json({ error: "Invalid vote" }, { status: 400 });
  }

  const ok = await store.updateVote(id, vote, comment || "");
  if (!ok) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
