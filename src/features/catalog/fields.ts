import { z } from "zod";
export const schema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Indica o nome do artefacto.")
      .max(80, "O nome pode ter no máximo 80 caracteres."),
    description: z
      .string()
      .trim()
      .min(1, "Descreve o objeto.")
      .max(1000, "A descrição pode ter no máximo 1000 caracteres."),
    category: z.string().min(1, "Escolhe uma categoria."),
    condition: z.string().min(1, "Escolhe o estado do objeto."),
    type: z.enum(["doacao", "emprestimo", "aluguer"]),
    price: z.string(),
    priceUnit: z.enum(["dia", "semana", "mes"]),
    loanPeriod: z.string().max(60, "Usa no máximo 60 caracteres."),
    location: z.string().trim().min(1, "Indica a localização."),
    availability: z.enum(["disponivel", "indisponivel"]),
  })
  .superRefine((data, ctx) => {
    if (data.type !== "aluguer") return;

    const price = Number(data.price.replace(",", "."));

    if (!data.price.trim() || !Number.isFinite(price) || price <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Introduz um preço superior a 0 € para o aluguer.",
      });
    }
  });

export type ArtifactFields = z.infer<typeof schema>;
