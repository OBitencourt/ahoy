import { reserved, labels } from "@/src/features/sharing/flow";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import MyObjects from "@/src/features/catalog/myObjects";
import { requireUser } from "@/src/server/pages";
import { listings } from "@/src/server/store";

export const metadata: Metadata = {
  title: "Os meus artefactos — Ahoy",
};

async function MyObjectsContent() {
  const account = await requireUser();

  const docs = await listings
    .find({ "item.ownerId": account.id, deleted: false })
    .sort({ created: -1 })
    .toArray();
  return (
    <MyObjects
      listings={docs.map((d) => {
        const op = d.operations.find((o) => reserved.includes(o.status));
        return {
          active: op ? { id: op.id, label: labels[op.status] } : undefined,
          handedTo: d.operations.find(
            (o) => o.status === "concluido" && o.terms.type === "doacao",
          )?.name,
          object: d.item,
          status: d.item.status || "ativo",
          pendingRequests: d.operations.filter((o) => o.status === "pendente")
            .length,
        };
      })}
    />
  );
}

export default function MyArtifactsPage() {
  return (
    <main className="flex flex-col gap-7 px-6 pb-12 pt-10 xl:px-[120px]">
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex min-w-0 flex-1 basis-72 flex-col gap-2">
          <h1 className="text-[36px] font-bold leading-11 text-on-teal">
            Os meus artefactos
          </h1>
          <p className="text-base font-normal leading-6 text-muted">
            Gere os objetos que partilhas com a comunidade.
          </p>
        </div>

        <Link
          href="/publicar"
          className="flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-teal px-5 text-sm font-bold text-on-teal transition-opacity hover:opacity-90"
        >
          <Image src="/assets/plus.svg" width={20} height={20} alt="" />
          Publicar objeto
        </Link>
      </div>

      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-2xl bg-sky" />}
      >
        <MyObjectsContent />
      </Suspense>
    </main>
  );
}
