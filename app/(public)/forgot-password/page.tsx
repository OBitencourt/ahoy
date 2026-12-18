import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Recuperar palavra-passe — Ahoy",
};

export default function ForgotPasswordPage() {
  return (
    <main className="page min-h-[70dvh] items-center justify-center">
      <section className="panel grid w-full max-w-lg gap-5" aria-labelledby="recuperar-titulo">
        <h1 id="recuperar-titulo">Recuperar palavra-passe</h1>
        <p className="text-sm leading-6 text-muted">
          A recuperação por email ainda não está configurada neste ambiente.
          Utiliza a opção de alteração de palavra-passe nas definições quando
          conseguires iniciar sessão.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link className="primary" href="/login">
            Voltar ao início de sessão
          </Link>
          <Link className="secondary" href="/explorar">
            Explorar artefactos
          </Link>
        </div>
      </section>
    </main>
  );
}
