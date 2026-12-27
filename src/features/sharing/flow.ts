import type { Operation } from "@/src/server/store";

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
export function transitions(
  o: Operation,
  owner: boolean,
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
    case "curso":
      return !gift && !owner ? { devolver: "devolucao" } : {};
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

export function canReportNonpayment(o: Operation, owner: boolean) {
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
    o.status === "curso" &&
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
