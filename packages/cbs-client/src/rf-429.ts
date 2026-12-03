/** Intervalo sugerido pela RF (Retry-After) ou padrão conservador. */
export function retryAfterMs(res: Response, fallbackSec = 45): number {
  const h = res.headers.get("retry-after");
  if (!h) return fallbackSec * 1000;
  const n = parseInt(h, 10);
  if (Number.isFinite(n) && n > 0) {
    return Math.min(n, 120) * 1000;
  }
  return fallbackSec * 1000;
}

export function erroReceitaFederal429(
  res: Response,
  bodyHint?: string | null
): Error {
  const ra = res.headers.get("retry-after");
  const wait = ra
    ? ` Aguarde cerca de ${ra} segundo(s) e tente novamente.`
    : " Aguarde 1 a 2 minutos antes de tentar novamente.";
  const hint = bodyHint?.trim();
  const detail =
    hint && !/^erro http/i.test(hint) ? ` Detalhe da RF: ${hint}.` : "";
  return new Error(
    `A Receita Federal limitou temporariamente esta consulta (HTTP 429).${wait}${detail} Evite clicar várias vezes em \"Atualizar apuração\" em sequência.`
  );
}