import { type ObjectListing } from "@/src/features/catalog/objects";

export type ListingStatus = "ativo" | "indisponivel" | "concluido";

export type MyListing = {
  object: ObjectListing;
  status: ListingStatus;
  active?: { id: string; label: string };
  pendingRequests: number;
  /** Só nos concluídos: a quem foi entregue. */
  handedTo?: string;
  /** Substitui `object.condition` (ex.: "Doação concluída"). */
  conditionLabel?: string;
};
