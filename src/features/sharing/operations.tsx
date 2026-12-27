"use client";
import { useRef, useState } from "react";
import { amountLabel, priceLabel } from "@/src/utils/artifactDetails";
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
  rentalDuration,
  paymentStatus,
  paymentAction,
  canContest,
  openDispute,
  disputes,
  type Dispute,
  earlyReturn,
  labels,
  reserved,
  transitions,
  categories,
  timeline,
} from "./flow";

type Row = Awaited<ReturnType<typeof sharingRows>>[number];
const date = (v: string) =>
  new Date(v).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" });
function rentalTotal(terms: Row["terms"]) {
  return terms.rental
    ? "Total: " + amountLabel(terms.rental.totalCents / 100)
    : "Valor total não registado";
}
function rate(terms: Row["terms"]) {
  if (terms.type !== "aluguer") return "Grátis";
  if (terms.amount == null) return "Preço não registado";
  return terms.unit
    ? priceLabel(terms.amount, terms.unit)
    : amountLabel(terms.amount);
}
const eventLabels = {
  ...labels,
  pendente: "Pedido criado",
  entrega: "Entrega registada",
  devolucao: "Devolução registada",
  curso: "Início da partilha",
};
const statuses = [
  "pendente",
  "aceite",
  "entrega",
  "curso",
  "devolucao",
  "concluido",
  "cancelado",
  "recusado",
] as const;
function Icon({ name }: { name: string }) {
  return (
    <MediaImage
      src={"/assets/" + name + ".svg"}
      width={20}
      height={20}
      className="shrink-0"
      alt=""
    />
  );
}
function Progress({ o }: { o: Row }) {
  if (o.status === "recusado" || o.status === "cancelado") return null;
  const gift = o.terms.type === "doacao";
  const stages = gift
    ? ["Pedido", "Entrega", "Conclusão"]
    : ["Pedido", "Entrega", "Em curso", "Devolução", "Conclusão"];
  const current = {
    pendente: 0,
    aceite: 1,
    entrega: 1,
    curso: 2,
    devolucao: 3,
    concluido: stages.length - 1,
  }[o.status];
  return (
    <ol aria-label="Progresso da partilha" className="flex gap-1.5 sm:gap-3">
      {stages.map((title, i) => (
        <li
          key={title}
          aria-current={i === current ? "step" : undefined}
          className={
            "flex-1 text-center text-[10px] sm:text-sm " +
            (i === current ? "font-bold text-navy" : "text-muted")
          }
        >
          <span
            className={
              "block h-1.5 mb-2 rounded-full " +
              (i < current || o.status === "concluido"
                ? "bg-teal"
                : i === current
                  ? "bg-navy"
                  : "bg-line")
            }
          />
          {title}
        </li>
      ))}
    </ol>
  );
}
function Period({ o }: { o: Row }) {
  if (o.terms.type === "doacao" || !o.start || !o.end) return null;
  const days = (Date.parse(o.end) - Date.parse(o.today)) / 86400000;
  return (
    <div className="rounded-xl bg-sky px-4 py-3 grid gap-1 text-sm">
      <span className="flex items-center gap-2 font-semibold text-navy">
        <Icon name="calendar-days" />
        Período acordado
      </span>
      <span>
        {date(o.start)} – {date(o.end)}
      </span>
      {reserved.includes(o.status) &&
        (o.overdue ? (
          <strong className="text-danger">Prazo ultrapassado</strong>
        ) : (
          o.status !== "devolucao" &&
          days >= 0 && (
            <strong>
              {days === 0
                ? "Termina hoje"
                : days === 1
                  ? "Falta 1 dia"
                  : "Faltam " + days + " dias"}
            </strong>
          )
        ))}
    </div>
  );
}
function Summary({
  o,
  user,
  detail = false,
}: {
  o: Row;
  user: string;
  detail?: boolean;
}) {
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
          {!detail && payment && (
            <span className="badge">{paymentLabels[payment]}</span>
          )}
          {o.overdue && (
            <strong className="text-danger">Devolução em atraso</strong>
          )}
        </div>
        <h2>{o.terms.title}</h2>
        <p>
          {!detail &&
            (o.owner === user ? "De " + o.name : "Para " + o.ownerName) + " · "}
          {listingLabels[o.terms.type]} · {rate(o.terms)}
        </p>
        {o.terms.type === "aluguer" && (
          <strong className="text-navy">{rentalTotal(o.terms)}</strong>
        )}
        <p className="text-muted">
          {o.terms.condition}{" "}
          {!detail && o.start && o.terms.type !== "doacao"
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
          {statuses.map((k) => (
            <option key={k} value={k}>
              {labels[k]}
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
  const actions = transitions(o, owner, o.today);
  const closed = o.status === "cancelado" || o.status === "recusado";
  const early = earlyReturn(o, o.today);
  const gift = o.terms.type === "doacao";
  const [contest, setContest] = useState<Dispute>();
  const report = useRef<HTMLDialogElement>(null);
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
  function dispute(category: Dispute) {
    const incident = openDispute(o, category);
    if (
      incident &&
      !(category === "Falta de pagamento" && payment === "confirmado")
    )
      return (
        <div className="rounded-xl bg-danger-soft text-danger text-sm p-3">
          <strong>{category}</strong>
          <p>{incident.text}</p>
        </div>
      );
    return (
      canContest(o, owner, category) && (
        <button
          className="secondary text-danger!"
          disabled={busy}
          onClick={() => {
            setContest(category);
            report.current?.showModal();
          }}
        >
          {disputes[category]}
        </button>
      )
    );
  }
  function step(key: keyof typeof steps) {
    return (
      actions[key] && (
        <button
          disabled={busy}
          className={key === "recusar" ? "secondary" : "primary"}
          onClick={() => startAction(key)}
        >
          {steps[key]}
        </button>
      )
    );
  }
  function stamp(status: keyof typeof labels, title: string) {
    const event = o.events?.find((e) => e.status === status);
    if (!event) return null;
    const agreed =
      status === "entrega"
        ? o.start
        : status === "devolucao"
          ? o.end
          : undefined;
    const day = lisbonDay(event.at);
    return (
      <p className="text-sm text-muted">
        {title} ·{" "}
        <time dateTime={event.at}>
          {new Date(event.at).toLocaleString("pt-PT", {
            timeZone: "Europe/Lisbon",
            dateStyle: "short",
            timeStyle: "short",
          })}
        </time>
        {!gift && agreed && day !== agreed && (
          <span className="ml-2 font-semibold text-navy">
            {day < agreed ? "Antecipada" : "Em atraso"}
          </span>
        )}
      </p>
    );
  }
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
        ref={report}
        aria-labelledby="dispute-title"
        onClose={() => setContest(undefined)}
        className="m-auto rounded-2xl p-5 w-[min(92vw,460px)] backdrop:bg-navy/40 text-ink"
      >
        {contest && (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const comment = new FormData(e.currentTarget).get("comment");
              report.current?.close();
              void act(o, "problema", { category: contest, comment });
            }}
          >
            <h2 id="dispute-title">{disputes[contest]}</h2>
            <label>
              Motivo
              <input
                name="comment"
                required
                maxLength={600}
                pattern={".*\\S.*"}
              />
            </label>
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                className="secondary"
                onClick={() => report.current?.close()}
              >
                Voltar
              </button>
              <button className="primary" disabled={busy}>
                Comunicar incidente
              </button>
            </div>
          </form>
        )}
      </dialog>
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
      <div className="grid gap-5 min-w-0 wrap-anywhere">
        <section className="panel grid gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <Summary o={o} user={user} detail />
            <Period o={o} />
          </div>
          <Progress o={o} />
        </section>
        {error && (
          <p role="alert" className="rounded-xl p-3 bg-danger-soft text-danger">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="text-sm text-navy">
            {success}
          </p>
        )}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[auto_1fr] items-start">
          <aside className="panel grid gap-4 lg:col-start-2 lg:row-start-1">
            <h2 className="text-lg">Participantes</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {[o.owner, o.borrower].map((id) => (
                <Link
                  className="flex items-center gap-3 group"
                  key={id}
                  href={"/utilizadores/" + id}
                >
                  <MediaImage
                    src={
                      (id === o.owner ? o.ownerAvatar : o.borrowerAvatar) ||
                      "/assets/user-round.svg"
                    }
                    width={48}
                    height={48}
                    alt=""
                    className="rounded-full size-12 object-cover bg-sky shrink-0"
                  />
                  <span className="flex-1">
                    <small className="block text-muted">
                      {id === o.owner ? "Proprietário" : "Solicitante"}
                    </small>
                    <strong className="text-navy group-hover:underline">
                      {person(id)}
                    </strong>
                  </span>
                  <Icon name="arrow-up-right" />
                </Link>
              ))}
            </div>
            <button className="secondary" disabled={busy} onClick={chat}>
              <Icon name="message-circle" /> Abrir conversa
            </button>
          </aside>
          <div className="grid gap-4 min-w-0 empty:hidden lg:col-start-1 lg:row-start-1 lg:row-span-2">
            {(o.status === "pendente" || actions.cancelar) && (
              <section className="panel grid gap-3">
                <h2 className="flex gap-2 items-center text-lg">
                  <Icon name="clock-3" />
                  Pedido
                </h2>
                {o.status === "pendente" &&
                  (owner ? (
                    <div className="flex gap-2 flex-wrap">
                      {step("aceitar")}
                      {step("recusar")}
                    </div>
                  ) : (
                    <p>A aguardar decisão do proprietário</p>
                  ))}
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
                          window.confirm(
                            "Confirmas o cancelamento desta partilha?",
                          )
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
              </section>
            )}
            {!closed && (
              <>
                <section className="panel grid gap-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h2 className="flex items-center gap-2 text-lg">
                      <Icon name="package" />
                      Entrega
                    </h2>
                    <span className="badge">
                      {o.status === "entrega"
                        ? "Por confirmar"
                        : o.status === "pendente" || o.status === "aceite"
                          ? "Pendente"
                          : "Receção confirmada"}
                    </span>
                  </div>
                  {stamp("entrega", "Registada")}
                  {stamp("recebido", "Receção confirmada")}
                  {dispute("Entrega contestada")}
                  {step("entregar")}
                  {step("receber")}
                </section>
                {!gift && (
                  <section className="panel grid gap-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h2 className="flex items-center gap-2 text-lg">
                        <Icon name="repeat-2" />
                        Devolução
                      </h2>
                      <span className="badge">
                        {o.status === "concluido"
                          ? "Confirmada"
                          : o.status === "devolucao"
                            ? "Por confirmar"
                            : "Pendente"}
                      </span>
                    </div>
                    {stamp("devolucao", "Registada")}
                    {stamp("devolvido", "Confirmada")}
                    {early && (
                      <div className="bg-sand rounded-xl p-3 text-sm grid gap-3">
                        <strong>
                          {early === "disponivel"
                            ? "Devolução a partir de " + date(o.end)
                            : labels[early]}
                        </strong>
                        {!owner &&
                          (early === "disponivel" ||
                            early === "antecipacaoRecusada") && (
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() => act(o, "pedirAntecipacao")}
                            >
                              Solicitar devolução antecipada
                            </button>
                          )}
                        {owner && early === "antecipacaoPedida" && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              className="primary"
                              disabled={busy}
                              onClick={() => act(o, "aceitarAntecipacao")}
                            >
                              Aceitar antecipação
                            </button>
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() => act(o, "recusarAntecipacao")}
                            >
                              Recusar
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    {dispute("Devolução contestada")}
                    {step("devolver")}
                    {step("confirmar")}
                  </section>
                )}
                {o.terms.type === "aluguer" && (
                  <section className="panel grid gap-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h2 className="flex items-center gap-2 text-lg">
                        <Icon name="coins" />
                        Pagamento
                      </h2>
                      <span className="badge">
                        {payment ? paymentLabels[payment] : "Após a entrega"}
                      </span>
                    </div>
                    <div className="grid gap-1">
                      <strong className="text-xl text-navy">
                        {rentalTotal(o.terms)}
                      </strong>
                      <p className="text-sm text-muted">
                        {rate(o.terms)}
                        {o.terms.rental &&
                          " · " + rentalDuration(o.terms.rental)}
                      </p>
                    </div>
                    <p className="text-sm text-muted">
                      Pagamento direto entre os participantes.
                    </p>
                    {stamp("pagamentoDeclarado", "Declarado")}
                    {stamp("pagamentoConfirmado", "Recebimento confirmado")}
                    {dispute("Falta de pagamento")}
                    {pay && (
                      <button
                        disabled={busy}
                        className="primary"
                        onClick={() =>
                          act(o, pay, {
                            totalCents: o.terms.rental?.totalCents,
                          })
                        }
                      >
                        {o.terms.rental
                          ? owner
                            ? "Confirmar recebimento integral"
                            : "Declarar pagamento integral"
                          : owner
                            ? "Confirmar recebimento"
                            : "Declarar que efetuei o pagamento"}
                      </button>
                    )}
                  </section>
                )}
              </>
            )}
          </div>
          <div
            className={
              "grid gap-4 min-w-0 " +
              (closed
                ? "lg:col-start-1 lg:row-start-1 lg:row-span-2"
                : "lg:col-start-2 lg:row-start-2")
            }
          >
            <details className="panel">
              <summary className="font-bold text-navy">
                Avaliações ({o.reviews.length})
              </summary>
              <div className="grid gap-3 mt-4">
                {!o.reviews.length && o.status !== "concluido" && (
                  <p className="text-muted text-sm">Sem avaliações.</p>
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
                    {r.artifactRating &&
                      " · Artefacto " + r.artifactRating + "/5"}{" "}
                    {r.comment}
                  </p>
                ))}
              </div>
            </details>
            <details className="panel">
              <summary className="font-bold text-navy">
                Incidentes ({o.incidents.length})
              </summary>
              <div className="mt-4 grid gap-3">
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
                          .filter(
                            (c) =>
                              !(c in disputes) &&
                              (o.terms.type !== "doacao" ||
                                !["Não devolução", "Devolução"].includes(c)),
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
                  <div key={n} className="text-sm grid gap-1">
                    <strong>
                      {i.category || "Problema"} · {person(i.author)}
                    </strong>
                    <span className="text-muted">
                      {date(i.at)}{" "}
                      {i.resolvedAt && " · Resolvido em " + date(i.resolvedAt)}
                    </span>
                    <p>{i.text}</p>
                  </div>
                ))}
              </div>
            </details>
            <details className="panel">
              <summary className="font-bold text-navy">
                Histórico da partilha
              </summary>
              <ol className="ml-2 mt-5 border-l border-line grid gap-5">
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
            </details>
          </div>
        </div>
      </div>
    </>
  );
}
