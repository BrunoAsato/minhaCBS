import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { query } from "../db.js";
import { config } from "../config.js";
import { HttpError } from "../http-errors.js";
import {
  normalizeAuthEmail,
  validateAccountPassword,
} from "../validation.js";

const SCRYPT_OPTS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function scryptAsync(
  password: string,
  salt: string,
  keylen: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, SCRYPT_OPTS, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

export type SessionUser = {
  id: string;
  email: string;
  isPlatformAdmin: boolean;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, 64);
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hashHex] = stored.split(":");
  if (algo !== "scrypt" || !salt || !hashHex) return false;
  const derived = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(expected, derived);
}

function isPlatformAdminEmail(email: string): boolean {
  const norm = normalizeEmail(email);
  return config.platformAdminEmails.includes(norm);
}

export async function createUser(
  email: string,
  password: string,
  opts?: { allowPlatformAdmin?: boolean }
): Promise<SessionUser> {
  const norm = normalizeAuthEmail(email);
  validateAccountPassword(password);
  const existing = await query(`SELECT id FROM app_user WHERE email = $1`, [norm]);
  if (existing.rowCount) {
    throw new HttpError(409, "Este e-mail já está cadastrado.");
  }

  const id = randomUUID();
  const passwordHash = await hashPassword(password);
  const isPlatformAdmin =
    Boolean(opts?.allowPlatformAdmin) && isPlatformAdminEmail(norm);
  await query(
    `INSERT INTO app_user (id, email, password_hash, is_platform_admin)
     VALUES ($1, $2, $3, $4)`,
    [id, norm, passwordHash, isPlatformAdmin]
  );
  return { id, email: norm, isPlatformAdmin };
}

export async function registerUser(email: string, password: string) {
  // Admin da plataforma só é concedido no login, se o e-mail estiver em PLATFORM_ADMIN_EMAILS.
  return createUser(email, password, { allowPlatformAdmin: false });
}

export async function loginUser(
  email: string,
  password: string
): Promise<SessionUser> {
  const norm = normalizeAuthEmail(email);
  const r = await query(
    `SELECT id, email, password_hash, is_platform_admin FROM app_user WHERE email = $1`,
    [norm]
  );
  if (!r.rowCount) {
    await scryptAsync(password, randomBytes(16).toString("hex"), 64);
    throw new HttpError(401, "E-mail ou senha incorretos.");
  }
  const row = r.rows[0];
  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) throw new HttpError(401, "E-mail ou senha incorretos.");

  let isPlatformAdmin = Boolean(row.is_platform_admin);
  if (isPlatformAdminEmail(norm) && !isPlatformAdmin) {
    await query(`UPDATE app_user SET is_platform_admin = TRUE WHERE id = $1`, [
      row.id,
    ]);
    isPlatformAdmin = true;
  }

  return {
    id: row.id,
    email: row.email,
    isPlatformAdmin,
  };
}

export async function findUserById(id: string): Promise<SessionUser | null> {
  const r = await query(
    `SELECT id, email, is_platform_admin FROM app_user WHERE id = $1`,
    [id]
  );
  if (!r.rowCount) return null;
  const row = r.rows[0];
  return {
    id: row.id,
    email: row.email,
    isPlatformAdmin: Boolean(row.is_platform_admin),
  };
}

