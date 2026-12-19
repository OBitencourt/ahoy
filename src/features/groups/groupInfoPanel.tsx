"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/src/lib/client";
import type { groupData } from "@/src/server/community";
import GroupsView from "./groupsView";

type Data = Awaited<ReturnType<typeof groupData>>;
export default function GroupInfoPanel({
  id,
  close,
}: {
  id: string;
  close: () => void;
}) {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const [revision, reload] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let live = true,
      loading = false;
    async function refresh() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const result = await api<Data>("groups?id=" + encodeURIComponent(id));
        if (live) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (live) {
          setData(undefined);
          setError((e as Error).message);
        }
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [id, revision]);
  useEffect(() => {
    const node = dialog.current!;
    const desktop = matchMedia("(min-width: 1200px)");
    function show() {
      node.close();
      if (desktop.matches) node.show();
      else node.showModal();
    }
    show();
    desktop.addEventListener("change", show);

    return () => {
      desktop.removeEventListener("change", show);

      node.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label="Informações do grupo"
      onCancel={close}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-[min(100vw,390px)] max-w-full overflow-y-auto overscroll-contain border-l border-line bg-white p-4 text-ink backdrop:bg-navy/40 min-[1200px]:static min-[1200px]:h-full min-[1200px]:w-80 min-[1200px]:shrink-0"
    >
      <div className="flex justify-between gap-2 items-center mb-5">
        <strong className="text-navy">Informações do grupo</strong>
        <button
          className="rounded-full bg-sky size-9 text-xl"
          aria-label="Fechar informações"
          onClick={close}
        >
          ×
        </button>
      </div>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button className="underline" onClick={() => reload((v) => v + 1)}>
            Tentar novamente
          </button>
        </p>
      ) : data ? (
        <GroupsView {...data} onChange={() => reload((v) => v + 1)} />
      ) : (
        <p role="status">A carregar grupo…</p>
      )}
    </dialog>
  );
}
