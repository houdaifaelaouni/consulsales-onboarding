import Link from "next/link";
import { t } from "@/lib/i18n";

export function BackLink({ href }: { href: string }) {
  return <Link href={href} className="w-fit rounded text-sm font-medium text-tertiary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">← {t("crm.back")}</Link>;
}
