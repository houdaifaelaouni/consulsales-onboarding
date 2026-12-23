import type { Bant } from "./bant";

export const STAGES = ["new", "contacted", "call_booked", "call_held", "proposal", "won", "nurture", "lost"] as const;
export type Stage = (typeof STAGES)[number];
/** Columns on the board. Nurture and lost leads live in the list. */
export const BOARD_STAGES: Stage[] = ["new", "contacted", "call_booked", "call_held", "proposal", "won"];

export const TIERS = ["tier_1_growth", "tier_2_core", "tier_3_enterprise"] as const;
export type Tier = (typeof TIERS)[number];

export type Source = "website" | "import" | "manual";
export type Priority = "hot" | "warm" | "nurture";

export interface Lead {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  website: string | null;
  linkedin: string | null;
  revenue: string | null;
  source: Source;
  form: string | null;
  stage: Stage;
  tier: Tier | null;
  clientValue: number | null;
  quizScore: number | null;
  bant: Bant;
  overrideReason: string | null;
  nextAction: string | null;
  nextActionOn: string | null;
  wonAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Activity { id: number; kind: "form" | "note" | "stage"; body: string; at: string; actor: string | null }
export function isStage(v: unknown): v is Stage { return (STAGES as readonly unknown[]).includes(v); }
export function isTier(v: unknown): v is Tier { return (TIERS as readonly unknown[]).includes(v); }
