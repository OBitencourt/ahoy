import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import ObjectCard from "@/src/features/catalog/objectCard";
import { favoriteArtifacts } from "@/src/server/catalog";
import { requireUser } from "@/src/server/pages";

export const metadata: Metadata = {
  title: "Os meus favoritos — Ahoy",
};

async function FavoritesContent() {
  const account = await requireUser();
  const objects = await favoriteArtifacts(account.id);

  if (!objects.length) {
    return (
      <div className="flex flex-col items-center gap-5 rounded-2xl bg-mint px-6 py-12 text-center">
        <Image src="/assets/heart.svg" width={40} height={40} alt="" />
        <div className="flex flex-col gap-2">
          <p className="text-[22px] font-bold leading-[30px] text-on-teal">
            Ainda não tens favoritos
          </p>
          <p className="text-sm leading-6 text-muted">
            Guarda artefactos para encontrá-los facilmente mais tarde.
          </p>
        </div>
        <Link className="primary" href="/explorar">
          Explorar artefactos
        </Link>
      </div>
    );
  }

  return (
    <section className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-6" aria-label="Artefactos favoritos">
      {objects.map((object) => (
        <ObjectCard key={object.id} object={object} />
      ))}
    </section>
  );
}

export default function FavoritesPage() {
  return (
    <main className="page">
      <div>
        <h1>Os meus favoritos</h1>
        <p className="subtitle">Artefactos que guardaste para mais tarde.</p>
      </div>
      <Suspense fallback={<p role="status">A carregar favoritos…</p>}>
        <FavoritesContent />
      </Suspense>
    </main>
  );
}
