import type { TokenResponse } from "./types.js";
import { RF_TOKEN_URL } from "./types.js";
import { parseJsonText } from "./json-body.js";

export interface TokenCache {
  accessToken: string;
  expiresAtMs: number;
}

/** Margem antes do vencimento (5 min), conforme plano. */
const REFRESH_SKEW_MS = 5 * 60 * 1000;

export function isTokenValid(cache: TokenCache | null, now = Date.now()): boolean {
  if (!cache) return false;
  return now < cache.expiresAtMs - REFRESH_SKEW_MS;
}

export function trimRfCredential(value: string): string {
  return value.trim();
}

export function normalizeRfCredentials(clientId: string, clientSecret: string) {
  const id = trimRfCredential(clientId);
  const secret = trimRfCredential(clientSecret);
  if (id.length < 4) {
    throw new Error("client_id inválido ou vazio.");
  }
  if (secret.length < 8) {
    throw new Error("client_secret inválido ou muito curto.");
  }
  return { clientId: id, clientSecret: secret };
}

function basicAuthHeader(clientId: string, clientSecret: string): string {
  const raw = `${clientId}:${clientSecret}`;
  const Buf = (globalThis as { Buffer?: { from: (s: string, enc: string) => { toString: (enc: string) => string } } }).Buffer;
  if (Buf) {
    return Buf.from(raw, "utf8").toString("base64");
  }
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function explainOAuthTokenError(status: number, bodyText: string): string {
  let code = "";
  let description = "";
  try {
    const parsed = parseJsonText(bodyText) as {
      error?: string;
      error_description?: string;
    };
    if (parsed && typeof parsed === "object") {
      code = String(parsed.error ?? "");
      description = String(parsed.error_description ?? "");
    }
  } catch {
    /* corpo não-JSON */
  }

  const tail = description || bodyText.slice(0, 200);

  if (
    code === "invalid_client" ||
    status === 401 ||
    (status === 400 && /invalid/i.test(tail))
  ) {
    return (
      "A Receita Federal recusou o client_id/client_secret (credencial inválida ou revogada). " +
      "No Receita Integra, gere uma credencial nova para Apuração CBS e cole em Configurações " +
      "(sem espaços no fim da linha). Detalhe RF: " +
      (tail || code || `HTTP ${status}`)
    );
  }

  if (status === 429 || /too many|rate|limite/i.test(tail)) {
    return (
      "Limite de obtenção de token na Receita (máximo ~2 por hora por credencial). " +
      "Aguarde cerca de 1 hora antes de tentar de novo."
    );
  }

  return `Falha ao obter token OAuth (${status}): ${tail || bodyText.slice(0, 240)}`;
}

export async function fetchClientCredentialsToken(
  clientId: string,
  clientSecret: string,
  fetchFn: typeof fetch = fetch
): Promise<TokenCache> {
  const { clientId: id, clientSecret: secret } = normalizeRfCredentials(
    clientId,
    clientSecret
  );
  const basic = basicAuthHeader(id, secret);
  const res = await fetchFn(RF_TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(explainOAuthTokenError(res.status, text));
  }

  let body: TokenResponse;
  try {
    body = parseJsonText(text) as TokenResponse;
  } catch {
    throw new Error("Resposta de token OAuth inválida (JSON).");
  }
  if (!body.access_token) {
    throw new Error("Resposta de token sem access_token.");
  }

  return {
    accessToken: body.access_token,
    expiresAtMs: Date.now() + (body.expires_in ?? 3600) * 1000,
  };
}