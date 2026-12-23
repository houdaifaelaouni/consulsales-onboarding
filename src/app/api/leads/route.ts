import { NextResponse } from "next/server";
import { normalizeLead } from "@/lib/crm/ingest";
import { secretMatches } from "@/lib/outreach/secret";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/** The website posts every form here (its api/lead.js), with the shared secret in `x-leads-secret`. Repeats are ignored by the database. */
export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-leads-secret"), process.env.LEADS_INGEST_SECRET)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const raw = await request.text();
  if (raw.length > 50_000) return NextResponse.json({ error: "too large" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "not json" }, { status: 400 }); }
  const lead = normalizeLead(body, "website");
  if (!lead) return NextResponse.json({ error: "a valid email is required" }, { status: 400 });
  try {
    const { error } = await createAdminClient().rpc("crm_ingest", { p_leads: [lead] });
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "could not save" }, { status: 500 });
  }
}
