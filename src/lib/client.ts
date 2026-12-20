export async function api<T = Record<string, never>>(
  resource: string,
  data?: unknown,
): Promise<T> {
  const response = await fetch(
    "/api/community/" + resource,
    data === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Não foi possível concluir o pedido.");
  return result;
}
export async function uploadPhoto(file: File) {
  const response = await fetch("/api/media", {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  }).catch(() => {
    throw new Error(
      "Ligação interrompida ao enviar a fotografia. Tenta novamente.",
    );
  });
  const data = await response.json().catch(() => null);
  if (
    response.ok &&
    typeof data?.url === "string" &&
    data.url.startsWith("/api/media/")
  )
    return data.url as string;
  if (
    typeof data?.error === "string" &&
    response.headers.get("content-type")?.includes("application/json")
  )
    throw new Error(data.error);
  if (response.status === 413)
    throw new Error(
      "Fotografia demasiado grande. Tenta uma imagem inferior a 4 MB.",
    );
  if (response.status === 504)
    throw new Error("O envio demorou demasiado. Tenta novamente.");
  throw new Error(
    "Não foi possível guardar a fotografia (HTTP " +
      response.status +
      "). Tenta novamente.",
  );
}
