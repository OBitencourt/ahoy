import { createHash } from "node:crypto";
import { AwsClient } from "aws4fetch";
import { Binary } from "mongodb";
import { db, session, listings, visibleFilter, profiles } from "./store";
import { Problem, requireThat } from "./errors";

const media = db.collection<{
  _id: string;
  owner: string;
  mime: string;
  bytes?: Binary;
  remote: boolean;
}>("artifactPhotos");
function storage() {
  const {
    R2_ACCOUNT_ID: account,
    R2_BUCKET: bucket,
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey,
  } = process.env;
  if (![account, bucket, accessKeyId, secretAccessKey].some(Boolean)) return;
  requireThat(
    account && bucket && accessKeyId && secretAccessKey,
    "Configuração R2 incompleta.",
    503,
  );
  requireThat(
    /^[a-f0-9]{32}$/i.test(account.trim()) &&
      /^[a-z0-9-]{3,63}$/.test(bucket.trim()),
    "Configuração R2 inválida.",
    503,
  );
  return {
    client: new AwsClient({
      accessKeyId: accessKeyId.trim(),
      secretAccessKey: secretAccessKey.trim(),
      region: "auto",
      service: "s3",
    }),
    base: `https://${account.trim()}.r2.cloudflarestorage.com/${bucket.trim()}/`,
  };
}
async function transfer(
  r2: NonNullable<ReturnType<typeof storage>>,
  id: string,
  file?: { bytes: Uint8Array<ArrayBuffer>; mime: string },
) {
  const method = file ? "PUT" : "GET";
  const signal = AbortSignal.timeout(12000);
  let status: number | undefined;
  let stage = "sign";
  try {
    const body = file?.bytes;
    const headers = new Headers();
    if (file) {
      headers.set("Content-Type", file.mime);
      headers.set("If-None-Match", "*");
      headers.set(
        "x-amz-content-sha256",
        createHash("sha256").update(file.bytes).digest("hex"),
      );
    }
    // Sign once, then send the original bytes without aws4fetch's automatic retries.
    const signed = await r2.client.sign(r2.base + encodeURIComponent(id), {
      method,
      headers,
      body,
    });
    stage = "fetch";
    const response = await fetch(signed.url, {
      method,
      headers: signed.headers,
      body,
      signal,
      redirect: "error",
      cache: "no-store",
    });
    status = response.status;
    if (response.ok) return response;
    stage = "response";
    const code = (await response.text()).match(
      /<Code>([A-Za-z][A-Za-z0-9_]{0,63})<\/Code>/,
    )?.[1];
    console.error("Ahoy R2", { method, status, code: code ?? "Unknown" });
  } catch (error) {
    const cause = error instanceof Error ? error.cause : null;
    const code =
      cause && typeof cause === "object" && "code" in cause
        ? String(cause.code)
        : "";
    console.error("Ahoy R2", {
      method,
      stage,
      status,
      code: signal.aborted
        ? "Timeout"
        : /^(E[A-Z_]+|UND_ERR_[A-Z_]+)$/.test(code)
          ? code
          : "RequestFailed",
    });
    if (signal.aborted)
      throw new Problem(
        504,
        "O armazenamento demorou demasiado a responder. Tenta novamente.",
      );
  }
  throw new Problem(
    502,
    file
      ? "Não foi possível enviar a fotografia para o armazenamento. Tenta novamente."
      : "Fotografia indisponível.",
  );
}
export async function upload(req: Request) {
  const viewer = await session();
  requireThat(viewer, "Inicia sessão.", 401);
  requireThat(
    Number(req.headers.get("content-length") || 0) <= 10485760,
    "Fotografia demasiado grande.",
    413,
  );
  const bytes = new Uint8Array(
    await req.arrayBuffer().catch(() => {
      throw new Problem(
        400,
        "Envio interrompido. Volta a selecionar a fotografia.",
      );
    }),
  );
  requireThat(
    bytes.length > 0 && bytes.length <= 10485760,
    "A fotografia deve ter até 10 MB.",
    413,
  );
  const b = Buffer.from(bytes);
  const mime = b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
    ? "image/png"
    : b[0] === 255 && b[1] === 216 && b[2] === 255
      ? "image/jpeg"
      : b.toString("ascii", 0, 4) === "RIFF" &&
          b.toString("ascii", 8, 12) === "WEBP"
        ? "image/webp"
        : "";
  requireThat(
    mime && mime === req.headers.get("content-type"),
    "Usa JPG, PNG ou WEBP.",
  );
  const id = crypto.randomUUID(),
    r2 = storage();
  if (r2) await transfer(r2, id, { bytes, mime });
  await media.insertOne({
    _id: id,
    owner: viewer.user.id,
    mime,
    remote: !!r2,
    ...(!r2 && { bytes: new Binary(bytes) }),
  });
  return Response.json({ url: "/api/media/" + id });
}
export async function ownedPhotos(urls: string[], user: string) {
  if (urls.some((url) => !/^\/api\/media\/[\w-]+$/.test(url))) return false;
  const ids = urls.map((url) => url.replace(/^\/api\/media\//, ""));
  return (
    ids.length === new Set(ids).size &&
    (await media.countDocuments({ _id: { $in: ids }, owner: user })) ===
      ids.length
  );
}
export async function download(id: string) {
  const viewer = (await session())?.user.id;
  const file = await media.findOne({ _id: id }, { projection: { bytes: 0 } });
  requireThat(file, "Fotografia não encontrada.", 404);
  const url = "/api/media/" + id;
  if (file.owner !== viewer) {
    const filter = await visibleFilter(viewer);
    requireThat(
      (await profiles.findOne({ avatar: url })) ||
        (await listings.findOne({
          $and: [
            filter,
            { $or: [{ "item.photo": url }, { "item.extraPhotos": url }] },
          ],
        })),
      "Fotografia não encontrada.",
      404,
    );
  }
  const headers = {
    "Content-Type": file.mime,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (file.remote) {
    const r2 = storage();
    requireThat(r2, "Configura o armazenamento R2.", 503);
    const res = await transfer(r2, id);
    return new Response(res.body, { headers });
  }
  const stored = await media.findOne({ _id: id });
  return new Response(new Uint8Array(stored!.bytes!.buffer), { headers });
}
