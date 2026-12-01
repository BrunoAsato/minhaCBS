import { randomUUID } from "node:crypto";
import { query } from "../db.js";

export async function auditAuthEvent(
  acao: string,
  metadata: Record<string, unknown>
) {
  const safe = { ...metadata };
  delete safe.password;
  delete safe.clientSecret;
  await query(
    `INSERT INTO audit_log (id, actor, acao, metadata_json) VALUES ($1, $2, $3, $4::jsonb)`,
    [randomUUID(), "auth", acao, JSON.stringify(safe)]
  );
}