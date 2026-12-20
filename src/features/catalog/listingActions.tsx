"use client";
import { lisbonDay } from "../sharing/flow";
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
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function act(kind: "request" | "thread", data?: FormData) {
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
              start: data?.get("start") || "",
              end: data?.get("end") || "",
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
            void act("request", new FormData(e.currentTarget));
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
                    min={lisbonDay(new Date().toISOString())}
                  />
                </label>
              ))}
            </div>
          )}
          <p className="text-sm">
            O dono recebe o pedido e pode aceitá-lo ou recusá-lo.
          </p>
          <div className="flex gap-2">
            <button disabled={busy} className="primary">
              Enviar pedido
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setOpen(false)}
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
