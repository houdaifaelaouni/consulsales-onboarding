import { blockedCount } from "@/lib/admin/logic";
import type { AdminClient } from "@/lib/admin/types";
import { fullName, isDue, isOpen, priorityOf } from "@/lib/crm/logic";
import type { Lead } from "@/lib/crm/types";

const DAY = 86_400_000;

export interface Overview {
  newThisWeek: number; openLeads: number; callsBooked: number; proposalsOut: number; wonThisMonth: number; activeClients: number; clientsBlocked: number;
}
export function summarize(leads: Lead[], clients: AdminClient[], now: Date): Overview {
  const month = now.toISOString().slice(0, 7);
  return {
    newThisWeek: leads.filter((l) => now.getTime() - Date.parse(l.createdAt) < 7 * DAY).length,
    openLeads: leads.filter(isOpen).length,
    callsBooked: leads.filter((l) => l.stage === "call_booked").length,
    proposalsOut: leads.filter((l) => l.stage === "proposal").length,
    wonThisMonth: leads.filter((l) => l.stage === "won" && l.wonAt?.startsWith(month)).length,
    activeClients: clients.filter((c) => c.stage !== "live").length,
    clientsBlocked: blockedCount(clients, now),
  };
}

export type TodoReason = "due" | "hot" | "warm" | "new";
export interface Todo { id: string; name: string; company: string | null; reason: TodoReason; action: string | null; score: number | null }

/** Who to work on now: next actions that are due, then new leads nobody has answered, hottest first. Nurture-score leads are left out. */
export function todayList(leads: Lead[], today: string, max = 8): Todo[] {
  const rank: TodoReason[] = ["due", "hot", "warm", "new"];
  return leads.flatMap((l): Array<Todo & { at: string }> => {
    const p = priorityOf(l.quizScore);
    const reason: TodoReason | null = isDue(l, today) ? "due"
      : l.stage !== "new" || l.nextActionOn || p === "nurture" || l.form === "newsletter" ? null : p === "hot" ? "hot" : p === "warm" ? "warm" : "new";
    return reason ? [{ id: l.id, name: fullName(l), company: l.company, reason, action: l.nextAction, score: l.quizScore, at: reason === "due" ? l.nextActionOn! : l.createdAt }] : [];
  }).sort((a, b) => rank.indexOf(a.reason) - rank.indexOf(b.reason) || a.at.localeCompare(b.at)).slice(0, max)
    .map(({ id, name, company, reason, action, score }) => ({ id, name, company, reason, action, score }));
}
