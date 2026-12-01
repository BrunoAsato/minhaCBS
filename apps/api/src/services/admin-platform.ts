import { query } from "../db.js";
import { HttpError } from "../http-errors.js";
import { listClientesPlatform, listEmpresasSemDono } from "./users.js";

export async function platformStatsExtended() {
  const users = await query(`SELECT COUNT(*)::int AS n FROM app_user`);
  const empresas = await query(`SELECT COUNT(*)::int AS n FROM empresa`);
  const orfas = await listEmpresasSemDono();
  const consultas24h = await query(
    `SELECT COUNT(*)::int AS n FROM solicitacao WHERE created_at > NOW() - INTERVAL '24 hours'`
  );
  const novosUsers7d = await query(
    `SELECT COUNT(*)::int AS n FROM app_user WHERE created_at > NOW() - INTERVAL '7 days'`
  );
  const novasEmpresas7d = await query(
    `SELECT COUNT(*)::int AS n FROM empresa WHERE created_at > NOW() - INTERVAL '7 days'`
  );
  return {
    totalUsers: users.rows[0].n as number,
    totalEmpresas: empresas.rows[0].n as number,
    empresasSemDono: orfas.length,
    consultas24h: consultas24h.rows[0].n as number,
    novosUsuarios7d: novosUsers7d.rows[0].n as number,
    novasEmpresas7d: novasEmpresas7d.rows[0].n as number,
  };
}

export type EmpresaAdminRow = {
  id: string;
  razaoSocial: string;
  cnpjBase: string;
  createdAt: string;
  ownerEmail: string | null;
  ownerId: string | null;
};

export async function listEmpresasPlatform(): Promise<EmpresaAdminRow[]> {
  const r = await query(
    `SELECT e.id, e.razao_social, e.cnpj_base, e.created_at,
            u.email AS owner_email, u.id AS owner_id
     FROM empresa e
     LEFT JOIN user_empresa ue ON ue.empresa_id = e.id
     LEFT JOIN app_user u ON u.id = ue.user_id
     ORDER BY e.created_at DESC`
  );
  return r.rows.map((row) => ({
    id: row.id,
    razaoSocial: row.razao_social,
    cnpjBase: row.cnpj_base,
    createdAt: row.created_at,
    ownerEmail: row.owner_email ?? null,
    ownerId: row.owner_id ?? null,
  }));
}

export async function listAuditoria(limit = 80) {
  const safe = Math.min(Math.max(limit, 1), 200);
  const r = await query(
    `SELECT actor, acao, metadata_json, created_at
     FROM audit_log ORDER BY created_at DESC LIMIT $1`,
    [safe]
  );
  return r.rows.map((row) => ({
    actor: row.actor,
    acao: row.acao,
    metadata: row.metadata_json as Record<string, unknown> | null,
    createdAt: row.created_at,
  }));
}

export async function getClienteDetalhe(userId: string) {
  const users = await listClientesPlatform();
  const cliente = users.find((c) => c.id === userId);
  if (!cliente) throw new HttpError(404, "Cliente não encontrado.");
  const sols = await query(
    `SELECT COUNT(*)::int AS n FROM solicitacao s
     INNER JOIN user_empresa ue ON ue.empresa_id = s.empresa_id
     WHERE ue.user_id = $1`,
    [userId]
  );
  return {
    ...cliente,
    totalSolicitacoes: sols.rows[0].n as number,
  };
}