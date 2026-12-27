import {
  categories,
  agreedDay,
  paymentAction,
  canReportNonpayment,
  locked,
  lisbonDay,
  reserved,
  transitions,
} from "../features/sharing/flow";
import { z } from "zod";
import { catalogSearchText } from "@/src/lib/search-text.mjs";
import { schema } from "@/src/features/catalog/fields";
import { priceUnits } from "@/src/utils/artifactDetails";
import { groups, listings, iso, type Operation, visibleFilter } from "./store";
import { ownedPhotos } from "./media";
import { requireThat } from "./errors";

export async function saveArtifact(user: string, input: unknown) {
  const { id, data, photos, groupId } = z
    .object({
      id: z.string(),
      data: schema,
      photos: z
        .array(z.string().regex(/^\/api\/media\/[\w-]+$/))
        .min(1)
        .max(16),
      groupId: z.string(),
    })
    .parse(input);
  requireThat(await ownedPhotos(photos, user), "Fotografia inválida.");
  if (groupId)
    requireThat(
      await groups.findOne({
        _id: groupId,
        members: user,
        departure: { $exists: false },
      }),
      "Grupo indisponível.",
      403,
    );
  const key = id || crypto.randomUUID();
  const unit = priceUnits.find((u) => u.id === data.priceUnit)!;
  const item = {
    id: key,
    ownerId: user,
    title: data.name,
    type: data.type,
    area: data.location,
    city: data.location,
    distance: "",
    description: data.description,
    category: data.category,
    state: data.condition,
    headline: "Sobre o artefacto",
    includes: "",
    photo: photos[0],
    extraPhotos: photos.slice(1),
    status:
      data.availability === "disponivel"
        ? ("ativo" as const)
        : ("indisponivel" as const),
    condition:
      data.type === "aluguer"
        ? "Preço " + unit.label.toLowerCase()
        : data.type === "emprestimo"
          ? data.loanPeriod || "Período a combinar"
          : "Pedir para receber",
    ...(groupId && { groupId }),
    ...(data.type === "emprestimo" && { loanPeriod: data.loanPeriod }),
    ...(data.type === "aluguer" && {
      pricePerDay: Number(data.price.replace(",", ".")),
      priceUnit: data.priceUnit,
    }),
  };
  if (!id)
    await listings.insertOne({
      _id: key,
      item,
      searchText: catalogSearchText(item),
      operations: [],
      created: iso(),
      deleted: false,
    });
  else {
    const result = await listings.updateOne(
      {
        _id: id,
        "item.ownerId": user,
        deleted: false,
        "item.status": { $ne: "concluido" },
        "operations.status": { $nin: locked },
      },
      { $set: { item, searchText: catalogSearchText(item) } },
    );
    requireThat(
      result.matchedCount,
      "Não é possível editar um anúncio com pedidos em curso.",
      409,
    );
  }
  return { id: key };
}
export async function manageArtifact(user: string, input: unknown) {
  const { id, action } = z
    .object({
      id: z.string(),
      action: z.enum(["ativo", "indisponivel", "remover"]),
    })
    .parse(input);
  const res = await listings.updateOne(
    {
      _id: id,
      "item.ownerId": user,
      deleted: false,
      "item.status": { $ne: "concluido" },
      "operations.status": { $nin: locked },
    },
    {
      $set:
        action === "remover" ? { deleted: true } : { "item.status": action },
    },
  );
  requireThat(
    res.matchedCount,
    "Resolve os pedidos em curso antes de alterar o anúncio.",
    409,
  );
  return {};
}
async function eligible(
  groupId: string | undefined,
  owner: string,
  borrower: string,
) {
  if (groupId)
    requireThat(
      await groups.findOne({
        _id: groupId,
        members: { $all: [owner, borrower] },
        departure: { $exists: false },
      }),
      "Os dois participantes têm de pertencer ao grupo. Se estiver em atualização, tenta novamente.",
      409,
    );
}
function checkDates(start: string, end: string, now: string) {
  const date = z.iso.date();
  requireThat(
    date.safeParse(start).success &&
      date.safeParse(end).success &&
      start >= lisbonDay(now) &&
      end >= start,
    "Indica um período válido, sem datas passadas.",
  );
}
export async function requestArtifact(
  user: string,
  name: string,
  input: unknown,
) {
  const { id, start, end } = z
    .object({ id: z.string(), start: z.string(), end: z.string() })
    .parse(input);
  const doc = await listings.findOne({
    ...(await visibleFilter(user)),
    _id: id,
  });
  requireThat(doc && doc.item.ownerId !== user, "Artefacto indisponível.", 404);
  await eligible(doc.item.groupId, doc.item.ownerId, user);
  const now = iso(),
    item = doc.item;
  if (item.type !== "doacao") checkDates(start, end, now);
  const op: Operation = {
    id: crypto.randomUUID(),
    audience: item.groupId ?? null,
    borrower: user,
    name,
    start: item.type === "doacao" ? "" : start,
    end: item.type === "doacao" ? "" : end,
    status: "pendente",
    created: now,
    updated: now,
    reviews: [],
    incidents: [],
    events: [{ status: "pendente", at: now, actor: user }],
    terms: {
      title: item.title,
      condition: item.condition,
      type: item.type,
      amount: item.pricePerDay,
      unit: item.priceUnit,
    },
  };
  const res = await listings.updateOne(
    {
      _id: id,
      deleted: false,
      item: doc.item,
      membershipRevision: doc.membershipRevision ?? { $exists: false },
      "item.status": { $in: ["ativo", null] },
      operations: {
        $not: {
          $elemMatch: {
            borrower: user,
            status: { $in: locked },
          },
        },
      },
    },
    { $push: { operations: op } },
  );
  requireThat(
    res.modifiedCount,
    "Já existe um pedido teu ou o artefacto deixou de estar disponível.",
    409,
  );
  return { id: op.id };
}
export async function changeOperation(user: string, input: unknown) {
  const {
    id,
    opId,
    action,
    category,
    rating,
    artifactRating,
    comment,
    confirmedDay,
  } = z
    .object({
      id: z.string(),
      opId: z.string(),
      action: z.enum([
        "aceitar",
        "recusar",
        "cancelar",
        "entregar",
        "receber",
        "devolver",
        "confirmar",
        "avaliar",
        "problema",
        "declararPagamento",
        "confirmarPagamento",
      ]),
      confirmedDay: z.string().optional(),
      category: z.enum(categories).default("Outro"),
      rating: z.number().int().min(1).max(5).optional(),
      artifactRating: z.number().int().min(1).max(5).optional(),
      comment: z.string().trim().max(600).default(""),
    })
    .parse(input);
  const doc = await listings.findOne({ _id: id, "operations.id": opId });
  const op = doc?.operations.find((o) => o.id === opId);
  requireThat(
    doc && op && (doc.item.ownerId === user || op.borrower === user),
    "Pedido inexistente.",
    404,
  );
  const owner = doc.item.ownerId === user,
    now = iso();
  // Compare the original array at write time, including competing requests.
  const operations = structuredClone(doc.operations);
  const target = operations.find((o) => o.id === opId);
  requireThat(target, "Pedido inexistente.", 404);
  function record(
    row: Operation,
    status: NonNullable<Operation["events"]>[number]["status"],
    reason?: string,
  ) {
    row.updated = now;
    (row.events ??= []).push({
      status,
      at: now,
      actor: user,
      ...(reason && { reason }),
    });
  }
  let availability = doc.item.status ?? "ativo";
  if (action === "declararPagamento" || action === "confirmarPagamento") {
    requireThat(
      paymentAction(op, owner) === action,
      "Não podes registar este pagamento neste estado.",
      403,
    );
    const declared = action === "declararPagamento";
    target.payment = declared ? "declarado" : "confirmado";
    record(target, declared ? "pagamentoDeclarado" : "pagamentoConfirmado");
  } else if (action === "avaliar") {
    requireThat(
      op.status === "concluido" && !op.reviews.some((r) => r.author === user),
      "Avaliação já enviada ou partilha por concluir.",
      409,
    );
    requireThat(rating && (owner || artifactRating), "Indica as avaliações.");
    target.reviews.push({
      author: user,
      recipient: owner ? op.borrower : doc.item.ownerId,
      rating,
      at: now,
      ...(!owner && { artifactRating, comment }),
    });
    record(target, "avaliacao");
  } else if (action === "problema") {
    requireThat(
      comment && (reserved.includes(op.status) || op.status === "concluido"),
      "Descreve o problema numa partilha aceite.",
    );
    requireThat(
      op.terms.type !== "doacao" ||
        !["Não devolução", "Devolução"].includes(category),
      "Categoria inválida para doações.",
    );
    if (category === "Falta de pagamento")
      requireThat(
        canReportNonpayment(op, owner),
        "Não podes comunicar falta de pagamento nesta partilha.",
        403,
      );
    target.incidents.push({ author: user, text: comment, category, at: now });
    record(target, "incidente");
  } else {
    const next = transitions(op, owner)[action];
    requireThat(
      next &&
        (!doc.deleted || (!!doc.item.groupId && reserved.includes(op.status))),
      "Ação indisponível neste estado ou para este participante.",
      403,
    );
    if (action === "cancelar")
      requireThat(comment, "Indica o motivo do cancelamento.");
    const occupied = operations.some(
      (o) => o.id !== opId && reserved.includes(o.status),
    );
    if (action === "aceitar") {
      await eligible(doc.item.groupId, user, op.borrower);
      if (op.terms.type !== "doacao") checkDates(op.start, op.end, iso());
      requireThat(
        availability === "ativo" && !occupied,
        "Artefacto indisponível.",
        409,
      );
      availability = "indisponivel";
      for (const row of operations) {
        if (row.id !== opId && row.status === "pendente") {
          row.status = "recusado";
          record(row, "recusado", "Outro pedido foi aceite.");
        }
      }
    }
    if (
      next === "concluido" ||
      (next === "cancelado" && op.status === "aceite")
    ) {
      availability =
        op.terms.type === "doacao" && next === "concluido"
          ? "concluido"
          : occupied
            ? "indisponivel"
            : "ativo";
    }
    const agreed = agreedDay(op, action);
    const today = lisbonDay(now);
    const outside = agreed && agreed !== today;
    if (outside)
      requireThat(
        confirmedDay === today && comment,
        "Confirma a data de hoje e justifica a diferença face à data acordada.",
      );
    const reason = outside || action === "cancelar" ? comment : undefined;
    // Include rentals already in progress when this field was introduced.
    if (op.terms.type === "aluguer" && agreed !== undefined)
      target.payment ??= "pendente";
    target.status = next;
    if (action === "receber") record(target, "recebido", reason);
    if (action === "confirmar") record(target, "devolvido", reason);
    record(
      target,
      next,
      action === "receber" || action === "confirmar" ? undefined : reason,
    );
  }
  const result = await listings.updateOne(
    {
      _id: id,
      deleted: doc.deleted,
      item: doc.item,
      operations: doc.operations,
      ...(action === "aceitar" && {
        membershipRevision: doc.membershipRevision ?? { $exists: false },
      }),
    },
    {
      $set: {
        operations,
        ...(availability && { "item.status": availability }),
      },
    },
  );
  requireThat(
    result.modifiedCount,
    "A partilha mudou. Atualiza a página e tenta novamente.",
    409,
  );
  return {};
}
