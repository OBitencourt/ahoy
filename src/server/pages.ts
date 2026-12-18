import { redirect } from "next/navigation";
import { groups, session } from "./store";
export async function requireUser() {
  const current = await session();
  if (!current) redirect("/login");
  return current.user;
}
export async function groupOptions(id: string) {
  return (await groups.find({ members: id }).sort({ name: 1 }).toArray()).map(
    (g) => ({ id: g._id, name: g.name }),
  );
}
