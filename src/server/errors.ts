export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function requireThat(
  value: unknown,
  message: string,
  status = 400,
): asserts value {
  if (!value) throw new Problem(status, message);
}
export function fail(error: unknown) {
  if (error instanceof Problem)
    return Response.json({ error: error.message }, { status: error.status });
  console.error(
    "Ahoy:",
    error instanceof Error ? error.name : "Falha inesperada",
  );
  return Response.json(
    { error: "Não foi possível concluir a operação." },
    { status: 500 },
  );
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  requireThat(
    !origin ||
      origin === new URL(req.url).origin ||
      origin === process.env.BETTER_AUTH_URL,
    "Origem inválida.",
    403,
  );
}
