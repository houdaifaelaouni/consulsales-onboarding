import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { BizShell } from "@/components/biz/shell";
import { getViewer } from "@/lib/auth/viewer";
import { getMember } from "@/lib/biz/guard";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

/** The team's dashboard. Checked on the server on every request: a client who opens /admin is sent back to /app. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await getMember();
  if (!me) redirect((await getViewer()) ? "/app" : "/login");
  return <BizShell me={me} base="/admin" startOpen={(await cookies()).get("biz_sidebar")?.value !== "0"}>{children}</BizShell>;
}
