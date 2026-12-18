"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/src/lib/client";
export default function ProfileActions({
  id,
  viewer,
  following,
}: {
  id: string;
  viewer?: string;
  following?: boolean;
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (id === viewer)
    return (
      <Link className="secondary" href="/perfil">
        Editar perfil
      </Link>
    );
  async function act(chat: boolean) {
    if (!viewer) {
      router.push("/login");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (chat) {
        const t = await api<{ id: string }>("thread", { person: id });
        router.push("/mensagens?conversa=" + t.id);
      } else {
        await api("follow", { id, enabled: !following });
        router.refresh();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-2">
      <button className="primary" disabled={busy} onClick={() => act(true)}>
        Enviar mensagem
      </button>
      <button className="secondary" disabled={busy} onClick={() => act(false)}>
        {following ? "Deixar de seguir" : "Seguir"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
