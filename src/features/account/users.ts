export type User = {
  id: string;
  name: string;
  username: string;
  location: string;
  bio: string;
  avatar: string;
  /** Média das avaliações (0–5). */
  rating: number;
  reviewCount: number;
  /** Data de registo (ISO, só o mês e o ano são apresentados). */
  memberSince: string;
  /** Partilhas (doações, empréstimos, alugueres) concluídas. */
  completedShares: number;
};
