import { Suspense } from "react";
import { requireUser } from "@/src/server/pages";
import { sharingRows } from "@/src/server/community";
import Operations from "@/src/features/sharing/operations";
async function Content() {
  const u = await requireUser();
  return <Operations rows={await sharingRows(u.id)} user={u.id} />;
}
export default function Page() {
  return (
    <main className="page">
      <div>
        <h1>As minhas partilhas</h1>
        <p className="subtitle">Pedidos, entregas, devoluções e avaliações.</p>
      </div>
      <Suspense fallback={<p>A carregar pedidos…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
