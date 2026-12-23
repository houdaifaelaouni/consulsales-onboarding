import { CrmBoard } from "@/components/crm/crm-board";
import { PreviewNote } from "@/components/shell/preview-note";
import { SAMPLE_LEADS } from "@/lib/crm/sample";

export default function DemoCrm() {
  return <><PreviewNote /><CrmBoard leads={SAMPLE_LEADS} today="2026-12-02" /></>;
}
