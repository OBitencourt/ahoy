export type ListingType = "doacao" | "emprestimo" | "aluguer";

export type ObjectListing = {
  id: string;
  title: string;
  type: ListingType;
  area: string;
  distance: string;
  /** Preço por dia (só aluguer). Objetos gratuitos usam `condition`. */
  pricePerDay?: number;
  priceUnit?: "dia" | "semana" | "mes";
  status?: "ativo" | "indisponivel" | "concluido";
  groupId?: string;
  loanPeriod?: string;
  condition: string;
  photo: string;
  saved?: boolean;
  ownerId: string;

  // --- Página do produto ---
  category: string;
  /** Estado de conservação (ex.: "Muito bom estado"). */
  state: string;
  city: string;
  /** Frase de destaque por cima da descrição. */
  headline: string;
  description: string;
  /** O que está incluído / notas sobre o estado. */
  includes: string;
  /** Fotografias extra da galeria (a principal é `photo`). */
  extraPhotos: string[];
};

export const listingLabels: Record<ListingType, string> = {
  doacao: "Doação",
  emprestimo: "Empréstimo",
  aluguer: "Aluguer",
};
