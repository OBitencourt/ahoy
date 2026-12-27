"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { api } from "@/src/lib/client";
import type { Notice } from "@/src/server/community";
type Feed = { items: Notice[]; messageCount: number };
const empty: Feed = { items: [], messageCount: 0 };
function useFeed() {
  const [data, setData] = useState(empty),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const countVersion = useRef(0),
    version = useRef(0),
    pending = useRef(0);
  const subscribe = useCallback(() => {
    let live = true,
      fetching = false;
    async function load() {
      if (fetching || pending.current) return;
      fetching = true;
      const token = version.current,
        countToken = countVersion.current;
      try {
        const result = await api<Feed>("notices");
        if (live && token === version.current) {
          setData((previous) =>
            countToken === countVersion.current
              ? result
              : { ...result, messageCount: previous.messageCount },
          );
          setError("");
        }
      } catch {
        if (live) setError("Não foi possível carregar os alertas.");
      } finally {
        fetching = false;
        if (live) setLoading(false);
      }
    }
    void load();
    const timer = setInterval(load, 10000);
    window.addEventListener("focus", load);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
      setData(empty);
      setLoading(true);
    };
  }, []);
  const updateCount = useCallback((messageCount: number) => {
    countVersion.current++;
    setData((d) => ({ ...d, messageCount }));
  }, []);
  async function mark(id?: string) {
    version.current++;
    pending.current++;
    setData((d) => ({
      ...d,
      items: d.items.map((n) =>
        !id || id === n.id ? { ...n, read: true } : n,
      ),
    }));
    try {
      await api("seen", id ? { id } : { all: true });
    } catch {
      setError("Não foi possível guardar a leitura. A atualizar…");
    } finally {
      pending.current--;
    }
  }
  return { ...data, loading, error, mark, subscribe, updateCount };
}
const Context = createContext<ReturnType<typeof useFeed> | null>(null);
export function FeedProvider({ children }: { children: ReactNode }) {
  const value = useFeed();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAlerts() {
  const value = useContext(Context);
  if (!value) throw new Error("FeedProvider em falta");
  return value;
}
const styles: Record<NonNullable<Notice["kind"]>, [string, string]> = {
  pendente: ["clock-3", "bg-sand"],
  aceite: ["circle-check", "bg-mint"],
  recusado: ["x", "bg-danger-soft"],
  cancelado: ["circle-alert", "bg-danger-soft"],
  entrega: ["package", "bg-sky"],
  recebido: ["package-open", "bg-mint"],
  curso: ["package-open", "bg-mint"],
  devolucao: ["arrow-left", "bg-sky"],
  devolvido: ["circle-check", "bg-mint"],
  concluido: ["circle-check", "bg-mint"],
  atraso: ["clock-3", "bg-danger-soft"],
  mensagem: ["message-circle", "bg-sky"],
  grupo: ["package", "bg-mint"],
  avaliacao: ["star", "bg-sand"],
  incidente: ["triangle-alert", "bg-danger-soft"],
  antecipacaoPedida: ["calendar-days", "bg-sand"],
  antecipacaoAceite: ["circle-check", "bg-mint"],
  antecipacaoRecusada: ["circle-alert", "bg-sky"],
  pagamentoDeclarado: ["coins", "bg-sand"],
  pagamentoConfirmado: ["circle-check", "bg-mint"],
};
export default function Notifications({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { items, error, loading, mark, subscribe } = useAlerts();
  useEffect(() => {
    if (compact) return subscribe();
  }, [compact, subscribe]);
  const unread = items.filter((n) => !n.read).length;
  const list = (
    <>
      {error && <p role="alert">{error}</p>}
      {loading ? (
        <p>A carregar…</p>
      ) : !items.length && !error ? (
        <p>Ainda não tens notificações.</p>
      ) : null}
      {(compact ? items.slice(0, 4) : items).map((n) => {
        const [icon, color] = (n.kind && styles[n.kind]) || ["bell", "bg-sky"];
        return (
          <Link
            className="notice"
            key={n.id}
            href={n.href}
            onClick={() => {
              if (!n.read) void mark(n.id);
            }}
          >
            <span className="flex items-center gap-3">
              <span
                className={
                  "rounded-full size-10 shrink-0 grid place-items-center " +
                  color
                }
              >
                <Image
                  src={"/assets/" + icon + ".svg"}
                  width={20}
                  height={20}
                  alt=""
                />
              </span>
              <span
                className={
                  "min-w-0 flex-1 wrap-anywhere " + (!n.read ? "font-bold" : "")
                }
              >
                {n.text}
                <small className="block font-normal">
                  {new Date(n.at).toLocaleString("pt-PT", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </small>
              </span>
              {!n.read && (
                <span className="size-2 rounded-full bg-teal shrink-0">
                  <span className="sr-only">Por ler</span>
                </span>
              )}
            </span>
          </Link>
        );
      })}
    </>
  );
  if (compact)
    return (
      <details className="menu">
        <summary aria-label={unread + " notificações por ler"}>
          <Image src="/assets/bell.svg" width={20} height={20} alt="" />
          {unread > 0 && <b>{unread}</b>}
        </summary>
        <div className="dropdown notices">
          {list}
          <Link href="/notificacoes">Ver todas as notificações</Link>
        </div>
      </details>
    );
  return (
    <section className="panel grid gap-2">
      {unread > 0 && (
        <button
          className="secondary justify-self-end"
          onClick={() => void mark()}
        >
          Marcar todas como lidas
        </button>
      )}
      {list}
    </section>
  );
}
