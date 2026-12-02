import type { FastifyRequest } from "fastify";
import { audit } from "./repository.js";

const SENSITIVE_KEYS = new Set([
  "password",
  "clientSecret",
  "client_secret",
  "senha",
  "access_token",
  "accessToken",
]);

export function clientMeta(req: FastifyRequest): Record<string, unknown> {
  const ua = req.headers["user-agent"];
  return {
    ip: req.ip,
    userAgent: typeof ua === "string" ? ua.slice(0, 240) : undefined,
  };
}

export function actorFromRequest(req: FastifyRequest): string {
  const email = req.sessionUser?.email;
  if (email) return email.slice(0, 128);
  return (req.ip ?? "anon").slice(0, 128);
}

function redactMetadata(meta: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE_KEYS.has(k)) continue;
    out[k] = v;
  }
  return out;
}

export async function auditForRequest(
  req: FastifyRequest,
  acao: string,
  metadata: Record<string, unknown> = {}
) {
  await audit(
    acao,
    redactMetadata({
      ...clientMeta(req),
      userId: req.sessionUser?.id,
      userEmail: req.sessionUser?.email,
      ...metadata,
    }),
    actorFromRequest(req)
  );
}