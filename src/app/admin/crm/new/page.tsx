import { ImportForm } from "@/components/crm/import-form";
import { LeadEditor } from "@/components/crm/lead-editor";
import { BackLink } from "@/components/crm/back-link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { EMPTY_FORM } from "@/lib/crm/form";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function NewLead() {
  await requireAdmin();
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 lg:px-8">
      <header className="flex flex-col gap-2">
        <BackLink href="/admin/crm" />
        <h1 className="text-display-sm font-semibold text-primary">{t("crm.add")}</h1>
      </header>
      <ImportForm />
      <LeadEditor id={null} initial={EMPTY_FORM} />
    </main>
  );
}
