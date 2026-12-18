import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de privacidade — Ahoy",
};

export default function PrivacyPage() {
  return (
    <main className="page max-w-4xl">
      <h1>Política de privacidade</h1>
      <section className="panel grid gap-4 text-sm leading-7 text-ink">
        <p>
          O Ahoy guarda os dados necessários à conta, ao perfil comunitário,
          aos anúncios, pedidos, mensagens, grupos e avaliações.
        </p>
        <p>
          Nome, nome de utilizador, fotografia, localização e biografia podem
          ser visíveis no perfil público. O email é usado pela conta de acesso
          e não é apresentado publicamente.
        </p>
        <p>
          Anúncios privados são visíveis apenas ao proprietário e aos membros
          do grupo selecionado. Mensagens e operações são acessíveis apenas aos
          participantes autorizados.
        </p>
      </section>
    </main>
  );
}
