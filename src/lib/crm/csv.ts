import { normalizeLead, type IngestLead } from "./ingest";

export const MAX_ROWS = 1000;

/** Small RFC 4180 reader: quotes, doubled quotes, line breaks inside quotes, comma or semicolon. */
export function parseCsv(input: string): string[][] {
  const src = input.replace(/^\uFEFF/, "");
  const head = src.slice(0, src.indexOf("\n") + 1 || undefined);
  const sep = head.split(";").length > head.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

/** Column titles of the website's Google Sheet (integrations/google-sheet/Code.gs) to the names /api/lead uses. */
const COLUMNS: Record<string, string> = {
  received: "receivedAt", type: "type", "first name": "firstName", "last name": "lastName", name: "firstName", email: "email", phone: "phone",
  website: "website", linkedin: "linkedin", "team size": "teamSize", revenue: "revenue", plan: "plan", "preferred date": "preferredDate",
  message: "message", language: "lang", region: "region", page: "page", status: "status", tool: "tool", score: "score", report: "report", guides: "guides",
};

export type SheetResult = { ok: true; leads: IngestLead[]; noEmail: number } | { ok: false; reason: "empty" | "no_email_column" | "too_many" };

/** Reads one tab of the lead sheet, downloaded as CSV. The tab is recognised by its columns. */
export function leadsFromCsv(csv: string): SheetResult {
  const [header, ...rows] = parseCsv(csv);
  if (!header || rows.length === 0) return { ok: false, reason: "empty" };
  const keys = header.map((h) => COLUMNS[h.trim().toLowerCase()]);
  if (!keys.includes("email")) return { ok: false, reason: "no_email_column" };
  if (rows.length > MAX_ROWS) return { ok: false, reason: "too_many" };
  const type = keys.includes("guides") ? "guide" : keys.includes("tool") ? "tool" : keys.includes("firstName") ? "demo" : "newsletter";
  const leads: IngestLead[] = [];
  for (const r of rows) {
    const raw: Record<string, string> = { type };
    // The sheet stores "+34..." as "'+34..." so it is not read as a formula.
    keys.forEach((k, i) => { const v = (r[i] ?? "").trim().replace(/^'(?=[=+\-@])/, ""); if (k && v) raw[k] = v; });
    const lead = normalizeLead(raw, "import");
    if (lead) leads.push(lead);
  }
  return { ok: true, leads, noEmail: rows.length - leads.length };
}
