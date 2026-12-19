import { Suspense } from "react";
import GroupsView from "@/src/features/groups/groupsView";
import { requireUser } from "@/src/server/pages";
import { groupData } from "@/src/server/community";
async function Content() {
  const user = await requireUser();
  return <GroupsView {...await groupData(user.id)} />;
}
export default function Page() {
  return (
    <main className="page">
      <div>
        <h1>Os meus grupos</h1>
        <p className="subtitle">
          Partilha artefactos e conversa em privado com os membros do grupo.
        </p>
      </div>
      <Suspense fallback={<p>A carregar os grupos…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
