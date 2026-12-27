import {
  labels,
  late,
  locked,
  lisbonDay,
  openDispute,
  disputes,
} from "../features/sharing/flow";
import { z } from "zod";
import { MongoServerError } from "mongodb";
import { createHash } from "node:crypto";
import {
  type Group,
  db,
  communityIdentity,
  profiles,
  groups,
  listings,
  threads,
  messages,
  canReadThread,
  memberThreads,
  visibleFilter,
  iso,
} from "./store";
import { Problem, requireThat } from "./errors";
import { ownedPhotos } from "./media";
import { profileSchema } from "@/src/utils/profile";
import type {
  Conversation,
  MessageDay,
} from "@/src/features/messages/messages";

export async function account(user: string, email: string, input: unknown) {
  const { data, photo } = z
    .object({ data: profileSchema, photo: z.string().optional() })
    .parse(input);
  requireThat(data.email === email, "O email pertence à tua conta de acesso.");
  if (photo)
    requireThat(await ownedPhotos([photo], user), "Fotografia inválida.");
  await profiles.createIndex({ username: 1 }, { unique: true, sparse: true });
  try {
    await profiles.updateOne(
      { _id: user },
      {
        $set: {
          name: data.name,
          username: data.username,
          bio: data.bio,
          location: data.location,
          ...(photo && { avatar: photo }),
        },
      },
      { upsert: true },
    );
  } catch (e) {
    if (e instanceof MongoServerError && e.code === 11000)
      throw new Problem(409, "Nome de utilizador em uso.");
    throw e;
  }
  return {};
}
export async function follow(user: string, input: unknown) {
  const { id, enabled } = z
    .object({ id: z.string(), enabled: z.boolean() })
    .parse(input);
  requireThat(
    id !== user && (await communityIdentity(id)),
    "Perfil indisponível.",
  );
  await profiles.updateOne(
    { _id: user },
    enabled ? { $addToSet: { following: id } } : { $pull: { following: id } },
    { upsert: true },
  );
  return {};
}
export async function favorite(user: string, input: unknown) {
  const { id, enabled } = z
    .object({ id: z.string(), enabled: z.boolean() })
    .parse(input);
  requireThat(
    !enabled ||
      (await listings.findOne(
        { ...(await visibleFilter(user)), _id: id },
        { projection: { _id: 1 } },
      )),
    "Artefacto indisponível.",
    404,
  );
  await profiles.updateOne(
    { _id: user },
    enabled ? { $addToSet: { favorites: id } } : { $pull: { favorites: id } },
    { upsert: true },
  );
  return {};
}
export async function groupData(user: string, id?: string) {
  const docs = await groups
    .find({ members: user, ...(id !== undefined && { _id: id }) })
    .sort({ name: 1 })
    .toArray();
  requireThat(id === undefined || docs.length, "Grupo indisponível.", 404);
  for (const g of docs) if (g.departure) await finishDeparture(g);
  const following = docs.some((g) => g.admin === user)
    ? (await profiles.findOne({ _id: user }, { projection: { following: 1 } }))
        ?.following || []
    : [];
  const [mutual, shared] = await Promise.all([
    profiles.distinct("_id", { _id: { $in: following }, following: user }),
    listings
      .find(
        { deleted: false, "item.groupId": { $in: docs.map((g) => g._id) } },
        {
          projection: {
            "item.groupId": 1,
            "item.title": 1,
            "item.ownerId": 1,
            "item.type": 1,
            "item.pricePerDay": 1,
            "item.priceUnit": 1,
            "item.status": 1,
            "item.photo": 1,
          },
        },
      )
      .sort({ created: -1 })
      .toArray(),
  ]);
  const ids = new Set([
    ...mutual,
    ...docs.flatMap((g) => g.members),
    ...shared.map((d) => d.item.ownerId),
  ]);
  const people = new Map(
    await Promise.all(
      [...ids].map(async (id) => {
        const profile = await communityIdentity(id);
        return [
          id,
          {
            id,
            name: profile?.name || "Utilizador",
            avatar: profile?.avatar || "",
            username: profile?.username || "",
          },
        ] as const;
      }),
    ),
  );
  return {
    user,
    contacts: mutual.flatMap((id) => {
      const p = people.get(id);
      return p?.username ? [p] : [];
    }),
    groups: docs.map((g) => ({
      id: g._id,
      name: g.name,
      admin: g.admin,
      members: g.members.map((id) => people.get(id)!),
      artifacts: shared
        .filter((d) => d.item.groupId === g._id)
        .map(({ _id, item }) => ({
          id: _id,
          title: item.title,
          photo: item.photo,
          type: item.type,
          pricePerDay: item.pricePerDay,
          priceUnit: item.priceUnit,
          status: item.status,
          owner: people.get(item.ownerId)?.name || "Utilizador",
        })),
    })),
  };
}
// Standalone MongoDB: commit membership and the recovery marker together.
// Fence even listings without requests so stale request writes cannot win.
async function finishDeparture(group: Group) {
  const change = group.departure;
  if (!change) return;
  const guard = { _id: group._id, "departure.token": change.token };
  const docs = listings.find(
    { "item.groupId": group._id, membershipRevision: { $ne: change.token } },
    { projection: { _id: 1 } },
  );
  for await (const { _id } of docs) {
    for (;;) {
      const row = await listings.findOne({
        _id,
        "item.groupId": group._id,
        membershipRevision: { $ne: change.token },
      });
      if (!row) break;
      if (!(await groups.findOne(guard, { projection: { _id: 1 } }))) return;
      const operations = row.operations.map((op) => {
        if (
          op.status !== "pendente" ||
          (group.members.includes(row.item.ownerId) &&
            group.members.includes(op.borrower))
        )
          return op;
        const event = {
          status: "cancelado" as const,
          actor: change.actor,
          at: change.at,
          reason: "Um participante deixou de pertencer ao grupo.",
        };
        return {
          ...op,
          status: event.status,
          updated: change.at,
          events: [...(op.events ?? []), event],
        };
      });
      const result = await listings.updateOne(
        {
          _id,
          item: row.item,
          operations: row.operations,
          membershipRevision: row.membershipRevision ?? { $exists: false },
        },
        { $set: { operations, membershipRevision: change.token } },
      );
      if (result.matchedCount) break;
    }
  }
  await groups.updateOne(guard, { $unset: { departure: "" } });
}
export async function manageGroup(user: string, input: unknown) {
  const { action, id, target, name } = z
    .object({
      action: z.enum(["criar", "adicionar", "remover", "sair"]),
      id: z.string().optional(),
      target: z.string().optional(),
      name: z.string().trim().min(1).max(80).optional(),
    })
    .parse(input);
  if (action === "criar") {
    requireThat(name, "Indica o nome do grupo.");
    const key = crypto.randomUUID();
    await groups.insertOne({ _id: key, name, admin: user, members: [user] });
    return { id: key };
  }
  requireThat(id, "Grupo inválido.");
  const group = await groups.findOne({ _id: id, members: user });
  requireThat(group, "Grupo indisponível.", 404);
  if (group.departure) await finishDeparture(group);
  const guard = {
    _id: id,
    admin: group.admin,
    members: group.members,
    revision: group.revision ?? { $exists: false },
    departure: { $exists: false },
  };
  const conflict =
    "A lista de membros mudou. Atualiza o grupo e tenta novamente.";
  const leaving = action === "sair" ? user : target;
  requireThat(
    leaving &&
      (action === "sair" || (group.admin === user && leaving !== user)),
    "Apenas o administrador pode gerir os outros membros.",
    403,
  );
  if (action === "adicionar") {
    requireThat(!group.members.includes(leaving), conflict, 409);
    requireThat(
      (await profiles.countDocuments({
        $or: [
          { _id: user, following: leaving },
          { _id: leaving, following: user },
        ],
      })) === 2,
      "Só podes adicionar pessoas que também te seguem.",
    );
    requireThat(
      (
        await groups.updateOne(guard, {
          $set: { revision: crypto.randomUUID() },
          $addToSet: { members: leaving },
        })
      ).modifiedCount,
      conflict,
      409,
    );
  } else {
    requireThat(group.members.includes(leaving), conflict, 409);
    const members = group.members.filter((m) => m !== leaving);
    if (!members.length) {
      // A sole member cannot create or accept a bilateral request.
      requireThat(
        !(await listings.findOne(
          { "item.groupId": id, "operations.status": { $in: locked } },
          { projection: { _id: 1 } },
        )),
        "Conclui ou cancela as operações em aberto antes de encerrar o grupo.",
        409,
      );
      requireThat(
        (await groups.updateOne(guard, { $set: { members, closedAt: iso() } }))
          .modifiedCount,
        conflict,
        409,
      );
    } else {
      const updated = await groups.findOneAndUpdate(
        guard,
        {
          $set: {
            members,
            revision: crypto.randomUUID(),
            admin: leaving === group.admin ? members[0] : group.admin,
            departure: { actor: user, token: crypto.randomUUID(), at: iso() },
          },
        },
        { returnDocument: "after" },
      );
      requireThat(updated, conflict, 409);
      await finishDeparture(updated);
    }
  }
  return {};
}
export async function openThread(user: string, input: unknown) {
  const { listing, group, person, opId } = z
    .object({
      listing: z.string().optional(),
      opId: z.string().optional(),
      group: z.string().optional(),
      person: z.string().optional(),
    })
    .parse(input);
  let members: string[] = [];
  let key: string;
  if (group) {
    requireThat(
      await groups.findOne({ _id: group, members: user }),
      "Grupo indisponível.",
      404,
    );
    key = "grupo-" + group;
  } else {
    const doc = listing
      ? await listings.findOne({ ...(await visibleFilter(user)), _id: listing })
      : null;
    const ownerStarting =
      doc &&
      doc.item.ownerId === user &&
      opId &&
      doc.operations.some((o) => o.id === opId && o.borrower === person);
    const target = listing && !ownerStarting ? doc?.item.ownerId : person;
    requireThat(
      target && target !== user && (await communityIdentity(target)),
      "Participante indisponível.",
      404,
    );
    members = [user, target].sort();
    key = createHash("sha256")
      .update(JSON.stringify([members, listing || ""]))
      .digest("hex");
  }
  await threads.updateOne(
    { _id: key },
    {
      $setOnInsert: {
        members,
        ...(listing && { listing }),
        ...(group && { group }),
        updated: iso(),
      },
    },
    { upsert: true },
  );
  return { id: key };
}
let messageIndex: Promise<string> | undefined;
export async function sendMessage(user: string, name: string, input: unknown) {
  const { id, text, nonce } = z
    .object({
      id: z.string(),
      text: z.string().trim().min(1).max(3000),
      nonce: z.uuid(),
    })
    .parse(input);
  requireThat(await canReadThread(id, user), "Conversa indisponível.", 404);
  await (messageIndex ??= messages
    .createIndex({ thread: 1, at: 1, author: 1 })
    .catch((error) => {
      messageIndex = undefined;
      throw error;
    }));
  const at = iso();
  await messages.updateOne(
    { _id: user + ":" + nonce },
    { $setOnInsert: { thread: id, author: user, name, text, at } },
    { upsert: true },
  );
  await threads.updateOne({ _id: id }, { $max: { updated: at } });
  return {};
}
const reads = db.collection<{ _id: string; at: string; lastId?: string }>(
  "conversationReads",
);
export async function readThread(user: string, id: string, lastId?: string) {
  requireThat(await canReadThread(id, user), "Conversa indisponível.", 404);
  const last = await messages
    .find({ thread: id, ...(lastId && { _id: lastId }) })
    .sort({ at: -1, _id: -1 })
    .limit(1)
    .next();
  if (last)
    await reads.updateOne(
      { _id: user + ":" + id },
      [
        {
          $replaceWith: {
            $cond: [
              {
                $or: [
                  { $gt: [last.at, { $ifNull: ["$at", ""] }] },
                  {
                    $and: [
                      { $eq: ["$at", last.at] },
                      {
                        $and: [
                          { $eq: [{ $type: "$lastId" }, "string"] },
                          { $gt: [{ $literal: last._id }, "$lastId"] },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                $mergeObjects: [
                  "$$ROOT",
                  { $literal: { at: last.at, lastId: last._id } },
                ],
              },
              "$$ROOT",
            ],
          },
        },
      ],
      { upsert: true },
    );
  return { messageCount: await unreadMessages(user) };
}
async function unreadMessages(user: string, list?: string[]) {
  const ids = list ?? (await memberThreads(user)).map((t) => t._id);
  if (!ids.length) return 0;
  const marks = await reads
    .find({ _id: { $in: ids.map((id) => user + ":" + id) } })
    .toArray();
  const cursors = new Map(marks.map((m) => [m._id, m]));
  return messages.countDocuments({
    author: { $ne: user },
    $or: ids.flatMap((thread) => {
      const mark = cursors.get(user + ":" + thread);
      return [
        { thread, at: { $gt: mark?.at || "" } },
        ...(mark?.lastId
          ? [{ thread, at: mark.at, _id: { $gt: mark.lastId } }]
          : []),
      ];
    }),
  });
}
export async function inbox(user: string): Promise<Conversation[]> {
  const list = await memberThreads(user),
    filter = await visibleFilter(user);
  const conversations = await Promise.all(
    list.map(async (t): Promise<Conversation | null> => {
      const group = t.group
        ? await groups.findOne({ _id: t.group, members: user })
        : null;
      if (t.group && !group) return null;
      const peer = group
        ? undefined
        : await communityIdentity(t.members.find((id) => id !== user) || "");
      const doc = t.listing
        ? await listings.findOne({ ...filter, _id: t.listing })
        : null;
      const log = await messages
        .find({ thread: t._id })
        .sort({ at: 1, _id: 1 })
        .toArray();
      const seen = await reads.findOne({ _id: user + ":" + t._id });
      const authors = new Map(
        await Promise.all(
          [
            ...new Set(
              group ? log.map((m) => m.author).filter((id) => id !== user) : [],
            ),
          ].map(async (id) => [id, await communityIdentity(id)] as const),
        ),
      );
      const dayMap = new Map<string, MessageDay>();
      for (const m of log) {
        const label = new Date(m.at).toLocaleDateString("pt-PT", {
          dateStyle: "long",
          timeZone: "Europe/Lisbon",
        });
        const day = dayMap.get(label) || { label, messages: [] };
        const author = authors.get(m.author);
        day.messages.push({
          id: m._id,
          from: m.author === user ? "me" : "them",
          text: m.text,
          ...(group &&
            m.author !== user && {
              author: {
                id: m.author,
                name: author?.name || m.name || "Utilizador",
                avatar: author?.avatar || "",
              },
            }),
          time: clock(m.at),
        });
        dayMap.set(label, day);
      }
      const operation = doc?.operations
        .filter((o) => t.members.includes(o.borrower))
        .at(-1);
      return {
        id: t._id,
        group: !!group,
        groupId: group?._id,
        participant: {
          id: peer?.id || "",
          name: group?.name || peer?.name || "Utilizador",
          avatar: peer?.avatar || "",
        },
        object: doc?.item,
        updatedAt: clock(t.updated),
        unread: log.some(
          (m) =>
            m.author !== user &&
            (!seen ||
              m.at > seen.at ||
              (m.at === seen.at && seen.lastId && m._id > seen.lastId)),
        ),
        days: [...dayMap.values()],
        ...(operation && {
          request: {
            status: operation.status,
            period: [operation.start, operation.end]
              .filter(Boolean)
              .join(" – "),
            explanation: "Consultar nas minhas partilhas.",
          },
        }),
      };
    }),
  );
  return conversations.filter((conversation) => conversation !== null);
}
function clock(at: string) {
  return new Date(at).toLocaleTimeString("pt-PT", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Lisbon",
  });
}
export async function history(user: string, id?: string) {
  const docs = await listings
    .find({
      ...(id && { "operations.id": id }),
      $or: [{ "item.ownerId": user }, { "operations.borrower": user }],
    })
    .toArray();
  return docs
    .flatMap((d) =>
      d.operations
        .filter(
          (o) =>
            (!id || o.id === id) &&
            (d.item.ownerId === user || o.borrower === user),
        )
        .map((o) => ({ ...o, listing: d._id, owner: d.item.ownerId })),
    )
    .sort((a, b) => b.updated.localeCompare(a.updated));
}
export async function sharingRows(user: string, id?: string) {
  const rows = await history(user, id);
  const items = await listings
    .find(
      {
        ...(await visibleFilter(user)),
        _id: { $in: rows.map((o) => o.listing) },
      },
      { projection: { "item.photo": 1 } },
    )
    .toArray();
  const photos = new Map(items.map((d) => [d._id, d.item.photo]));
  const now = iso();
  return Promise.all(
    rows.map(async (o) => {
      const thread = id
        ? await threads.findOne({
            listing: o.listing,
            members: { $all: [o.owner, o.borrower], $size: 2 },
          })
        : null;
      const [owner, borrower] = await Promise.all([
        communityIdentity(o.owner),
        communityIdentity(o.borrower),
      ]);
      return {
        ...o,
        today: lisbonDay(now),
        ownerAvatar: owner?.avatar,
        borrowerAvatar: borrower?.avatar,
        photo: photos.get(o.listing),
        thread: thread?._id,
        overdue: late(o, now),
        ownerName: owner?.name || "Proprietário",
        name: borrower?.name || o.name,
      };
    }),
  );
}
const noticeLabels = {
  ...labels,
  pendente: "Novo pedido de partilha",
  aceite: "Pedido aceite",
  recusado: "Pedido recusado",
  cancelado: "Partilha cancelada",
  entrega: "Entrega registada",
  curso: "Receção confirmada · em curso",
  devolucao: "Devolução registada",
  avaliacao: "Nova avaliação",
  incidente: "Incidente registado",
};
export type Notice = {
  kind?: keyof typeof labels | "atraso" | "grupo" | "mensagem";
  read?: boolean;
  id: string;
  text: string;
  href: string;
  at: string;
};
export async function notices(user: string) {
  const profile = await profiles.findOne({ _id: user });
  const ops = await history(user),
    now = iso(),
    all: Notice[] = [];
  for (const o of ops) {
    const href = "/partilhas/" + o.id;
    if (profile?.preferences?.requests !== false) {
      const events = o.events?.length
        ? o.events
        : [
            {
              status: o.status,
              at: o.updated,
              actor: o.status === "pendente" ? o.borrower : o.owner,
            },
          ];
      events.forEach((event, i) => {
        if (
          event.actor === user ||
          event.status === "recebido" ||
          event.status === "devolvido"
        )
          return;
        const category =
          event.status === "incidente"
            ? o.incidents.find(
                (i) => i.at === event.at && i.author === event.actor,
              )?.category
            : undefined;
        all.push({
          id: "op:" + o.id + ":" + event.status + ":" + event.at + ":" + i,
          kind: event.status,
          text:
            o.terms.title +
            " · " +
            (category && Object.hasOwn(disputes, category)
              ? category
              : event.status === "concluido" &&
                  events[i - 1]?.at === event.at &&
                  ["recebido", "devolvido"].includes(events[i - 1].status)
                ? labels[events[i - 1].status] + " · Partilha concluída"
                : noticeLabels[event.status]),
          href,
          at: event.at,
        });
      });
    }
    if (late(o, now)) {
      const dispute = openDispute(o, "Devolução contestada");
      const midnight = new Date(o.end + "T00:00:00Z");
      midnight.setUTCDate(midnight.getUTCDate() + 1);
      const hour = Number(
        new Intl.DateTimeFormat("pt-PT", {
          timeZone: "Europe/Lisbon",
          hour: "2-digit",
          hourCycle: "h23",
        })
          .format(midnight)
          .slice(0, 2),
      );
      midnight.setUTCHours(-hour);
      all.push({
        id: "atraso" + o.id + (dispute ? ":" + dispute.at : ""),
        kind: "atraso",
        text: "Devolução em atraso · " + o.terms.title,
        href,
        at: [
          midnight.toISOString(),
          dispute?.at ?? "",
          o.events?.find((e) => e.status === "curso")?.at || "",
        ]
          .sort()
          .pop()!,
      });
    }
  }
  const memberGroups = await groups.distinct("_id", { members: user });
  const published = await listings
    .find({
      deleted: false,
      "item.groupId": { $in: memberGroups },
      "item.ownerId": { $ne: user },
    })
    .project<{ _id: string; created: string; item: { title: string } }>({
      "item.title": 1,
      created: 1,
    })
    .sort({ created: -1 })
    .limit(100)
    .toArray();
  for (const d of published)
    all.push({
      id: "grupo:" + d._id + ":" + d.created,
      kind: "grupo",
      text: "Novo artefacto no grupo · " + d.item.title,
      at: d.created,
      href: "/artefacto/" + d._id,
    });
  const conversations = await memberThreads(user);
  if (profile?.preferences?.messages !== false) {
    const incoming = await messages
      .find({
        thread: { $in: conversations.map((t) => t._id) },
        author: { $ne: user },
      })
      .project<{ _id: string; at: string; thread: string; name: string }>({
        thread: 1,
        name: 1,
        at: 1,
      })
      .sort({ at: -1 })
      .limit(50)
      .toArray();
    for (const m of incoming)
      all.push({
        id: "msg:" + m._id,
        kind: "mensagem",
        text: "Mensagem de " + m.name,
        at: m.at,
        href: "/mensagens?conversa=" + m.thread,
      });
  }
  all.sort((a, b) => b.at.localeCompare(a.at));
  const ids = new Set(profile?.seenIds);
  const items = all.map((n) => ({
    ...n,
    read: ids.has(n.id) || n.at <= (profile?.seen || ""),
  }));
  return {
    items,
    unread: items.filter((n) => !n.read).length,
    messageCount: await unreadMessages(
      user,
      conversations.map((t) => t._id),
    ),
  };
}
export async function markSeen(user: string, input: unknown) {
  const data = z
    .union([
      z.object({ id: z.string().min(1) }).strict(),
      z.object({ at: z.iso.datetime() }).strict(),
      z.object({ all: z.literal(true) }).strict(),
    ])
    .parse(input);
  if ("id" in data) {
    const item = (await notices(user)).items.find((n) => n.id === data.id);
    requireThat(item, "Notificação indisponível.", 404);
    if (!item.read)
      await profiles.updateOne(
        { _id: user },
        { $addToSet: { seenIds: data.id } },
        { upsert: true },
      );
  } else {
    const now = iso(),
      at = "at" in data ? data.at : now;
    requireThat(at <= now, "Data inválida.");
    await profiles.updateOne(
      { _id: user },
      { $max: { seen: at } },
      { upsert: true },
    );
  }
  return {};
}
