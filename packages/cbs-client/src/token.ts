import type { TokenResponse } from "./types.js";
import { RF_TOKEN_URL } from "./types.js";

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

export async function fetchClientCredentialsToken(
  clientId: string,
  clientSecret: string,
  fetchFn: typeof fetch = fetch
): Promise<TokenCache> {
  const raw = `${clientId}:${clientSecret}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  const basic = btoa(binary);
  const res = await fetchFn(RF_TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Falha ao obter token OAuth (${res.status}): ${text}`);
  }

  const body = (await res.json()) as TokenResponse;
  return {
    accessToken: body.access_token,
    expiresAtMs: Date.now() + body.expires_in * 1000,
  };
}