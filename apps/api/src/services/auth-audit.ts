import type { FastifyRequest } from "fastify";
import { auditForRequest } from "./request-audit.js";
import { audit } from "./repository.js";

export async function auditAuthEvent(
  acao: string,
  metadata: Record<string, unknown>,
  req?: FastifyRequest
) {
  const safe = { ...metadata };
  delete safe.password;
  delete safe.clientSecret;
  if (req) {
    await auditForRequest(req, acao, safe);
    return;
  }
  const actor =
    typeof safe.email === "string"
      ? safe.email
      : typeof safe.userId === "string"
        ? safe.userId
        : "auth";
  await audit(acao, safe, actor);
}