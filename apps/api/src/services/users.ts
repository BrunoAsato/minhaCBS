import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { query } from "../db.js";
import { config } from "../config.js";

const scryptAsync = promisify(scrypt);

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
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hashHex] = stored.split(":");
  if (algo !== "scrypt" || !salt || !hashHex) return false;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(expected, derived);
}

function isPlatformAdminEmail(email: string): boolean {
  const norm = normalizeEmail(email);
  return config.platformAdminEmails.includes(norm);
}

export async function registerUser(
  email: string,
  password: string
): Promise<SessionUser> {
  const norm = normalizeEmail(email);
  if (password.length < 12) {
    throw new Error("A senha deve ter pelo menos 12 caracteres.");
  }
  if (password.length > 256) {
    throw new Error("Senha inválida.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(norm)) {
    throw new Error("E-mail inválido.");
  }
  const existing = await query(`SELECT id FROM app_user WHERE email = $1`, [norm]);
  if (existing.rowCount) throw new Error("Este e-mail já está cadastrado.");

  const id = randomUUID();
  const passwordHash = await hashPassword(password);
  const isPlatformAdmin = isPlatformAdminEmail(norm);
  await query(
    `INSERT INTO app_user (id, email, password_hash, is_platform_admin)
     VALUES ($1, $2, $3, $4)`,
    [id, norm, passwordHash, isPlatformAdmin]
  );
  return { id, email: norm, isPlatformAdmin };
}

export async function loginUser(
  email: string,
  password: string
): Promise<SessionUser> {
  const norm = normalizeEmail(email);
  const r = await query(
    `SELECT id, email, password_hash, is_platform_admin FROM app_user WHERE email = $1`,
    [norm]
  );
  if (!r.rowCount) throw new Error("E-mail ou senha incorretos.");
  const row = r.rows[0];
  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) throw new Error("E-mail ou senha incorretos.");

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
