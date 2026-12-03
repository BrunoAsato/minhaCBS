import { randomUUID } from "node:crypto";
import { query } from "../db.js";
import { config } from "../config.js";
import { decryptSecret, encryptSecret } from "../crypto.js";
import { hojeLocal, QUOTA_LIMIT_PER_DAY } from "@minhacbs/cbs-client";

function restante(count: number) {
  return Math.max(0, QUOTA_LIMIT_PER_DAY - count);
}

export async function listEmpresasForUser(userId: string) {
  const r = await query(
    `SELECT e.id, e.cnpj_base, e.razao_social, e.cnpj_completo, e.cert_thumbprint, e.created_at
     FROM empresa e
     INNER JOIN user_empresa ue ON ue.empresa_id = e.id
     WHERE ue.user_id = $1
     ORDER BY e.created_at DESC`,
    [userId]
  );
  return r.rows.map((row) => ({
    id: row.id,
    cnpjBase: row.cnpj_base,
    razaoSocial: row.razao_social,
    cnpjCompleto: row.cnpj_completo,
    certThumbprint: row.cert_thumbprint,
    createdAt: row.created_at,
  }));
}

/** Apenas administrador da plataforma — visão global legada. */
export async function listEmpresas() {
  const r = await query(
    `SELECT id, cnpj_base, razao_social, cnpj_completo, cert_thumbprint, created_at
     FROM empresa ORDER BY created_at DESC`
  );
  return r.rows.map((row) => ({
    id: row.id,
    cnpjBase: row.cnpj_base,
    razaoSocial: row.razao_social,
    cnpjCompleto: row.cnpj_completo,
    certThumbprint: row.cert_thumbprint,
    createdAt: row.created_at,
  }));
}

export async function createEmpresa(input: {
  cnpjBase: string;
  razaoSocial: string;
  cnpjCompleto?: string;
  certThumbprint?: string;
  clientId: string;
  clientSecret: string;
  ambiente?: string;
}) {
  const id = randomUUID();
  const secretEnc = encryptSecret(input.clientSecret, config.encryptionKey);
  await query(
    `INSERT INTO empresa (id, cnpj_base, razao_social, cnpj_completo, cert_thumbprint)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      id,
      input.cnpjBase,
      input.razaoSocial,
      input.cnpjCompleto ?? null,
      input.certThumbprint ?? null,
    ]
  );
  await query(
    `INSERT INTO credencial_api (empresa_id, client_id, client_secret_enc, ambiente)
     VALUES ($1, $2, $3, $4)`,
    [id, input.clientId, secretEnc, input.ambiente ?? "producao"]
  );
  return listEmpresaById(id);
}

async function listEmpresaById(id: string) {
  const r = await query(
    `SELECT id, cnpj_base, razao_social, cnpj_completo, cert_thumbprint, created_at
     FROM empresa WHERE id = $1`,
    [id]
  );
  const row = r.rows[0];
  return {
    id: row.id,
    cnpjBase: row.cnpj_base,
    razaoSocial: row.razao_social,
    cnpjCompleto: row.cnpj_completo,
    certThumbprint: row.cert_thumbprint,
    createdAt: row.created_at,
  };
}

export async function getCredencialMeta(empresaId: string) {
  const r = await query(
    `SELECT client_id, ambiente, client_secret_enc FROM credencial_api WHERE empresa_id = $1`,
    [empresaId]
  );
  if (!r.rowCount) throw new Error("Credencial não configurada");
  return {
    empresaId,
    clientId: r.rows[0].client_id,
    ambiente: r.rows[0].ambiente,
    hasSecret: Boolean(r.rows[0].client_secret_enc),
  };
}

export async function getClientSecret(empresaId: string): Promise<string> {
  const r = await query(
    `SELECT client_secret_enc FROM credencial_api WHERE empresa_id = $1`,
    [empresaId]
  );
  if (!r.rowCount) throw new Error("client_secret não encontrado");
  return decryptSecret(r.rows[0].client_secret_enc, config.encryptionKey);
}

export async function updateCredencial(
  empresaId: string,
  clientId: string,
  clientSecret: string
) {
  const secretEnc = encryptSecret(clientSecret, config.encryptionKey);
  await query(
    `UPDATE credencial_api SET client_id = $2, client_secret_enc = $3 WHERE empresa_id = $1`,
    [empresaId, clientId, secretEnc]
  );
  await audit("credencial_atualizada", { empresaId });
}

export async function quotaCount(
  empresaId: string,
  tipoApi: string,
  data: string
) {
  const r = await query(
    `SELECT count FROM quota_diaria WHERE data = $1 AND empresa_id = $2 AND tipo_api = $3`,
    [data, empresaId, tipoApi]
  );
  return Number(r.rows[0]?.count ?? 0);
}

export async function incrementQuota(
  empresaId: string,
  tipoApi: string,
  data: string
) {
  await query(
    `INSERT INTO quota_diaria (data, empresa_id, tipo_api, count)
     VALUES ($1::date, $2, $3, 1)
     ON CONFLICT (data, empresa_id, tipo_api)
     DO UPDATE SET count = quota_diaria.count + 1`,
    [data, empresaId, tipoApi]
  );
  return quotaCount(empresaId, tipoApi, data);
}

export async function getQuotas(empresaId: string) {
  const data = hojeLocal();
  const tipos = ["debitos", "creditos", "pagamentos", "recolhimentos"];
  const out = [];
  for (const tipo of tipos) {
    const count = await quotaCount(empresaId, tipo, data);
    out.push({ tipoApi: tipo, count, restante: restante(count), data });
  }
  return out;
}

export async function insertSolicitacao(
  empresaId: string,
  tipoApi: string,
  status: string,
  tiquete?: string,
  tEa?: number
) {
  const id = randomUUID();
  await query(
    `INSERT INTO solicitacao (id, empresa_id, tipo_api, tiquete, status, t_ea_segundos)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, empresaId, tipoApi, tiquete ?? null, status, tEa ?? null]
  );
  return id;
}

