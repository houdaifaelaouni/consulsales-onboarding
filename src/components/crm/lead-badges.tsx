import { Badge } from "@/components/base/badges/badges";
import { judge } from "@/lib/crm/bant";
import { priorityOf } from "@/lib/crm/logic";
import type { Lead } from "@/lib/crm/types";
import { t, tDynamic } from "@/lib/i18n";

const PRIORITY_COLOR = { hot: "error", warm: "warning", nurture: "gray" } as const;
const VERDICT_COLOR = { send_proposal: "success", fix_weak: "warning", no_proposal: "error", incomplete: "gray" } as const;

/** Quiz score, tier and call result at a glance. */
export function LeadBadges({ lead }: { lead: Lead }) {
  const p = priorityOf(lead.quizScore);
  const b = judge(lead.bant, lead.clientValue);
  const asked = Object.values(lead.bant).some((v) => v !== null);
  return (
    <div className="flex flex-wrap gap-2">
      {p && <Badge size="sm" color={PRIORITY_COLOR[p]}>{t("crm.quiz", "en", { priority: t(`crm.priority.${p}`), score: lead.quizScore ?? 0 })}</Badge>}
      {asked && <Badge size="sm" color={VERDICT_COLOR[b.verdict]}>{t("crm.bantBadge", "en", { total: b.total, verdict: t(`crm.verdict.${b.verdict}`) })}</Badge>}
      {lead.tier && <Badge size="sm" color="brand">{t(`crm.tier.${lead.tier}`)}</Badge>}
      {lead.form && !p && <Badge size="sm" color="gray">{tDynamic(`crm.form.${lead.form}`, "en", lead.form)}</Badge>}
    </div>
  );
}
