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

export async function getBearerToken(
  empresaId: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const cached = tokenByEmpresa.get(empresaId);
  if (isTokenValid(cached ?? null)) {
    return cached!.accessToken;
  }
  const fresh = await fetchClientCredentialsToken(clientId, clientSecret);
  tokenByEmpresa.set(empresaId, fresh);
  return fresh.accessToken;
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