"use client";
import { useRef, useState } from "react";
import { priceLabel } from "@/src/utils/artifactDetails";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/client";
import { listingLabels } from "../catalog/objects";
import MediaImage from "@/src/components/mediaImage";
import type { sharingRows } from "@/src/server/community";
import {
  steps,
  agreedDay,
  lisbonDay,
  paymentLabels,
  paymentStatus,
  paymentAction,
  canReportNonpayment,
  labels,
  reserved,
  transitions,
  categories,
  timeline,
} from "./flow";

type Row = Awaited<ReturnType<typeof sharingRows>>[number];
const date = (v: string) =>
  new Date(v).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" });
const eventLabels = {
  ...labels,
  pendente: "Pedido criado",
  entrega: "Entrega registada",
  devolucao: "Devolução registada",
  curso: "Início da partilha",
};
const nextStep = {
  pendente: "O proprietário deve aceitar ou recusar o pedido.",
  aceite: "O proprietário deve registar a entrega.",
  entrega: "O solicitante deve confirmar a receção.",
  curso: "O solicitante deve registar a devolução.",
  devolucao: "O proprietário deve confirmar a devolução.",
  concluido: "Cada participante pode avaliar a partilha uma vez.",
  cancelado: "Pedido encerrado por cancelamento.",
  recusado: "Pedido encerrado pelo proprietário.",
};
function Summary({ o, user }: { o: Row; user: string }) {
  const payment = paymentStatus(o);
  return (
    <div className="flex items-start gap-4 min-w-0 flex-1">
      {o.photo && (
        <MediaImage
          src={o.photo}
          alt=""
          width={100}
          height={100}
          className="size-16 sm:size-24 rounded-2xl object-cover shrink-0"
        />
      )}
      <div className="grid gap-1 text-sm wrap-anywhere">
        <div className="flex flex-wrap gap-2">
          <span className="badge">{labels[o.status]}</span>
          {payment && <span className="badge">{paymentLabels[payment]}</span>}
          {o.overdue && (
            <strong className="text-danger">Devolução em atraso</strong>
          )}
        </div>
        <h2>{o.terms.title}</h2>
        <p>
          {o.owner === user ? "De " + o.name : "Para " + o.ownerName} ·{" "}
          {listingLabels[o.terms.type]} ·{" "}
          {priceLabel(o.terms.amount, o.terms.unit)}
        </p>
        <p className="text-muted">
          {o.terms.condition}{" "}
          {o.start && o.terms.type !== "doacao"
            ? date(o.start) + " – " + date(o.end)
            : "Pedido a " + date(o.created)}
        </p>
      </div>
    </div>
  );
}
export default function Operations({
  rows,
  user,
}: {
  rows: Row[];
  user: string;
}) {
  const [received, setReceived] = useState(rows.some((o) => o.owner === user));
  const [status, setStatus] = useState(""),
    [type, setType] = useState("");
  const shown = rows.filter(
    (o) =>
      (o.owner === user) === received &&
      (!status || o.status === status) &&
      (!type || o.terms.type === type),
  );
  return (
    <div className="grid gap-6 min-w-0">
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {["Pendentes", "Em curso", "Concluídas"].map((title, i) => (
          <div
            key={title}
            className={
              "rounded-2xl p-2 sm:p-5 text-xs sm:text-base text-navy " +
              ["bg-sand", "bg-sky", "bg-mint"][i]
            }
          >
            <strong className="block text-3xl">
              {
                rows.filter((o) =>
                  i === 0
                    ? o.status === "pendente"
                    : i === 1
                      ? reserved.includes(o.status)
                      : o.status === "concluido",
                ).length
              }
            </strong>
            {title}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto flex gap-1 rounded-full bg-sky p-1">
          {[true, false].map((r) => (
            <button
              key={String(r)}
              aria-pressed={received === r}
              onClick={() => setReceived(r)}
              className="px-4 py-2 rounded-full text-sm font-bold text-navy aria-pressed:bg-navy aria-pressed:text-white"
            >
              {r ? "Recebidos" : "Enviados"} (
              {rows.filter((o) => (o.owner === user) === r).length})
            </button>
          ))}
        </div>
        <select
          aria-label="Estado"
          className="sm:w-auto! max-w-full"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Todos os estados</option>
          {Object.keys(nextStep).map((k) => (
            <option key={k} value={k}>
              {labels[k as Row["status"]]}
            </option>
          ))}
        </select>
        <select
          aria-label="Modalidade"
          className="sm:w-auto!"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Todas as modalidades</option>
          {Object.entries(listingLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      {!shown.length && (
        <p className="panel">
          {rows.length
            ? "Sem pedidos nesta seleção."
            : "Ainda não tens partilhas."}{" "}
          <Link className="underline" href="/explorar">
            Explorar artefactos
          </Link>
        </p>
      )}
      {shown.map((o) => (
        <article
          key={o.id}
          className="panel flex flex-col sm:flex-row sm:items-center gap-4"
        >
          <Summary o={o} user={user} />
          <Link className="secondary" href={"/partilhas/" + o.id}>
            Ver detalhes →
          </Link>
        </article>
      ))}
    </div>
  );
}

export function Detail({ o, user }: { o: Row; user: string }) {
  const owner = o.owner === user,
    other = owner ? o.borrower : o.owner;
  const actions = transitions(o, owner);
  const payment = paymentStatus(o);
  const pay = paymentAction(o, owner);
  const dialog = useRef<HTMLDialogElement>(null);
  const [warning, setWarning] = useState<{
    action: keyof typeof steps;
    agreed: string;
    today: string;
  }>();
  function startAction(action: keyof typeof steps) {
    const agreed = agreedDay(o, action);
    const today = lisbonDay(new Date().toISOString());
    if (!agreed || agreed === today) return void act(o, action);
    setWarning({ action, agreed, today });
    dialog.current?.showModal();
  }
  const person = (id: string) => (id === o.owner ? o.ownerName : o.name);
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function act(
    o: Row,
    action: string,
    extras: Record<string, unknown> = {},
  ) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api("operation", { id: o.listing, opId: o.id, action, ...extras });
      router.refresh();
      setSuccess("Alteração registada.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const [success, setSuccess] = useState("");
  async function chat() {
    setBusy(true);
    try {
      const id =
        o.thread ||
        (
          await api<{ id: string }>("thread", {
            person: other,
            listing: o.photo ? o.listing : undefined,
            opId: o.id,
          })
        ).id;
      router.push("/mensagens?conversa=" + id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link className="text-navy font-semibold" href="/partilhas">
        ← As minhas partilhas
      </Link>
      <h1>Detalhes da partilha</h1>
      <dialog
        ref={dialog}
        aria-labelledby="date-warning"
        onClose={() => setWarning(undefined)}
        className="m-auto rounded-2xl p-5 w-[min(92vw,460px)] max-h-[85dvh] backdrop:bg-navy/40 text-ink"
      >
        {warning && (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const comment = new FormData(e.currentTarget).get("comment");
              dialog.current?.close();
              void act(o, warning.action, {
                confirmedDay: warning.today,
                comment,
              });
            }}
          >
            <h2 id="date-warning">
              {steps[warning.action]}{" "}
              {warning.today < warning.agreed ? "antes" : "depois"} da data
              acordada
            </h2>
            <p>
              Data acordada: {date(warning.agreed)}
              <br />
              Hoje em Lisboa: {date(warning.today)}
            </p>
            <label>
              Motivo da diferença
              <input
                required
                name="comment"
                pattern={".*\\S.*"}
                maxLength={600}
                title="Indica o motivo da diferença."
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="secondary"
                onClick={() => dialog.current?.close()}
              >
                Voltar
              </button>
              <button className="primary" disabled={busy}>
                Confirmar e continuar
              </button>
            </div>
          </form>
        )}
      </dialog>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start wrap-anywhere">
        <section className="grid gap-4 min-w-0">
          <div className="panel grid gap-4">
            <Summary o={o} user={user} />
            <div className="border-t border-line pt-4 flex flex-wrap gap-5">
              {[o.owner, o.borrower].map((id) => (
                <Link className="grid" key={id} href={"/utilizadores/" + id}>
                  <span className="text-sm text-muted">
                    {id === o.owner ? "Proprietário" : "Solicitante"}
                  </span>
                  <strong className="underline">{person(id)}</strong>
                </Link>
              ))}
            </div>
            <button className="secondary" disabled={busy} onClick={chat}>
              Abrir conversa
            </button>
          </div>
          <div className="rounded-2xl bg-mint p-5 grid gap-3">
            <h2>
              {reserved.includes(o.status) || o.status === "pendente"
                ? "Próximo passo"
                : "Resultado"}
            </h2>
            <p>{nextStep[o.status]}</p>
            <div className="flex gap-2 flex-wrap">
              {Object.entries(steps).map(
                ([k, v]) =>
                  k !== "cancelar" &&
                  actions[k as keyof typeof steps] && (
                    <button
                      key={k}
                      disabled={busy}
                      className={k === "recusar" ? "secondary" : "primary"}
                      onClick={() => startAction(k as keyof typeof steps)}
                    >
                      {v}
                    </button>
                  ),
              )}
            </div>
            {actions.cancelar && (
              <details>
                <summary className="text-danger font-semibold">
                  Cancelar pedido
                </summary>
                <form
                  className="grid gap-3 mt-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const comment = new FormData(e.currentTarget).get(
                      "comment",
                    );
                    if (
                      window.confirm("Confirmas o cancelamento desta partilha?")
                    )
                      void act(o, "cancelar", { comment });
                  }}
                >
                  <label>
                    Motivo do cancelamento
                    <input name="comment" required maxLength={600} />
                  </label>
                  <button className="secondary" disabled={busy}>
                    Confirmar cancelamento
                  </button>
                </form>
              </details>
            )}
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
            {success && <p role="status">{success}</p>}
          </div>
          {payment && (
            <section className="panel grid gap-3">
              <h2>Pagamento</h2>
              <strong>{paymentLabels[payment]}</strong>
              <p>Preço acordado: {priceLabel(o.terms.amount, o.terms.unit)}</p>
              <p className="text-sm text-muted">
                O pagamento é feito diretamente entre os participantes. A Ahoy
                apenas regista as confirmações.
              </p>
              {pay && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => act(o, pay)}
                >
                  {owner
                    ? "Confirmar recebimento"
                    : "Declarar que efetuei o pagamento"}
                </button>
              )}
            </section>
          )}
          <div className="panel grid gap-3">
            <h2>Avaliações e incidentes</h2>
            {!o.reviews.length && !o.incidents.length && (
              <p className="text-muted">Sem registos.</p>
            )}
            {o.status === "concluido" &&
              !o.reviews.some((r) => r.author === user) && (
                <form
                  className="flex flex-wrap items-end gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void act(o, "avaliar", {
                      rating: Number(f.get("rating")),
                      ...(!owner && {
                        artifactRating: Number(f.get("artifact")),
                        comment: f.get("comment"),
                      }),
                    });
                  }}
                >
                  {(owner
                    ? [["rating", "Avaliar utilizador"]]
                    : [
                        ["rating", "Avaliar proprietário"],
                        ["artifact", "Avaliar artefacto"],
                      ]
                  ).map(([n, label]) => (
                    <label key={n}>
                      {label}
                      <select name={n} required defaultValue="">
                        <option disabled value="">
                          Selecionar
                        </option>
                        {[1, 2, 3, 4, 5].map((i) => (
                          <option key={i}>{i}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  {!owner && (
                    <label>
                      Comentário ao artefacto
                      <input name="comment" maxLength={600} />
                    </label>
                  )}
                  <button disabled={busy} className="secondary">
                    Enviar avaliação
                  </button>
                </form>
              )}
            {o.reviews.map((r) => (
              <p key={r.author} className="text-sm">
                {person(r.author)} · Participante · {r.rating}/5{" "}
                {r.artifactRating && " · Artefacto " + r.artifactRating + "/5"}{" "}
                {r.comment}
              </p>
            ))}
            {(reserved.includes(o.status) || o.status === "concluido") && (
              <details>
                <summary>Comunicar incidente</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    void act(o, "problema", {
                      category: new FormData(form).get("category"),
                      comment: new FormData(form).get("comment"),
                    });
                  }}
                  className="mt-2 grid gap-2"
                >
                  <select name="category" aria-label="Tipo de problema">
                    {categories
                      .filter((c) =>
                        c === "Falta de pagamento"
                          ? canReportNonpayment(o, owner)
                          : o.terms.type !== "doacao" ||
                            !["Não devolução", "Devolução"].includes(c),
                      )
                      .map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                  </select>
                  <input
                    aria-label="Descrição do problema"
                    name="comment"
                    required
                    maxLength={600}
                  />
                  <button disabled={busy} className="secondary">
                    Registar
                  </button>
                </form>
              </details>
            )}
            {o.incidents.map((i, n) => (
              <p key={n} className="text-danger text-sm">
                {person(i.author)} · {i.category || "Problema"} · {i.text}
              </p>
            ))}
          </div>
        </section>
        <aside className="panel grid gap-5">
          <h2>Histórico da partilha</h2>
          <ol className="ml-2 border-l border-line grid gap-5">
            {timeline(o).map((e, i) => (
              <li
                className="relative pl-5 before:absolute before:-left-1.5 before:top-1.5 before:size-3 before:rounded-full before:bg-teal"
                key={i}
              >
                <strong>{eventLabels[e.status]}</strong>
                <p>{person(e.actor)}</p>
                <time className="text-muted text-sm">
                  {new Date(e.at).toLocaleString("pt-PT", {
                    timeZone: "Europe/Lisbon",
                  })}
                </time>
                {e.reason && <p>{e.reason}</p>}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}