export async function linkUserEmpresa(userId: string, empresaId: string) {
  await query(
    `INSERT INTO user_empresa (user_id, empresa_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [userId, empresaId]
  );
}

export async function userCanAccessEmpresa(
  user: SessionUser,
  empresaId: string
): Promise<boolean> {
  if (user.isPlatformAdmin) return true;
  const r = await query(
    `SELECT 1 FROM user_empresa WHERE user_id = $1 AND empresa_id = $2`,
    [user.id, empresaId]
  );
  return Boolean(r.rowCount);
}

export async function getSolicitacaoEmpresaId(
  solicitacaoId: string
): Promise<string | null> {
  const r = await query(
    `SELECT empresa_id FROM solicitacao WHERE id = $1`,
    [solicitacaoId]
  );
  return r.rows[0]?.empresa_id ?? null;
}

export type ClienteAdmin = {
  id: string;
  email: string;
  createdAt: string;
  isPlatformAdmin: boolean;
  empresas: Array<{
    id: string;
    razaoSocial: string;
    cnpjBase: string;
    createdAt: string;
  }>;
};

export async function listClientesPlatform(): Promise<ClienteAdmin[]> {
  const users = await query(
    `SELECT id, email, created_at, is_platform_admin
     FROM app_user ORDER BY created_at DESC`
  );
  const out: ClienteAdmin[] = [];
  for (const u of users.rows) {
    const emps = await query(
      `SELECT e.id, e.razao_social, e.cnpj_base, e.created_at
       FROM empresa e
       INNER JOIN user_empresa ue ON ue.empresa_id = e.id
       WHERE ue.user_id = $1
       ORDER BY e.created_at DESC`,
      [u.id]
    );
    out.push({
      id: u.id,
      email: u.email,
      createdAt: u.created_at,
      isPlatformAdmin: Boolean(u.is_platform_admin),
      empresas: emps.rows.map((e) => ({
        id: e.id,
        razaoSocial: e.razao_social,
        cnpjBase: e.cnpj_base,
        createdAt: e.created_at,
      })),
    });
  }
  return out;
}

export type EmpresaOrfa = {
  id: string;
  razaoSocial: string;
  cnpjBase: string;
  createdAt: string;
};

export async function listEmpresasSemDono(): Promise<EmpresaOrfa[]> {
  const r = await query(
    `SELECT e.id, e.razao_social, e.cnpj_base, e.created_at
     FROM empresa e
     LEFT JOIN user_empresa ue ON ue.empresa_id = e.id
     WHERE ue.user_id IS NULL
     ORDER BY e.created_at DESC`
  );
  return r.rows.map((row) => ({
    id: row.id,
    razaoSocial: row.razao_social,
    cnpjBase: row.cnpj_base,
    createdAt: row.created_at,
  }));
}

/** Resumo para dashboard admin */
export async function adminResetUserPassword(userId: string, password: string) {
  const { assertUuid } = await import("../validation.js");
  assertUuid(userId, "Utilizador");
  validateAccountPassword(password);
  const user = await findUserById(userId);
  if (!user) throw new HttpError(404, "Utilizador não encontrado.");
  const passwordHash = await hashPassword(password);
  await query(`UPDATE app_user SET password_hash = $2 WHERE id = $1`, [
    userId,
    passwordHash,
  ]);
}

export async function adminLinkOrphanEmpresa(userId: string, empresaId: string) {
  const { assertUuid } = await import("../validation.js");
  assertUuid(userId, "Utilizador");
  assertUuid(empresaId, "Empresa");

  const user = await findUserById(userId);
  if (!user) throw new HttpError(404, "Utilizador não encontrado.");

  const owner = await query(
    `SELECT 1 FROM user_empresa WHERE empresa_id = $1 LIMIT 1`,
    [empresaId]
  );
  if (owner.rowCount) {
    throw new HttpError(409, "Esta empresa já tem um utilizador associado.");
  }

  const exists = await query(`SELECT 1 FROM empresa WHERE id = $1`, [empresaId]);
  if (!exists.rowCount) throw new HttpError(404, "Empresa não encontrada.");

  await linkUserEmpresa(userId, empresaId);
}

export async function platformStats() {
  const users = await query(`SELECT COUNT(*)::int AS n FROM app_user`);
  const empresas = await query(`SELECT COUNT(*)::int AS n FROM empresa`);
  const orfas = await listEmpresasSemDono();
  return {
    totalUsers: users.rows[0].n as number,
    totalEmpresas: empresas.rows[0].n as number,
    empresasSemDono: orfas.length,
  };
}
