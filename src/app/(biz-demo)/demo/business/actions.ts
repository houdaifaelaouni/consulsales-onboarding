"use server";

import { redirect } from "next/navigation";

/** Every form in the demo ends here: nothing is read or saved. */
export async function demoOnly(): Promise<void> {
  redirect("/demo/business?error=demo");
}
