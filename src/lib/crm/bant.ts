/** BANT rules for the 45-minute call. Mirrors crm_bant_verdict in SQL, which is what actually locks a proposal. */
export const MIN_CLIENT_VALUE = 3000;

/** The order the letters are asked on the call. Ties for the weakest letter go to the first one here. */
export const LETTERS = ["need", "authority", "timeline", "budget"] as const;
export type Letter = (typeof LETTERS)[number];
export type Score = 0 | 1 | 2 | null;
export type Bant = Record<Letter, Score>;
export type Verdict = "incomplete" | "no_proposal" | "fix_weak" | "send_proposal";

export interface BantResult { total: number; verdict: Verdict; weakest: Letter | null }

export function judge(b: Bant, clientValue: number | null): BantResult {
  const scored = LETTERS.filter((l) => b[l] !== null);
  const total = scored.reduce((n, l) => n + (b[l] ?? 0), 0);
  const weakest = scored.length ? scored.reduce((w, l) => ((b[l] ?? 0) < (b[w] ?? 0) ? l : w)) : null;
  const verdict: Verdict =
    b.need === 0 || b.authority === 0 || (clientValue !== null && clientValue < MIN_CLIENT_VALUE) ? "no_proposal"
    : scored.length < LETTERS.length ? "incomplete"
    : total <= 4 ? "no_proposal"
    : total <= 6 ? "fix_weak"
    : "send_proposal";
  return { total, verdict, weakest };
}
