import { readFile } from "node:fs/promises";
import { Binary } from "mongodb";
import { mongoClient } from "../src/lib/mongodb.mjs";
import { catalogSearchText } from "../src/lib/search-text.mjs";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || process.argv.length !== 3) {
  console.error(
    "Indica o email de uma conta já registada: npm run seed -- email@exemplo.pt",
  );
  process.exitCode = 1;
} else {
  try {
    await seed(email);
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : "Falha ao carregar os artefactos.",
    );
    process.exitCode = 1;
  } finally {
    await mongoClient.close();
  }
}

async function seed(ownerEmail) {
  const db = mongoClient.db();
  const user = await db
    .collection("user")
    .findOne({ email: ownerEmail }, { projection: { _id: 1 } });
  if (!user)
    throw new Error("Regista esta conta no Ahoy antes de executar a seed.");

  const ownerId = user._id.toString();
  const artifacts = db.collection("artifacts");
  const photos = db.collection("artifactPhotos");
  const data = JSON.parse(
    await readFile(new URL("seed-data.json", import.meta.url), "utf8"),
  );
  let inserted = 0;

  for (const { id: slug, photos: files, ...fields } of data) {
    const id = `seed-${ownerId}-${slug}`;
    if (await artifacts.findOne({ _id: id }, { projection: { _id: 1 } }))
      continue;
    const urls = [];

    for (const [index, filename] of files.entries()) {
      const photoId = `${id}-${index + 1}`;
      const bytes = await readFile(
        new URL("seed-photos/" + filename, import.meta.url),
      );
      await photos.updateOne(
        { _id: photoId },
        {
          $setOnInsert: {
            owner: ownerId,
            mime: filename.endsWith(".png") ? "image/png" : "image/jpeg",
            bytes: new Binary(bytes),
            remote: false,
          },
        },
        { upsert: true },
      );
      urls.push("/api/media/" + photoId);
    }

    const item = {
      ...fields,
      id,
      ownerId,
      distance: "",
      status: "ativo",
      photo: urls[0],
      extraPhotos: urls.slice(1),
      ...(fields.type === "aluguer" && { priceUnit: "dia" }),
    };
    const result = await artifacts.updateOne(
      { _id: id },
      {
        $setOnInsert: {
          item,
          searchText: catalogSearchText(item),
          deleted: false,
          operations: [],
          created: new Date().toISOString(),
        },
      },
      { upsert: true },
    );
    inserted += result.upsertedCount;
  }
  console.log(
    `${inserted} artefactos criados. ${data.length - inserted} já estavam registados.`,
  );
}
