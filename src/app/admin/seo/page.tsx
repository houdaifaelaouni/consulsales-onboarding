import { SeoBoard } from "@/components/seo/seo-board";
import { Notice } from "@/components/shell/notice";
import { requireAdmin } from "@/lib/auth/require-admin";
import { t } from "@/lib/i18n";
import { loadLatestRun } from "@/lib/seo/load";

export const dynamic = "force-dynamic";
/** The check reads up to 60 pages of the site. */
export const maxDuration = 60;

export default async function SeoPage() {
  await requireAdmin();
  let run;
  try { run = await loadLatestRun(); } catch {
    return <Notice icon="error" title={t("dash.error.title")} body={t("dash.error.body")} retryHref="/admin/seo" retryLabel={t("dash.error.retry")} />;
  }
  return <SeoBoard run={run} canRun />;
}
