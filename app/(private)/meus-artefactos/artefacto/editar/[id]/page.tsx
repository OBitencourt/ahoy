import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import EditArtifact from "@/src/features/catalog/editArtifact";
import { requireUser } from "@/src/server/pages";
import { listings } from "@/src/server/store";
import { groupOptions } from "@/src/server/pages";
type PageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: "Editar artefacto — Ahoy",
};

async function EditArtifactContent({ params }: PageProps) {
  const { id } = await params;

  const account = await requireUser();

  const doc = await listings.findOne({
    _id: id,
    "item.ownerId": account.id,
    deleted: false,
  });
  if (!doc) notFound();
  return (
    <EditArtifact
      object={doc.item}
      available={(doc.item.status ?? "ativo") === "ativo"}
      groups={await groupOptions(account.id)}
    />
  );
}

export default function EditArtifactPage({ params }: PageProps) {
  return (
    <main className="flex flex-col gap-8 px-6 pb-12 pt-8 xl:px-[120px]">
      <nav
        aria-label="Percurso de navegação"
        className="text-xs font-normal leading-5 text-muted"
      >
        <Link href="/meus-artefactos" className="hover:underline">
          Os meus artefactos
        </Link>{" "}
        &gt; Editar artefacto
      </nav>

      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-2xl bg-sky" />}
      >
        <EditArtifactContent params={params} />
      </Suspense>
    </main>
  );
}
