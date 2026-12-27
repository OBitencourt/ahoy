"use client";
import { amountLabel, priceLabel } from "@/src/utils/artifactDetails";
import { lisbonDay, rentalQuote, rentalDuration } from "../sharing/flow";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/src/lib/client";
import type { ObjectListing } from "./objects";
export default function ListingActions({
  item,
  viewer,
  label,
}: {
  item: ObjectListing;
  viewer?: string;
  label: string;
}) {
  const router = useRouter(),
    [open, setOpen] = useState(false),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const rental = item.type === "aluguer";
  const unit = item.priceUnit ?? "dia";
  const quote = rental
    ? rentalQuote(item.pricePerDay, unit, start, end)
    : undefined;
  async function act(kind: "request" | "thread") {
    if (!viewer) {
      router.push("/login");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await api<{ id: string }>(
        kind,
        kind === "thread"
          ? { listing: item.id }
          : {
              id: item.id,
              start,
              end,
              ...(rental && { rate: { amount: item.pricePerDay, unit } }),
            },
      );
      router.push(
        kind === "thread" ? "/mensagens?conversa=" + res.id : "/partilhas",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (viewer === item.ownerId)
    return (
      <Link
        className="secondary"
        href={"/meus-artefactos/artefacto/editar/" + item.id}
      >
        Editar artefacto
      </Link>
    );
  return (
    <div className="grid gap-3">
      {!open && (
        <button
          className="primary"
          disabled={busy || (item.status ?? "ativo") !== "ativo"}
          onClick={() => (viewer ? setOpen(true) : router.push("/login"))}
        >
          {label}
        </button>
      )}
      {open && (
        <form
          className="panel grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void act("request");
          }}
        >
          {item.type !== "doacao" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["start", "Levantamento"],
                ["end", "Devolução"],
              ].map(([n, l]) => (
                <label key={n}>
                  {l}
                  <input
                    required
                    type="date"
                    name={n}
                    value={n === "start" ? start : end}
                    onChange={(e) =>
                      (n === "start" ? setStart : setEnd)(e.target.value)
                    }
                    min={
                      n === "end" && start
                        ? start
                        : lisbonDay(new Date().toISOString())
                    }
                  />
                </label>
              ))}
            </div>
          )}
          {rental && (
            <div
              className="grid gap-2 rounded-xl bg-sky p-3 text-sm"
              aria-live="polite"
            >
              <strong>
                {item.pricePerDay == null
                  ? "Preço indisponível"
                  : priceLabel(item.pricePerDay, unit)}
              </strong>
              {unit !== "dia" && (
                <p>
                  {unit === "semana"
                    ? "Cada semana iniciada (7 dias) é cobrada por inteiro."
                    : "Cada mês iniciado (30 dias) é cobrado por inteiro."}
                </p>
              )}
              {quote ? (
                <>
                  {quote.unitCents / 100 !== item.pricePerDay && (
                    <p>
                      Preço arredondado ao cêntimo:{" "}
                      {priceLabel(quote.unitCents / 100, unit)}
                    </p>
                  )}
                  <p>
                    {new Date(start).toLocaleDateString("pt-PT", {
                      timeZone: "Europe/Lisbon",
                    })}{" "}
                    –{" "}
                    {new Date(end).toLocaleDateString("pt-PT", {
                      timeZone: "Europe/Lisbon",
                    })}
                    <br />
                    {rentalDuration(quote)}
                  </p>
                  <strong className="text-lg text-navy">
                    Total a pagar: {amountLabel(quote.totalCents / 100)}
                  </strong>
                  <p>Pagamento direto ao proprietário.</p>
                </>
              ) : start && end ? (
                <p className="text-danger">
                  {end < start
                    ? "A devolução não pode ser anterior ao levantamento."
                    : "Não foi possível calcular o valor deste aluguer."}
                </p>
              ) : (
                <p>Seleciona as datas para ver o total.</p>
              )}
            </div>
          )}
          <p className="text-sm">
            O dono recebe o pedido e pode aceitá-lo ou recusá-lo.
          </p>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy || (rental && !quote)} className="primary">
              Enviar pedido
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setOpen(false);
                setStart("");
                setEnd("");
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
      <button
        className="secondary"
        disabled={busy}
        onClick={() => act("thread")}
      >
        Enviar mensagem
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
