import { AwsClient } from "aws4fetch";
import { Binary } from "mongodb";
import { db, session, listings, visibleFilter, profiles } from "./store";
import { requireThat } from "./errors";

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
  return {
    client: new AwsClient({
      accessKeyId,
      secretAccessKey,
      region: "auto",
      service: "s3",
    }),
    base: `https://${account}.r2.cloudflarestorage.com/${bucket}/`,
  };
}
export async function upload(req: Request) {
  const viewer = await session();
  requireThat(viewer, "Inicia sessão.", 401);
  requireThat(
    Number(req.headers.get("content-length") || 0) <= 10485760,
    "Fotografia demasiado grande.",
    413,
  );
  const bytes = new Uint8Array(await req.arrayBuffer());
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
  if (r2)
    requireThat(
      (
        await r2.client.fetch(r2.base + id, {
          method: "PUT",
          headers: { "Content-Type": mime },
          body: bytes,
        })
      ).ok,
      "Falha no envio para R2.",
      502,
    );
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
    const res = await r2.client.fetch(r2.base + id);
    requireThat(res.ok, "Fotografia indisponível.", 502);
    return new Response(res.body, { headers });
  }
  const stored = await media.findOne({ _id: id });
  return new Response(new Uint8Array(stored!.bytes!.buffer), { headers });
}
