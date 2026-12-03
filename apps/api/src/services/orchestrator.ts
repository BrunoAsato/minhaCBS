import {
  runAsyncConsulta,
  type ApiTipo,
  fetchClientCredentialsToken,
  isTokenValid,
  type TokenCache,
} from "@minhacbs/cbs-client";
import {
  gerarDarfPcont,
  gerarDarfRad,
  type DarfContribRequest,
} from "@minhacbs/cbs-client";

const tokenByEmpresa = new Map<string, TokenCache>();
const tokenFetchTimes = new Map<string, number[]>();
const lastConsultaByEmpresa = new Map<string, number>();
const RF_TOKEN_MAX_PER_HOUR = 2;
const HOUR_MS = 60 * 60 * 1000;
/** Evita rajadas na API assíncrona da RF (HTTP 429 na abertura). */
export const MIN_GAP_ENTRE_CONSULTAS_MS = 60_000;

export function assertIntervaloConsulta(empresaId: string): void {
  const last = lastConsultaByEmpresa.get(empresaId);
  const now = Date.now();
  if (last != null && now - last < MIN_GAP_ENTRE_CONSULTAS_MS) {
    const waitSec = Math.ceil((MIN_GAP_ENTRE_CONSULTAS_MS - (now - last)) / 1000);
    throw new Error(
      `Aguarde ${waitSec}s entre consultas à Receita Federal para evitar bloqueio temporário (HTTP 429).`
    );
  }
  lastConsultaByEmpresa.set(empresaId, now);
}

export function invalidateTokenCache(empresaId: string) {
  tokenByEmpresa.delete(empresaId);
  tokenFetchTimes.delete(empresaId);
}

export async function getBearerToken(
  empresaId: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const cached = tokenByEmpresa.get(empresaId);
  if (isTokenValid(cached ?? null)) {
    return cached!.accessToken;
  }

  const now = Date.now();
  const log = tokenFetchTimes.get(empresaId) ?? [];
  const recent = log.filter((t) => now - t < HOUR_MS);
  if (recent.length >= RF_TOKEN_MAX_PER_HOUR) {
    throw new Error(
      "Limite da Receita: no máximo 2 tokens OAuth por hora por credencial. Aguarde antes de novas consultas."
    );
  }

  const fresh = await fetchClientCredentialsToken(clientId, clientSecret, {
    timeoutMs: 20_000,
  });
  tokenByEmpresa.set(empresaId, fresh);
  tokenFetchTimes.set(empresaId, [...recent, now]);
  return fresh.accessToken;
}

/** Valida credenciais sem usar cache (teste em Configurações). */
export async function probeOAuthToken(
  clientId: string,
  clientSecret: string,
  timeoutMs = 15_000
): Promise<{ expiresInSec: number }> {
  const fresh = await fetchClientCredentialsToken(clientId, clientSecret, {
    timeoutMs,
  });
  const expiresInSec = Math.max(
    0,
    Math.floor((fresh.expiresAtMs - Date.now()) / 1000)
  );
  return { expiresInSec };
}

export type ConsultaCallbacks = {
  onPoll?: (situacao: string) => void;
  onTiquete?: (tiquete: string) => void;
};

export async function consultarCbs(
  tipo: ApiTipo,
  cnpjBase: string,
  token: string,
  callbacks?: ConsultaCallbacks
) {
  return runAsyncConsulta(tipo, cnpjBase, token, {
    onPoll: (r) => callbacks?.onPoll?.(r.situacao),
    onTiquete: callbacks?.onTiquete,
  });
}

export async function darf(
  modo: "pcont" | "rad",
  cnpj14: string,
  body: DarfContribRequest,
  token: string
) {
  return modo === "rad"
    ? gerarDarfRad(cnpj14, body, token)
    : gerarDarfPcont(cnpj14, body, token);
}