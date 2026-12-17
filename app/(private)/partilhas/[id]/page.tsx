import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/src/server/pages";
import { sharingRows } from "@/src/server/community";
import { Detail } from "@/src/features/sharing/operations";

type Props = { params: Promise<{ id: string }> };
async function Content({ params }: Props) {
  const user = await requireUser();
  const { id } = await params;
  const [row] = await sharingRows(user.id, id);
  if (!row) notFound();
  return <Detail key={id} o={row} user={user.id} />;
}
export default function Page(props: Props) {
  return (
    <main className="page">
      <Suspense fallback={<p role="status">A carregar partilha…</p>}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}
