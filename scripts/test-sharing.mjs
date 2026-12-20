import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { parseEnv } from "node:util";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";

const localEnv = Object.assign(
  {},
  ...[".env", ".env.local"].map((file) =>
    existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {},
  ),
);
const port =
  process.env.AHOY_MONGO_PORT ||
  process.env.MONGODB_URI?.match(
    /^mongodb:\/\/(?:localhost|127\.0\.0\.1):(\d+)/,
  )?.[1] ||
  localEnv.MONGODB_URI?.match(
    /^mongodb:\/\/(?:localhost|127\.0\.0\.1):(\d+)/,
  )?.[1] ||
  localEnv.AHOY_MONGO_PORT ||
  "27017";
assert(/^\d+$/.test(port) && Number(port) > 0 && Number(port) <= 65535);
process.env.MONGODB_URI =
  "mongodb://127.0.0.1:" + port + "/ahoy_test_" + crypto.randomUUID();
const root = new URL("../", import.meta.url);
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "server-only")
      spec = "next/dist/compiled/server-only/empty.js";
    if (["next/cache", "next/headers"].includes(spec)) spec += ".js";
    if (spec.startsWith("@/")) spec = new URL(spec.slice(2), root).href;
    if (spec.startsWith(".") || spec.startsWith("file:")) {
      const url = new URL(spec, ctx.parentURL);
      if (existsSync(new URL(url.href + ".ts")))
        return { url: url.href + ".ts", shortCircuit: true };
    }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (url.endsWith(".ts"))
      return {
        format: "module",
        shortCircuit: true,
        source: ts.transpileModule(readFileSync(new URL(url), "utf8"), {
          compilerOptions: {
            target: ts.ScriptTarget.ESNext,
            module: ts.ModuleKind.ESNext,
          },
        }).outputText,
      };
    return next(url, ctx);
  },
});
const { mongoClient } = await import("../src/lib/mongodb.mjs");
try {
  const { requestArtifact, changeOperation } =
    await import("../src/server/artifacts.ts");
  const { history, notices } = await import("../src/server/community.ts");
  const { listings } = await import("../src/server/store.ts");
  const { late } = await import("../src/features/sharing/flow.ts");
  for (const type of ["emprestimo", "aluguer", "doacao"]) {
    const id = type;
    await listings.insertOne({
      _id: id,
      deleted: false,
      item: {
        type,
        ownerId: "a",
        title: type,
        status: "ativo",
        condition: "Teste",
        ...(type === "aluguer" && { pricePerDay: 12, priceUnit: "mes" }),
      },
      operations: [],
    });
    const request = async (user) =>
      (
        await requestArtifact(user, user, {
          id,
          start: "2099-01-01",
          end: "2099-01-02",
        })
      ).id;
    let opId = await request("b");
    const act = (user, action, extra = {}) =>
      changeOperation(user, { id, opId, action, ...extra });
    const state = async () => (await history("b", opId))[0];
    const available = async (status) =>
      assert.equal((await listings.findOne({ _id: id })).item.status, status);
    await assert.rejects(request("a"));
    await assert.rejects(request("b"));
    await assert.rejects(act("c", "aceitar"));
    await assert.rejects(act("b", "aceitar"));
    await assert.rejects(act("a", "cancelar", { comment: "x" }));
    await assert.rejects(act("b", "cancelar"));
    await act("b", "cancelar", { comment: "motivo" });
    assert.equal((await state()).events.at(-1).reason, "motivo");
    await assert.rejects(act("a", "aceitar"));
    opId = await request("b");
    await act("a", "recusar");
    for (const user of ["a", "b"]) {
      opId = await request("b");
      const other = await request("c");
      await act("a", "aceitar");
      await act(user, "cancelar", { comment: "motivo" });
      await available("ativo");
      assert.equal((await history("c", other))[0].status, "recusado");
    }
    opId = await request("b");
    const competing = await request("c");
    const results = await Promise.allSettled([
      act("a", "aceitar"),
      act("a", "aceitar", { opId: competing }),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    if (results[1].status === "fulfilled") {
      await act("a", "cancelar", { opId: competing, comment: "teste" });
      opId = await request("b");
      await act("a", "aceitar");
    }
    await available("indisponivel");
    assert.equal((await history("c", opId)).length, 0);
    await listings.updateOne(
      { _id: id, "operations.id": opId },
      { $unset: { "operations.$.events": "" } },
    );
    assert.equal((await state()).status, "aceite");
    await assert.rejects(act("b", "receber"));
    await assert.rejects(act("b", "entregar"));
    await act("a", "entregar");
    await assert.rejects(act("a", "receber"));
    await assert.rejects(act("b", "cancelar", { comment: "x" }));
    await assert.rejects(act("a", "avaliar", { rating: 4 }));
    await act("b", "problema", { category: "Entrega", comment: "teste" });
    await act("b", "receber");
    await assert.rejects(act("b", "receber"));
    if (type !== "doacao") {
      assert(late(await state(), "2099-01-03T00:00:00Z"));
      await assert.rejects(act("a", "devolver"));
      await listings.updateOne(
        { _id: id, "operations.id": opId },
        { $set: { "operations.$.end": "2020-06-01" } },
      );
      for (const participant of ["a", "b"])
        assert(
          (await notices(participant)).items.some(
            (n) => n.id === "atraso" + opId,
          ),
        );
      await act("b", "devolver");
      await assert.rejects(act("b", "confirmar"));
      await act("a", "confirmar");
      await available("ativo");
    } else await available("concluido");
    await assert.rejects(act("b", "devolver"));
    await assert.rejects(act("a", "confirmar"));
    await act("a", "avaliar", { rating: 4 });
    await assert.rejects(act("a", "avaliar", { rating: 5 }));
    await act("b", "avaliar", { rating: 5, artifactRating: 4 });
    const row = await state();
    assert.equal(row.status, "concluido");
    assert.equal(row.reviews.length, 2);
    assert.equal(row.incidents.length, 1);
    assert(
      (await notices("a")).items.some((n) => n.href === "/partilhas/" + opId),
    );
    const { artifactDetail } = await import("../src/server/catalog.ts");
    const detail = await artifactDetail(id);
    assert.deepEqual(
      detail.reviews.map((r) => r.artifactRating),
      [4],
    );
    console.log(type, "OK");
  }
  const { manageGroup, markSeen, inbox, readThread, openThread, sendMessage } =
    await import("../src/server/community.ts");
  const { profiles, threads, groups } = await import("../src/server/store.ts");
  const { id } = await manageGroup("admin", { action: "criar", name: "Teste" });
  const change = (user, action, target) =>
    manageGroup(user, { action, id, target });
  await profiles.insertOne({ _id: "admin", following: ["member", "peer"] });
  await assert.rejects(change("admin", "adicionar", "member"));
  for (const target of ["member", "peer"]) {
    await profiles.insertOne({ _id: target, following: ["admin"] });
    await change("admin", "adicionar", target);
  }
  await assert.rejects(change("admin", "adicionar", "member"));
  await assert.rejects(change("member", "remover", "peer"));
  await assert.rejects(change("member", "adicionar", "x"));
  const { groupData } = await import("../src/server/community.ts");
  const {
    artifactDetail,
    searchCatalog,
    readCatalogFilters,
    artifactsByOwner,
    relatedArtifacts,
  } = await import("../src/server/catalog.ts");
  const privateItem = {
    id: "exclusive",
    ownerId: "admin",
    groupId: id,
    title: "Reservado",
    type: "doacao",
    photo: "/api/media/test",
    status: "ativo",
    category: "Exclusivo",
    city: "Local privado",
  };
  await listings.insertOne({
    _id: privateItem.id,
    item: privateItem,
    created: new Date().toISOString(),
    deleted: false,
    operations: [],
  });
  assert.equal(
    (await groupData("member", id)).groups[0].artifacts[0].id,
    privateItem.id,
  );
  await assert.rejects(groupData("outside", id));
  assert.equal(await artifactDetail(privateItem.id, "outside"), undefined);
  assert(await artifactDetail(privateItem.id, "member"));
  for (const viewer of [undefined, "outside", "admin", "member"]) {
    const result = await searchCatalog(viewer, readCatalogFilters({}));
    assert.equal(result.total, 3);
    assert(!result.categories.includes(privateItem.category));
    assert(!result.cities.includes(privateItem.city));
    assert.equal(
      (await searchCatalog(viewer, readCatalogFilters({ q: "Reservado" })))
        .total,
      0,
    );
    assert.equal((await artifactsByOwner("admin", viewer)).length, 0);
    assert(
      !(await relatedArtifacts({ id: "doacao", type: "doacao" }, viewer)).some(
        (i) => i.id === privateItem.id,
      ),
    );
  }
  const request = await requestArtifact("member", "Membro", {
    id: privateItem.id,
    start: "",
    end: "",
  });
  const { lisbonDay } = await import("../src/features/sharing/flow.ts");
  assert.equal(lisbonDay("2026-07-14T23:15:00Z"), "2026-07-15");
  assert.equal(lisbonDay("2026-01-14T23:15:00Z"), "2026-01-14");
  const { status: ignored, ...legacyItem } = privateItem;
  assert.equal(ignored, "ativo");
  const insert = async (key) =>
    listings.insertOne({
      _id: key,
      item: { ...legacyItem, id: key, type: "emprestimo" },
      created: new Date().toISOString(),
      deleted: false,
      operations: [],
    });
  const ask = (key) =>
    requestArtifact("member", "Membro", {
      id: key,
      start: "2099-01-01",
      end: "2099-01-02",
    });
  await insert("expired");
  const expired = await ask("expired");
  await listings.updateOne(
    { _id: "expired" },
    {
      $set: {
        "operations.0.start": "2020-01-01",
        "operations.0.end": "2020-01-02",
      },
    },
  );
  await assert.rejects(
    changeOperation("admin", {
      id: "expired",
      opId: expired.id,
      action: "aceitar",
    }),
    { status: 400 },
  );
  await insert("active");
  const active = await ask("active");
  const step = (user, action, extra = {}) =>
    changeOperation(user, { id: "active", opId: active.id, action, ...extra });
  await step("admin", "aceitar");
  await step("admin", "entregar");
  const group = (await openThread("member", { group: id })).id;
  await threads.insertOne({
    _id: "private",
    members: ["admin", "member"],
    updated: new Date().toISOString(),
  });
  const send = async (author, thread = group) =>
    sendMessage(author, "Mesmo nome", {
      id: thread,
      text: "Olá",
      nonce: crypto.randomUUID(),
    });
  await send("admin");
  await send("peer");
  await send("member");
  await send("admin", "private");
  const feed = () => notices("member");
  assert.equal((await feed()).messageCount, 3);
  const conversation = (await inbox("member")).find((c) => c.id === group);
  assert(conversation.unread);
  const log = conversation.days[0].messages;
  assert.deepEqual(log.map((m) => m.author?.id).sort(), [
    "admin",
    "peer",
    undefined,
  ]);
  assert(log.every((m) => m.text === "Olá"));
  const notice = (await feed()).items.find((n) => n.href.endsWith("private"));
  await assert.rejects(markSeen("peer", { id: notice.id }));
  await markSeen("member", { id: notice.id });
  assert.equal((await feed()).unread, (await feed()).items.length - 1);
  assert((await feed()).items.find((n) => n.id === notice.id).read);
  await markSeen("member", { all: true });
  assert.equal((await feed()).unread, 0);
  assert.equal((await readThread("member", "private")).messageCount, 2);
  const { messages, db } = await import("../src/server/store.ts");
  const at = "2099-06-01T10:00:00.000Z";
  for (const key of ["same-a", "same-b"])
    await messages.insertOne({
      _id: key,
      thread: "private",
      author: "admin",
      name: "Admin",
      at,
      text: key,
    });
  assert.equal(
    (await readThread("member", "private", "same-a")).messageCount,
    3,
  );
  assert((await inbox("member")).find((t) => t.id === "private").unread);
  assert.equal(
    (await readThread("member", "private", "same-b")).messageCount,
    2,
  );
  assert.equal(
    (await readThread("member", "private", "same-a")).messageCount,
    2,
  );
  await db
    .collection("conversationReads")
    .updateOne({ _id: "member:private" }, { $unset: { lastId: "" } });
  assert.equal(
    (await readThread("member", "private", "same-a")).messageCount,
    2,
  );
  await insert("race");
  const [removed, racing] = await Promise.allSettled([
    change("admin", "remover", "member"),
    ask("race"),
  ]);
  assert.equal(removed.status, "fulfilled");
  if (racing.status === "fulfilled")
    assert.equal(
      (await history("member", racing.value.id))[0].status,
      "cancelado",
    );
  assert.equal((await history("member", request.id))[0].status, "cancelado");
  assert.equal((await history("member", expired.id))[0].status, "cancelado");
  await assert.rejects(
    changeOperation("admin", {
      id: privateItem.id,
      opId: request.id,
      action: "aceitar",
    }),
  );

  assert.equal((await feed()).messageCount, 0);
  await assert.rejects(groupData("member", id));
  assert.equal(await artifactDetail(privateItem.id, "member"), undefined);
  assert(await artifactDetail(privateItem.id, "admin"));
  assert.equal((await history("member", request.id)).length, 1);
  assert.equal((await history("outside", request.id)).length, 0);
  await assert.rejects(readThread("member", group));
  await assert.rejects(send("member"));
  await listings.insertOne({
    _id: "recover",
    item: { ...privateItem, id: "recover" },
    deleted: false,
    operations: [
      {
        ...(await listings.findOne({ _id: "exclusive" })).operations[0],
        id: "retry",
        status: "pendente",
        events: [],
      },
    ],
  });
  await groups.updateOne(
    { _id: id },
    {
      $set: {
        departure: {
          token: crypto.randomUUID(),
          at: new Date().toISOString(),
          actor: "admin",
        },
      },
    },
  );
  await Promise.all([groupData("admin", id), groupData("peer", id)]);
  const recovered = (await history("member", "retry"))[0];
  assert.equal(recovered.status, "cancelado");
  assert.equal(recovered.events.length, 1);
  await change("admin", "sair");
  assert.equal((await groups.findOne({ _id: id })).admin, "peer");
  await assert.rejects(
    requestArtifact("peer", "Peer", { id: privateItem.id, start: "", end: "" }),
    { status: 409 },
  );
  await assert.rejects(change("peer", "sair"), { status: 409 });
  assert.equal((await listings.findOne({ _id: "active" })).deleted, false);
  assert(await threads.findOne({ _id: group }));
  await step("member", "receber");
  await step("member", "devolver");
  await step("admin", "confirmar");
  await step("member", "avaliar", { rating: 4, artifactRating: 5 });
  assert.equal((await artifactDetail("active", "peer")).reviews.length, 1);
  await change("peer", "sair");
  assert.equal((await groups.findOne({ _id: id })).members.length, 0);
  assert.equal((await listings.findOne({ _id: "active" })).item.groupId, id);
  assert.equal(await artifactDetail("active", "outside"), undefined);
  await listings.updateOne(
    { _id: "active" },
    { $unset: { "item.groupId": "" } },
  );
  assert.equal((await artifactDetail("active")).reviews.length, 0);
  await listings.updateOne(
    { _id: "active" },
    { $set: { "item.groupId": "another" } },
  );
  assert.equal((await artifactDetail("active", "admin")).reviews.length, 0);
  await listings.updateOne(
    { _id: "active" },
    { $unset: { "item.groupId": "", "operations.0.audience": "" } },
  );
  assert.equal((await artifactDetail("active")).reviews.length, 0);
  assert.equal((await history("member", active.id))[0].reviews.length, 1);
  console.log("Encerramento, audiência, cursor, datas e compatibilidade OK");

  await profiles.updateOne(
    { _id: "a" },
    { $set: { seen: new Date().toISOString() } },
    { upsert: true },
  );
  assert.equal((await notices("a")).unread, 0);
  const events = (await notices("b")).items;
  const alert = events.find(
    (n) =>
      n.kind === "entrega" &&
      events.some((e) => e.href === n.href && e.kind === "avaliacao"),
  );
  assert(alert);
  await markSeen("b", { id: alert.id });
  assert(
    (await notices("b")).items.some(
      (n) => n.href === alert.href && n.id !== alert.id && !n.read,
    ),
  );
  console.log("Grupos, alertas, mensagens e permissões OK");
} finally {
  await mongoClient.close();
}
