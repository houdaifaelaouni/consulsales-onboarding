import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { toLead } from "@/lib/biz/ingest";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

function authorised(request: Request): boolean {
  const want = Buffer.from(process.env.LEADS_INGEST_SECRET ?? "");
  const got = Buffer.from(request.headers.get("x-leads-secret") ?? "");
  return want.length > 0 && got.length === want.length && timingSafeEqual(got, want);
}

/** The website sends each form here. Safe to repeat: the same form is stored once. */
export async function POST(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const raw = await request.text();
  if (raw.length > 50_000) return NextResponse.json({ error: "too large" }, { status: 413 });
  let lead = null;
  try { lead = toLead(JSON.parse(raw)); } catch { /* not JSON */ }
  if (!lead) return NextResponse.json({ error: "a valid email is required" }, { status: 400 });
  const { error } = await createAdminClient().rpc("lead_ingest", { p: [lead] });
  if (error) {
    console.error("lead not saved", error.code); // the code only: messages can hold personal data
    return NextResponse.json({ error: "not saved" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
