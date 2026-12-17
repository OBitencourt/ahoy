import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Termos de utilização — Ahoy",
};

export default function TermsPage() {
  return (
    <main className="page max-w-4xl">
      <h1>Termos de utilização</h1>
      <section className="panel grid gap-4 text-sm leading-7 text-ink">
        <p>
          O Ahoy é uma plataforma comunitária de doação, empréstimo gratuito e
          aluguer de artefactos. Os utilizadores são responsáveis pelas
          informações que publicam e pelas combinações feitas com outros
          membros.
        </p>
        <p>
          A plataforma não processa pagamentos, reservas pagas ou entregas por
          transportadora. Quaisquer condições de levantamento, devolução,
          danos ou conservação devem ser combinadas diretamente entre as partes.
        </p>
        <p>
          Conteúdo ilegal, enganador ou que exponha dados pessoais sem
          autorização não deve ser publicado. O proprietário pode gerir os seus
          anúncios e as respetivas operações dentro das regras da plataforma.
        </p>
      </section>
    </main>
  );
}
