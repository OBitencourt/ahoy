"use client";
import { ParticipantAvatar } from "../messages/conversationList";
import { useRef, useState, useId, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/src/lib/client";
import MediaImage from "@/src/components/mediaImage";
import { badgeColors, priceLabel } from "@/src/utils/artifactDetails";
import { listingLabels } from "../catalog/objects";
import type { groupData } from "@/src/server/community";

type Data = Awaited<ReturnType<typeof groupData>>;
type Group = Data["groups"][number];

function GroupArtifacts({ items }: { items: Group["artifacts"] }) {
  const [all, expand] = useState(false);
  if (!items.length)
    return (
      <p className="mt-3 rounded-xl bg-sky p-4 text-sm">
        Ainda não há artefactos neste grupo.
      </p>
    );
  return (
    <div className="grid gap-2 mt-3">
      {items.slice(0, all ? undefined : 3).map((item) => (
        <Link
          key={item.id}
          prefetch={false}
          href={"/artefacto/" + item.id}
          className="flex items-center gap-3 p-2 rounded-xl border border-line hover:border-teal focus-visible:outline-navy"
        >
          <MediaImage
            src={item.photo}
            alt=""
            width={72}
            height={72}
            className="size-16 shrink-0 rounded-lg object-cover"
          />
          <div className="grid gap-1 min-w-0 text-xs">
            <strong className="text-sm text-navy">{item.title}</strong>
            <span>De {item.owner}</span>
            <div className="flex gap-1.5 items-center flex-wrap">
              <span
                className={
                  "rounded-md px-2 py-1 font-semibold " + badgeColors[item.type]
                }
              >
                {listingLabels[item.type]}
              </span>
              <strong>
                {item.type === "aluguer"
                  ? priceLabel(item.pricePerDay, item.priceUnit)
                  : "Grátis"}
              </strong>
            </div>
            <span className="text-muted">
              {item.status === "concluido"
                ? "Concluído"
                : item.status === "indisponivel"
                  ? "Indisponível"
                  : "Disponível"}
            </span>
          </div>
        </Link>
      ))}
      {items.length > 3 && (
        <button
          className="text-navy text-sm underline"
          aria-expanded={all}
          onClick={() => expand(!all)}
        >
          {all ? "Ver menos" : "Ver todos os artefactos"}
        </button>
      )}
    </div>
  );
}
export default function GroupsView({
  groups,
  contacts,
  user,
  onChange,
}: Data & { onChange?: () => void }) {
  const addTitle = useId();
  const panel = !!onChange;
  const [expanded, expand] = useState<string[]>([]);
  useEffect(() => {
    if (!panel && location.hash.startsWith("#grupo-"))
      document.getElementById(location.hash.slice(1))?.focus();
  }, [panel]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [groupId, choose] = useState(""),
    [query, search] = useState(""),
    [target, select] = useState(""),
    [success, report] = useState("");
  const current = groups.find((g) => g.id === groupId && g.admin === user);
  const eligible = contacts.filter(
    (p) => !current?.members.some((m) => m.id === p.id),
  );
  const matches = eligible.filter((p) =>
    (p.name + " @" + p.username)
      .toLocaleLowerCase("pt")
      .includes(query.trim().toLocaleLowerCase("pt")),
  );
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function act(data: Record<string, string>) {
    setBusy(true);
    report("");
    setError("");
    try {
      await api("groups", data);
      report("Grupo atualizado com sucesso.");
      if (onChange) onChange();
      else router.refresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function chat(group: string) {
    try {
      const t = await api<{ id: string }>("thread", { group });
      router.push("/mensagens?conversa=" + t.id);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      {!panel && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await act({
                action: "criar",
                name: String(new FormData(f).get("name")),
              })
            )
              f.reset();
          }}
        >
          <label>
            Nome do grupo
            <input name="name" required maxLength={80} />
          </label>
          <button className="primary" disabled={busy}>
            Criar grupo
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {!groups.length && (
        <p className="panel">Ainda não pertences a nenhum grupo.</p>
      )}

      {success && (
        <p role="status" className="text-navy">
          {success}
        </p>
      )}
      <div className={panel ? "grid" : "grid gap-4 lg:grid-cols-2 items-start"}>
        {groups.map((g) => {
          const admin = g.admin === user;
          return (
            <section
              id={panel ? undefined : "grupo-" + g.id}
              tabIndex={-1}
              className={
                "grid gap-4 min-w-0 wrap-anywhere " +
                (panel
                  ? ""
                  : "panel scroll-mt-28 target:ring-2 target:ring-teal")
              }
              key={g.id}
            >
              <div className="flex flex-wrap gap-2 justify-between items-center">
                <h2>{g.name}</h2>
                <span className="badge">
                  {admin ? "Administrador" : "Membro"}
                </span>
              </div>
              <div className="flex gap-4 items-center">
                <div className="flex -space-x-4">
                  {g.members.slice(0, 3).map((m) => (
                    <div key={m.id} className="rounded-full ring-2 ring-white">
                      <ParticipantAvatar user={m} />
                    </div>
                  ))}
                </div>
                <p className="text-sm">
                  {g.members.length}{" "}
                  {g.members.length === 1 ? "membro" : "membros"}
                  <span className="block text-muted">
                    Administração ·{" "}
                    {g.members.find((m) => m.id === g.admin)?.name}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {panel ? (
                  <Link
                    prefetch={false}
                    className="secondary"
                    href={"/grupos#grupo-" + g.id}
                  >
                    Ver página do grupo
                  </Link>
                ) : (
                  <button className="primary" onClick={() => chat(g.id)}>
                    Conversa
                  </button>
                )}
                {admin && (
                  <button
                    className="secondary"
                    onClick={() => {
                      choose(g.id);
                      select("");
                      search("");
                      setError("");
                      dialog.current?.showModal();
                    }}
                  >
                    Adicionar membros
                  </button>
                )}
              </div>
              <details open={panel} className="border-t border-line pt-3">
                <summary className="font-semibold">
                  {admin ? "Gerir membros" : "Ver membros"}
                </summary>
                <ul className="grid gap-3 mt-4">
                  {g.members
                    .slice(0, expanded.includes(g.id) ? undefined : 5)
                    .map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <ParticipantAvatar user={m} />
                        <Link
                          className="flex-1 underline"
                          href={"/utilizadores/" + m.id}
                        >
                          {m.name}
                          {m.id === user ? " (tu)" : ""}
                        </Link>
                        {g.admin === m.id ? (
                          <span>Admin</span>
                        ) : (
                          admin && (
                            <button
                              disabled={busy}
                              className="text-danger"
                              onClick={() => {
                                if (
                                  confirm(
                                    "Remover " + m.name + " de " + g.name + "?",
                                  )
                                )
                                  void act({
                                    action: "remover",
                                    id: g.id,
                                    target: m.id,
                                  });
                              }}
                            >
                              Remover
                            </button>
                          )
                        )}
                      </li>
                    ))}
                </ul>
                {g.members.length > 5 && (
                  <button
                    className="mt-3 text-navy underline text-sm"
                    onClick={() =>
                      expand((ids) =>
                        ids.includes(g.id)
                          ? ids.filter((id) => id !== g.id)
                          : [...ids, g.id],
                      )
                    }
                  >
                    {expanded.includes(g.id)
                      ? "Ver menos"
                      : "Ver todos os membros"}
                  </button>
                )}
              </details>
              <details>
                <summary className="font-semibold">
                  Artefactos ({g.artifacts.length})
                </summary>
                <GroupArtifacts items={g.artifacts} />
              </details>
              {!panel && (
                <button
                  className="text-sm text-danger justify-self-start"
                  disabled={busy}
                  onClick={() => {
                    const info = admin
                      ? g.members.length === 1
                        ? "O grupo será encerrado."
                        : "A administração passa para " +
                          g.members.find((m) => m.id !== user)?.name +
                          "."
                      : "";
                    if (confirm("Queres sair de " + g.name + "? " + info))
                      void act({ action: "sair", id: g.id });
                  }}
                >
                  Sair do grupo
                </button>
              )}
            </section>
          );
        })}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby={addTitle}
        className="m-auto rounded-2xl p-5 w-[min(92vw,460px)] max-h-[85dvh] backdrop:bg-navy/40 text-ink"
      >
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              current &&
              target &&
              (await act({ action: "adicionar", id: current.id, target }))
            )
              dialog.current?.close();
          }}
        >
          <h2 id={addTitle} className="wrap-anywhere">
            Adicionar a {current?.name}
          </h2>
          <p className="text-sm">
            Só podes adicionar pessoas que segues e que também te seguem. Os
            membros atuais ficam fora da lista.
          </p>
          <label>
            Nome ou @username
            <input
              type="search"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                select("");
              }}
            />
          </label>
          <div className="grid gap-2 max-h-[34dvh] overflow-auto">
            {matches.map((p) => (
              <label
                key={p.id}
                className="flex! flex-row! items-center gap-3 p-2 rounded-xl has-checked:bg-mint cursor-pointer"
              >
                <ParticipantAvatar user={p} />
                <span className="flex-1 wrap-anywhere">
                  {p.name}
                  <small className="block">@{p.username}</small>
                </span>
                <input
                  type="radio"
                  className="size-5! shrink-0"
                  name="member"
                  checked={target === p.id}
                  onChange={() => select(p.id)}
                />
              </label>
            ))}
            {!matches.length && (
              <p>
                {eligible.length
                  ? "Sem resultados para esta pesquisa."
                  : "Não há mais contactos com seguimento mútuo."}
              </p>
            )}
          </div>
          {error && (
            <p className="text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="secondary"
              onClick={() => dialog.current?.close()}
            >
              Fechar
            </button>
            <button className="primary" disabled={busy || !target || !current}>
              Adicionar
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
