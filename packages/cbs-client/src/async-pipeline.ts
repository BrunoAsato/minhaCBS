import type {
  ApiTipo,
  DownloadResponse,
  SituacaoResponse,
  SolicitacaoAbertura,
} from "./types.js";
import { RF_API_BASE } from "./types.js";
import { readJsonResponse } from "./json-body.js";
import { erroReceitaFederal429, retryAfterMs } from "./rf-429.js";

const DEFAULT_POLL_MS = 5_000;
const MAX_POLL_MS = 120_000;
const ABERTURA_429_MAX_TENTATIVAS = 3;
const SITUACAO_429_MAX_TENTATIVAS = 8;

export interface PollOptions {
  initialIntervalMs?: number;
  maxIntervalMs?: number;
  onPoll?: (situacao: SituacaoResponse) => void;
  onTiquete?: (tiquete: string) => void;
  signal?: AbortSignal;
}

export async function abrirSolicitacao(
  tipo: ApiTipo,
  cnpjBase: string,
  accessToken: string,
  fetchFn: typeof fetch = fetch
): Promise<SolicitacaoAbertura> {
  const url = `${RF_API_BASE}/${tipo}/${cnpjBase}`;
  const init: RequestInit = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ urlRetorno: "" }),
  };

  for (let tentativa = 1; tentativa <= ABERTURA_429_MAX_TENTATIVAS; tentativa++) {
    const res = await fetchFn(url, init);
    const body = (await readJsonResponse(res, tipo)) as SolicitacaoAbertura;
    if (res.status === 429) {
      if (tentativa < ABERTURA_429_MAX_TENTATIVAS) {
        await sleep(retryAfterMs(res, 30));
        continue;
      }
      throw erroReceitaFederal429(
        res,
        body.mensagemErro ?? body.codigoErro
      );
    }
    if (!res.ok) {
      throw new Error(
        body.mensagemErro ?? body.codigoErro ?? `Erro HTTP ${res.status}`
      );
    }
    return body;
  }
  throw new Error("Falha ao abrir solicitação na Receita Federal.");
}

export async function consultarSituacao(
  tiquete: string,
  accessToken: string,
  fetchFn: typeof fetch = fetch
): Promise<SituacaoResponse> {
  const url = `${RF_API_BASE}/situacao/${encodeURIComponent(tiquete)}`;
  const res = await fetchFn(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });
  const body = (await readJsonResponse(res)) as SituacaoResponse;
  if (res.status === 429) {
    throw erroReceitaFederal429(res, body.mensagemErro);
  }
  if (!res.ok) {
    throw new Error(body.mensagemErro ?? `Erro HTTP ${res.status}`);
  }
  return body;
}

export async function obterDownload(
  tiquete: string,
  accessToken: string,
  fetchFn: typeof fetch = fetch
): Promise<DownloadResponse> {
  const url = `${RF_API_BASE}/download/${encodeURIComponent(tiquete)}`;
  const res = await fetchFn(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });
  const body = (await readJsonResponse(res)) as DownloadResponse & {
    codigoErro?: string;
    mensagemErro?: string;
  };
  if (res.status === 429) {
    throw erroReceitaFederal429(
      res,
      body.mensagemErro ?? body.codigoErro
    );
  }
  if (!res.ok) {
    throw new Error(body.mensagemErro ?? body.codigoErro ?? `Erro HTTP ${res.status}`);
  }
  return body;
}

export async function baixarJsonUrlAssinada(
  urlAssinada: string,
  fetchFn: typeof fetch = fetch
): Promise<unknown> {
  const res = await fetchFn(urlAssinada);
  if (!res.ok) {
    throw new Error(`Falha no download do arquivo (${res.status})`);
  }
  return readJsonResponse(res);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

export async function pollAteConclusao(
  tiquete: string,
  accessToken: string,
  options: PollOptions = {},
  fetchFn: typeof fetch = fetch
): Promise<SituacaoResponse> {
  let interval =
    options.initialIntervalMs ?? DEFAULT_POLL_MS;
  const maxInterval = options.maxIntervalMs ?? MAX_POLL_MS;

  for (;;) {
    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    let situacao: SituacaoResponse | undefined;
    for (let t = 1; t <= SITUACAO_429_MAX_TENTATIVAS; t++) {
      try {
        situacao = await consultarSituacao(tiquete, accessToken, fetchFn);
        break;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (
          t < SITUACAO_429_MAX_TENTATIVAS &&
          /HTTP 429|limitou temporariamente/i.test(msg)
        ) {
          await sleep(20_000, options.signal);
          continue;
        }
        throw e;
      }
    }
    if (!situacao) {
      throw new Error("Falha ao consultar situação na Receita Federal.");
    }
    options.onPoll?.(situacao);

    if (
      situacao.situacao === "CONCLUIDA" ||
      situacao.situacao === "ERRO" ||
      situacao.situacao === "EXPIRADA"
    ) {
      return situacao;
    }

    await sleep(interval, options.signal);
    interval = Math.min(interval * 1.5, maxInterval);
  }
}

export async function runAsyncConsulta(
  tipo: ApiTipo,
  cnpjBase: string,
  accessToken: string,
  options: PollOptions = {},
  fetchFn: typeof fetch = fetch
): Promise<{ tiquete: string; data: unknown }> {
  const abertura = await abrirSolicitacao(tipo, cnpjBase, accessToken, fetchFn);
  const tiquete = abertura.tiqueteSolicitacao;
  if (tiquete) options.onTiquete?.(tiquete);
  if (!tiquete) {
    throw new Error(
      abertura.mensagemErro ?? "Resposta sem tiqueteSolicitacao"
    );
  }

  const situacao = await pollAteConclusao(
    tiquete,
    accessToken,
    options,
    fetchFn
  );
  if (situacao.situacao !== "CONCLUIDA") {
    throw new Error(
      situacao.mensagemErro ??
        situacao.codigoErro ??
        `Solicitação encerrada: ${situacao.situacao}`
    );
  }

  const dl = await obterDownload(tiquete, accessToken, fetchFn);
  const data = await baixarJsonUrlAssinada(dl.urlAssinada, fetchFn);
  return { tiquete, data };
}