import type { ApiTipo } from "./types.js";

const TIPO_LABEL: Record<ApiTipo, string> = {
  creditos: "Créditos CBS",
  debitos: "Débitos CBS",
  pagamentos: "Pagamentos CBS",
  recolhimentos: "Recolhimentos CBS",
};

/** Erro legível quando a RF não devolve JSON (ex.: 404 page not found no gateway). */
export function erroRespostaNaoJson(
  status: number,
  text: string,
  contexto?: ApiTipo | string
): Error {
  const preview =
    text.trim().length > 200 ? `${text.trim().slice(0, 200)}…` : text.trim();
  const nome =
    typeof contexto === "string"
      ? contexto
      : contexto
        ? TIPO_LABEL[contexto]
        : "consulta CBS";

  if (status === 404 && /page not found/i.test(text)) {
    const extra =
      contexto === "pagamentos" || contexto === "recolhimentos"
        ? " Esse endpoint às vezes responde assim quando a credencial OAuth ainda não inclui essa API no portal Receita Integra, ou o serviço não está liberado para o CNPJ — mesmo com Créditos/Débitos funcionando."
        : "";
    return new Error(
      `A Receita Federal retornou HTTP 404 ao abrir ${nome} (resposta: "${preview || "page not found"}").${extra} Verifique no portal se a credencial cobre essa API e regenere client_id/secret se necessário.`
    );
  }

  if (status === 404) {
    return new Error(
      `Recurso não encontrado na Receita (HTTP 404) ao consultar ${nome}.${preview ? ` Detalhe: ${preview}` : ""}`
    );
  }

  return new Error(
    `Resposta inesperada da Receita (HTTP ${status}) em ${nome}.${preview ? ` Início: ${preview}` : " Corpo vazio."}`
  );
}