import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <h1>Página indisponível</h1>
      <p>Confirma o endereço ou volta ao catálogo.</p>
      <Link className="secondary justify-self-start" href="/explorar">
        Voltar a explorar
      </Link>
    </main>
  );
}
