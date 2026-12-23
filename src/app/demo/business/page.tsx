import { OverviewBoard } from "@/components/overview/overview-board";
import { PreviewNote } from "@/components/shell/preview-note";
import { SAMPLE_LEADS } from "@/lib/crm/sample";
import { summarize, todayList } from "@/lib/overview/logic";

const NOW = new Date("2026-12-02T09:00:00Z");
export default function DemoBusiness() {
  return <><PreviewNote /><OverviewBoard numbers={summarize(SAMPLE_LEADS, [], NOW)} todo={todayList(SAMPLE_LEADS, "2026-12-02")} seoScore={88} keysMissing={2} base="/demo" /></>;
}
