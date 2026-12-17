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
  });
  if (!response.ok) throw new Error("Não foi possível guardar a fotografia.");
  return (await response.json()).url as string;
}
