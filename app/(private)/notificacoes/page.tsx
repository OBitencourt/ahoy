import { Suspense } from "react";
import { requireUser } from "@/src/server/pages";
import Notifications from "@/src/features/sharing/notifications";
async function Content() {
  await requireUser();
  return <Notifications />;
}
export default function Page() {
  return (
    <main className="page">
      <h1>Notificações</h1>
      <Suspense fallback={<p>A carregar…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
