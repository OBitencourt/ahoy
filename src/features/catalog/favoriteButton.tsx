"use client";
import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
export default function FavoriteButton({
  id,
  saved,
  round = false,
}: {
  id: string;
  saved?: boolean;
  round?: boolean;
}) {
  const [active, setActive] = useState(!!saved),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/community/favorite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, enabled: !active }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) throw Error();
      setActive(!active);
      router.refresh();
    } catch {
      setError("Não foi possível guardar o favorito.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className={
          "z-10 flex size-11 shrink-0 items-center justify-center bg-white " +
          (round
            ? "absolute right-3 top-3 rounded-full"
            : "rounded-xl border border-line")
        }
        aria-label={active ? "Remover dos favoritos" : "Guardar nos favoritos"}
        aria-pressed={active}
        onClick={toggle}
      >
        <Image
          src={active ? "/assets/saved.svg" : "/assets/heart.svg"}
          width={20}
          height={20}
          alt=""
        />
      </button>
      {error && (
        <span role="alert" className="relative z-10 bg-white text-danger">
          {error}
        </span>
      )}
    </>
  );
}
