"use client";
import Link from "next/link";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page">
      <h1>Não foi possível carregar esta página</h1>
      <div className="flex flex-wrap gap-2">
        <button className="primary" type="button" onClick={reset}>
          Tentar novamente
        </button>
        <Link className="secondary" href="/explorar">
          Voltar a explorar
        </Link>
      </div>
    </main>
  );
}
