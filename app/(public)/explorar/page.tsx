import type { Metadata } from "next";
import { Suspense } from "react";
import { session } from "@/src/server/store";
import { readCatalogFilters, searchCatalog } from "@/src/server/catalog";
import CatalogView from "@/src/features/catalog/catalogView";

export const metadata: Metadata = {
  title: "Explorar — Ahoy",
  description:
    "Encontra artefactos para receber, pedir emprestados ou alugar na tua comunidade.",
};

async function Content({
  searchParams,
}: Pick<PageProps<"/explorar">, "searchParams">) {
  const [params, viewer] = await Promise.all([searchParams, session()]);
  const filters = readCatalogFilters(params);
  const results = await searchCatalog(viewer?.user.id, filters);
  return <CatalogView filters={filters} {...results} />;
}

export default function Explore({ searchParams }: PageProps<"/explorar">) {
  return (
    <main className="page">
      <div>
        <h1>Descobre o teu próximo tesouro.</h1>
        <p className="subtitle">
          Objetos com mais para dar. Pessoas por perto para partilhar.
        </p>
      </div>
      <Suspense fallback={<p role="status">A carregar os artefactos…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
