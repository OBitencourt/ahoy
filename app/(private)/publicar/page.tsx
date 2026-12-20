import { Suspense } from "react";
import EditArtifact from "@/src/features/catalog/editArtifact";
import { requireUser, groupOptions } from "@/src/server/pages";
async function Form() {
  const user = await requireUser();
  return (
    <EditArtifact
      available
      groups={await groupOptions(user.id)}
      object={{
        id: "",
        title: "",
        type: "doacao",
        description: "",
        category: "",
        state: "",
        city: "",
        area: "",
        distance: "",
        headline: "",
        includes: "",
        condition: "",
        photo: "",
        extraPhotos: [],
        ownerId: user.id,
      }}
    />
  );
}
export default function Publish() {
  return (
    <main className="page">
      <Suspense fallback={<p>A abrir o formulário…</p>}>
        <Form />
      </Suspense>
    </main>
  );
}