export async function updateSolicitacao(
  id: string,
  status: string,
  fields: {
    tiquete?: string;
    codigoErro?: string;
    mensagem?: string;
  } = {}
) {
  await query(
    `UPDATE solicitacao SET status = $2,
      tiquete = COALESCE($3, tiquete),
      codigo_erro = $4,
      mensagem = $5,
      updated_at = NOW()
     WHERE id = $1`,
    [
      id,
      status,
      fields.tiquete ?? null,
      fields.codigoErro ?? null,
      fields.mensagem ?? null,
    ]
  );
}

function extrairMetaRetornoRf(data: unknown): { geradoEm: string | null; tiquete: string | null } {
  if (!data || typeof data !== "object") {
    return { geradoEm: null, tiquete: null };
  }
  const o = data as { geradoEm?: string; tiqueteSolicitacao?: string };
  return {
    geradoEm: o.geradoEm?.trim() ? o.geradoEm : null,
    tiquete: o.tiqueteSolicitacao?.trim() ? o.tiqueteSolicitacao : null,
  };
}

export async function saveSnapshot(solicitacaoId: string, data: unknown) {
  const id = randomUUID();
  const { geradoEm } = extrairMetaRetornoRf(data);
  await query(
    `INSERT INTO apuracao_snapshot (id, solicitacao_id, gerado_em, json_blob)
     VALUES ($1, $2, $3::timestamptz, $4::jsonb)`,
    [id, solicitacaoId, geradoEm, JSON.stringify(data)]
  );
}

/** Persiste/atualiza o último JSON oficial da RF por empresa e tipo de API. */
export async function upsertDadosCbsAtual(
  empresaId: string,
  tipoApi: string,
  solicitacaoId: string,
  data: unknown,
  tiqueteConsulta?: string | null
) {
  const { geradoEm, tiquete: tiqueteJson } = extrairMetaRetornoRf(data);
  const tiquete = tiqueteConsulta ?? tiqueteJson;
  await query(
    `INSERT INTO dados_cbs_atual (
       empresa_id, tipo_api, solicitacao_id, tiquete, gerado_em, json_blob, updated_at
     )
     VALUES ($1, $2, $3, $4, $5::timestamptz, $6::jsonb, NOW())
     ON CONFLICT (empresa_id, tipo_api) DO UPDATE SET
       solicitacao_id = EXCLUDED.solicitacao_id,
       tiquete = COALESCE(EXCLUDED.tiquete, dados_cbs_atual.tiquete),
       gerado_em = COALESCE(EXCLUDED.gerado_em, dados_cbs_atual.gerado_em),
       json_blob = EXCLUDED.json_blob,
       updated_at = NOW()`,
  [
    empresaId,
    tipoApi,
    solicitacaoId,
    tiquete,
    geradoEm,
    JSON.stringify(data),
  ]
  );
}

