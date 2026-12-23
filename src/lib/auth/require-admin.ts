import { redirect } from "next/navigation";
import { getViewer } from "./viewer";

/** For pages only the founder may open. Delivery leads can use the admin side, but only for their own clients. */
export async function requireAdmin() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.isAdmin) redirect("/admin/clients");
  return viewer;
}
