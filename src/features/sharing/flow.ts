import type { Operation } from "@/src/server/store";

export function rentalQuote(
  amount: number | undefined,
  unit: Operation["terms"]["unit"] = "dia",
  start: string,
  end: string,
) {
  if (!amount || !Number.isFinite(amount) || amount <= 0) return;
  // Calendar days in UTC avoid 23/25-hour intervals at Lisbon clock changes.
  const from = Date.parse(start + "T00:00:00Z");
  const to = Date.parse(end + "T00:00:00Z");
  if (
    !Number.isFinite(from) ||
    !Number.isFinite(to) ||
    to < from ||
    new Date(from).toISOString().slice(0, 10) !== start ||
    new Date(to).toISOString().slice(0, 10) !== end
  )
    return;
  const days = (to - from) / 86400000 + 1;
  const units = Math.ceil(days / { dia: 1, semana: 7, mes: 30 }[unit]);
  // Shift the decimal point before rounding (e.g. 1.005 € becomes 101 cents).
  const unitCents = Math.round(Number(amount + "e2"));
  const totalCents = unitCents * units;
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) return;
  return { unitCents, days, units, totalCents };
}

export function rentalDuration({
  days,
  units,
}: NonNullable<Operation["terms"]["rental"]>) {
  return (
    (days === 1 ? "1 dia" : days + " dias") +
    " · " +
    (units === 1 ? "1 unidade cobrada" : units + " unidades cobradas")
  );
}

export const labels = {
  pendente: "Pendente",
  aceite: "Aceite · a aguardar entrega",
  entrega: "Entrega por confirmar",
  curso: "Em curso",
  devolucao: "Devolução por confirmar",
  concluido: "Concluída",
  recusado: "Recusada",
  cancelado: "Cancelada",
  recebido: "Receção confirmada",
  devolvido: "Devolução confirmada",
  avaliacao: "Avaliação enviada",
  incidente: "Problema comunicado",
  antecipacaoPedida: "Devolução antecipada solicitada",
  antecipacaoAceite: "Devolução antecipada autorizada",
  antecipacaoRecusada: "Antecipação recusada",
  pagamentoDeclarado: "Pagamento declarado pelo solicitante",
  pagamentoConfirmado: "Recebimento confirmado pelo proprietário",
};
export const steps = {
  aceitar: "Aceitar",
  recusar: "Recusar",
  entregar: "Registar entrega",
  receber: "Confirmar receção",
  devolver: "Registar devolução",
  confirmar: "Confirmar devolução",
  cancelar: "Cancelar",
};
export const categories = [
  "Danos",
  "Não devolução",
  "Entrega",
  "Devolução",
  "Entrega contestada",
  "Devolução contestada",
  "Falta de pagamento",
  "Outro",
] as const;
export const reserved: Operation["status"][] = [
  "aceite",
  "entrega",
  "curso",
  "devolucao",
];
export const locked = [...reserved, "pendente" as const];
export function earlyReturn(o: Operation, today: string) {
  if (
    o.terms.type !== "aluguer" ||
    o.status !== "curso" ||
    !o.end ||
    today >= o.end
  )
    return;
  return (
    o.events?.findLast(
      (e) =>
        e.status === "antecipacaoPedida" ||
        e.status === "antecipacaoAceite" ||
        e.status === "antecipacaoRecusada",
    )?.status ?? "disponivel"
  );
}
export function transitions(
  o: Operation,
  owner: boolean,
  today: string,
): Partial<Record<keyof typeof steps, Operation["status"]>> {
  const gift = o.terms.type === "doacao";
  switch (o.status) {
    case "pendente":
      return owner
        ? { aceitar: "aceite", recusar: "recusado" }
        : { cancelar: "cancelado" };
    case "aceite":
      return owner
        ? { entregar: "entrega", cancelar: "cancelado" }
        : { cancelar: "cancelado" };
    case "entrega":
      return owner ? {} : { receber: gift ? "concluido" : "curso" };
    case "curso": {
      const early = earlyReturn(o, today);
      return !gift && !owner && (!early || early === "antecipacaoAceite")
        ? { devolver: "devolucao" }
        : {};
    }
    case "devolucao":
      return !gift && owner ? { confirmar: "concluido" } : {};
    default:
      return {};
  }
}
export function lisbonDay(now: string) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Lisbon" }).format(
    new Date(now),
  );
}
export function agreedDay(o: Operation, action: string) {
  if (o.terms.type === "doacao") return;
  if (action === "entregar" || action === "receber") return o.start;
  if (action === "devolver" || action === "confirmar") return o.end;
}

export const paymentLabels = {
  pendente: "Pagamento pendente",
  declarado: "Pagamento por confirmar",
  confirmado: "Pagamento confirmado",
  semRegisto: "Pagamento não registado",
};

export function paymentStatus(o: Operation) {
  if (o.terms.type !== "aluguer") return;
  if (o.status === "concluido") return o.payment ?? "semRegisto";
  if (["entrega", "curso", "devolucao"].includes(o.status))
    return o.payment ?? "pendente";
}

export function paymentAction(o: Operation, owner: boolean) {
  const state = paymentStatus(o);
  if (!owner && state === "pendente") return "declararPagamento";
  if (owner && state === "declarado") return "confirmarPagamento";
}

export const disputes = {
  "Entrega contestada": "Não recebi o artefacto",
  "Devolução contestada": "Não recebi a devolução",
  "Falta de pagamento": "Comunicar falta de pagamento",
};
export type Dispute = keyof typeof disputes;
export function openDispute(o: Operation, category: Dispute) {
  return o.incidents.find((i) => i.category === category && !i.resolvedAt);
}
export function canContest(o: Operation, owner: boolean, category: Dispute) {
  if (openDispute(o, category)) return false;
  if (category === "Entrega contestada")
    return !owner && o.status === "entrega";
  if (category === "Devolução contestada")
    return owner && o.status === "devolucao" && o.terms.type !== "doacao";
  const state = paymentStatus(o);
  return (
    owner &&
    (state === "pendente" || state === "declarado") &&
    !o.incidents.some((i) => i.category === "Falta de pagamento")
  );
}

export function late(o: Operation, now: string) {
  return (
    o.terms.type !== "doacao" &&
    (o.status === "curso" ||
      (o.status === "devolucao" && !!openDispute(o, "Devolução contestada"))) &&
    !!o.end &&
    o.end < lisbonDay(now)
  );
}

export function timeline(o: Operation) {
  const events = [...(o.events || [])];
  if (!events.some((e) => e.status === "pendente"))
    events.unshift({ status: "pendente", actor: o.borrower, at: o.created });
  function include(
    status: "avaliacao" | "incidente",
    author: string,
    at: string,
  ) {
    if (
      !events.some(
        (e) => e.status === status && e.actor === author && e.at === at,
      )
    )
      events.push({ status, actor: author, at });
  }
  for (const r of o.reviews) include("avaliacao", r.author, r.at);
  for (const i of o.incidents) include("incidente", i.author, i.at);
  return events.sort((a, b) => a.at.localeCompare(b.at));
}
