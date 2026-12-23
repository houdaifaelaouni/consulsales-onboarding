import type { Metadata } from "next";
import { cookies } from "next/headers";
import { BizShell } from "@/components/biz/shell";
import { SAMPLE_ME } from "@/lib/biz/sample";

export const metadata: Metadata = { title: "Dashboard demo", robots: { index: false, follow: false } };

/** Public preview on made-up data. It never reads the database or the real environment. */
export default async function BizDemoLayout({ children }: { children: React.ReactNode }) {
  return <BizShell me={SAMPLE_ME} base="/demo/business" demo startOpen={(await cookies()).get("biz_sidebar")?.value !== "0"}>{children}</BizShell>;
}
