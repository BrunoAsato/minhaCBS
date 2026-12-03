import type { ApiTipo } from "./types.js";
import { RF_API_BASE } from "./types.js";

export type SondagemApi = {
  tipo: ApiTipo;
  httpStatus: number;
  /** Resposta rápida 404 page not found = API não liberada na credencial. */
  disponivel: boolean;
  detalhe?: string;
};

/**
 * Testa se a RF aceita abertura da API (POST). HTTP 404 "page not found" = credencial sem essa API.
 * Se retornar 201, a RF abre uma solicitação (consome cota diária) — use só em "Verificar APIs".
 */
export async function sondarAberturaCbs(
  tipo: ApiTipo,
  cnpjBase: string,
  accessToken: string,
  fetchFn: typeof fetch = fetch
): Promise<SondagemApi> {
  const url = `${RF_API_BASE}/${tipo}/${cnpjBase}`;
  const res = await fetchFn(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ urlRetorno: "" }),
  });
  const text = (await res.text()).trim();
  const pageNotFound = res.status === 404 && /page not found/i.test(text);

  if (pageNotFound) {
    return {
      tipo,
      httpStatus: res.status,
      disponivel: false,
      detalhe: "API não liberada nesta credencial OAuth (portal Receita Integra).",
    };
  }

  if (res.status === 201) {
    return { tipo, httpStatus: res.status, disponivel: true };
  }

  let detalhe: string | undefined;
  if (text.startsWith("{")) {
    try {
      const j = JSON.parse(text) as { mensagemErro?: string; codigoErro?: string };
      detalhe = j.mensagemErro ?? j.codigoErro;
    } catch {
      detalhe = text.slice(0, 120);
    }
  } else {
    detalhe = text.slice(0, 120) || undefined;
  }

  const disponivel = res.status < 400;
  return { tipo, httpStatus: res.status, disponivel, detalhe };
}

export async function sondarApisCbs(
  cnpjBase: string,
  accessToken: string,
  tipos: ApiTipo[] = ["creditos", "debitos", "pagamentos", "recolhimentos"],
  fetchFn?: typeof fetch
): Promise<SondagemApi[]> {
  const out: SondagemApi[] = [];
  for (const tipo of tipos) {
    out.push(await sondarAberturaCbs(tipo, cnpjBase, accessToken, fetchFn));
  }
  return out;
}