export async function getDadosCbsAtual(empresaId: string, tipoApi: string) {
  const r = await query(
    `SELECT solicitacao_id, tiquete, gerado_em, json_blob, updated_at
     FROM dados_cbs_atual WHERE empresa_id = $1 AND tipo_api = $2`,
    [empresaId, tipoApi]
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    solicitacaoId: row.solicitacao_id as string | null,
    tiquete: row.tiquete as string | null,
    geradoEm: row.gerado_em,
    data: row.json_blob,
    updatedAt: row.updated_at,
  };
}

export async function listDadosCbsAtual(empresaId: string) {
  const r = await query(
    `SELECT tipo_api, solicitacao_id, tiquete, gerado_em, json_blob, updated_at
     FROM dados_cbs_atual WHERE empresa_id = $1 ORDER BY tipo_api`,
    [empresaId]
  );
  return r.rows.map((row) => ({
    tipoApi: row.tipo_api as string,
    solicitacaoId: row.solicitacao_id as string | null,
    tiquete: row.tiquete as string | null,
    geradoEm: row.gerado_em,
    data: row.json_blob,
    updatedAt: row.updated_at,
  }));
}

export async function listSolicitacoes(empresaId: string) {
  const r = await query(
    `SELECT id, empresa_id, tipo_api, tiquete, status, t_ea_segundos,
            codigo_erro, mensagem, created_at, updated_at
     FROM solicitacao WHERE empresa_id = $1
     ORDER BY updated_at DESC LIMIT 100`,
    [empresaId]
  );
  return r.rows.map((row) => ({
    id: row.id,
    empresaId: row.empresa_id,
    tipoApi: row.tipo_api,
    tiquete: row.tiquete,
    status: row.status,
    tEaSegundos: row.t_ea_segundos,
    codigoErro: row.codigo_erro,
    mensagem: row.mensagem,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function getSnapshot(solicitacaoId: string) {
  const r = await query(
    `SELECT json_blob FROM apuracao_snapshot
     WHERE solicitacao_id = $1 ORDER BY gerado_em DESC NULLS LAST, id DESC LIMIT 1`,
    [solicitacaoId]
  );
  return r.rows[0]?.json_blob ?? null;
}

export async function latestSnapshots(
  empresaId: string,
  tipoApi: string,
  limit: number
) {
  const r = await query(
    `SELECT a.json_blob, a.gerado_em FROM apuracao_snapshot a
     JOIN solicitacao s ON s.id = a.solicitacao_id
     WHERE s.empresa_id = $1 AND s.tipo_api = $2 AND s.status = 'CONCLUIDA'
     ORDER BY a.gerado_em DESC NULLS LAST LIMIT $3`,
    [empresaId, tipoApi, limit]
  );
  return r.rows;
}

export async function listAlertas(empresaId: string) {
  const r = await query(
    `SELECT id, nivel, titulo, mensagem, created_at FROM alerta
     WHERE empresa_id = $1 AND lido = false ORDER BY created_at DESC LIMIT 20`,
    [empresaId]
  );
  return r.rows.map((row) => ({
    id: row.id,
    nivel: row.nivel,
    titulo: row.titulo,
    mensagem: row.mensagem,
    createdAt: row.created_at,
  }));
}

export async function insertAlerta(
  empresaId: string,
  nivel: string,
  titulo: string,
  mensagem: string
) {
  await query(
    `INSERT INTO alerta (id, empresa_id, nivel, titulo, mensagem)
     VALUES ($1, $2, $3, $4, $5)`,
    [randomUUID(), empresaId, nivel, titulo, mensagem]
  );
}

export async function audit(
  acao: string,
  metadata?: Record<string, unknown>,
  actor?: string
) {
  const actorId = actor?.slice(0, 128) ?? "system";
  await query(
    `INSERT INTO audit_log (id, actor, acao, metadata_json) VALUES ($1, $2, $3, $4::jsonb)`,
    [randomUUID(), actorId, acao, metadata ? JSON.stringify(metadata) : null]
  );
}

export async function updateCertThumbprint(empresaId: string, thumbprint: string) {
  await query(`UPDATE empresa SET cert_thumbprint = $2 WHERE id = $1`, [
    empresaId,
    thumbprint,
  ]);
}

export async function setCertificadoServidor(
  empresaId: string,
  pfx: Buffer,
  password: string
) {
  const pfxEnc = encryptSecret(pfx.toString("base64"), config.encryptionKey);
  const passEnc = encryptSecret(password, config.encryptionKey);
  await query(
    `UPDATE empresa SET cert_pfx_enc = $2, cert_pass_enc = $3 WHERE id = $1`,
    [empresaId, pfxEnc, passEnc]
  );
  await audit("certificado_armazenado", { empresaId });
}

export async function getCertificadoServidor(empresaId: string): Promise<{
  pfx: Buffer;
  password: string;
} | null> {
  const r = await query(
    `SELECT cert_pfx_enc, cert_pass_enc FROM empresa WHERE id = $1`,
    [empresaId]
  );
  if (!r.rowCount || !r.rows[0].cert_pfx_enc || !r.rows[0].cert_pass_enc) {
    return null;
  }
  const pfxB64 = decryptSecret(r.rows[0].cert_pfx_enc, config.encryptionKey);
  const password = decryptSecret(r.rows[0].cert_pass_enc, config.encryptionKey);
  return { pfx: Buffer.from(pfxB64, "base64"), password };
}

export async function clearCertificadoServidor(empresaId: string) {
  await query(
    `UPDATE empresa SET cert_pfx_enc = NULL, cert_pass_enc = NULL WHERE id = $1`,
    [empresaId]
  );
  await audit("certificado_removido", { empresaId });
}

export async function getEmpresaCnpjBase(empresaId: string): Promise<string> {
  const r = await query(`SELECT cnpj_base FROM empresa WHERE id = $1`, [
    empresaId,
  ]);
  if (!r.rowCount) throw new Error("Empresa não encontrada");
  return r.rows[0].cnpj_base;
}

export type ClienteFeedbackTipo = "sugestao" | "elogio" | "reclamacao";

export async function insertClienteFeedback(input: {
  userId: string;
  empresaId: string | null;
  tipo: ClienteFeedbackTipo;
  mensagem: string;
  contatoResposta?: string | null;
}) {
  const id = randomUUID();
  await query(
    `INSERT INTO cliente_feedback (id, user_id, empresa_id, tipo, mensagem, contato_resposta)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      input.userId,
      input.empresaId,
      input.tipo,
      input.mensagem,
      input.contatoResposta ?? null,
    ]
  );
  return { id, createdAt: new Date().toISOString() };
}

export async function listClienteFeedback(limit = 100) {
  const capped = Math.min(Math.max(limit, 1), 200);
  const r = await query(
    `SELECT f.id, f.tipo, f.mensagem, f.contato_resposta, f.created_at,
            u.email AS user_email,
            e.razao_social AS empresa_razao, e.cnpj_base AS empresa_cnpj
     FROM cliente_feedback f
     INNER JOIN app_user u ON u.id = f.user_id
     LEFT JOIN empresa e ON e.id = f.empresa_id
     ORDER BY f.created_at DESC
     LIMIT $1`,
    [capped]
  );
  return r.rows.map((row) => ({
    id: row.id,
    tipo: row.tipo,
    mensagem: row.mensagem,
    contatoResposta: row.contato_resposta,
    createdAt: row.created_at,
    userEmail: row.user_email,
    empresaRazao: row.empresa_razao,
    empresaCnpj: row.empresa_cnpj,
  }));
}

export { hojeLocal };