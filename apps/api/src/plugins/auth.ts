import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import { config } from "../config.js";
import type { SessionUser } from "../services/users.js";
import { findUserById } from "../services/users.js";
import { HttpError, forbidden, unauthorized } from "../http-errors.js";
import { assertUuid } from "../validation.js";

export const SESSION_COOKIE = "minhacbs_session";

declare module "fastify" {
  interface FastifyRequest {
    sessionUser?: SessionUser;
  }
}

export async function registerAuth(app: FastifyInstance) {
  await app.register(cookie, {
    secret: config.jwtSecret,
    hook: "onRequest",
  });
  await app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: "7d" },
  });
}

export function setSessionCookie(
  reply: FastifyReply,
  app: FastifyInstance,
  user: SessionUser
) {
  clearSessionCookie(reply);
  const token = app.jwt.sign({ sub: user.id });
  reply.setCookie(SESSION_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: config.cookieSecure ? "strict" : "lax",
    secure: config.cookieSecure,
    signed: true,
    maxAge: 7 * 24 * 60 * 60,
  });
}

export function clearSessionCookie(reply: FastifyReply) {
  reply.clearCookie(SESSION_COOKIE, {
    path: "/",
    httpOnly: true,
    sameSite: config.cookieSecure ? "strict" : "lax",
    secure: config.cookieSecure,
    signed: true,
  });
}

/** Sessão opcional (ex.: logout). */
export async function loadSessionIfPresent(req: FastifyRequest) {
  if (req.sessionUser) return;
  const raw = req.cookies[SESSION_COOKIE];
  if (!raw) return;
  try {
    const unsigned = req.unsignCookie(raw);
    if (!unsigned.valid || !unsigned.value) return;
    const decoded = req.server.jwt.verify<{ sub: string }>(unsigned.value);
    const user = await findUserById(decoded.sub);
    if (user) req.sessionUser = user;
  } catch {
    /* ignorar cookie inválido */
  }
}

export async function requireAuth(req: FastifyRequest, _reply: FastifyReply) {
  if (req.sessionUser) return;
  const raw = req.cookies[SESSION_COOKIE];
  if (!raw) throw unauthorized("Não autenticado. Faça login.");
  try {
    const unsigned = req.unsignCookie(raw);
    if (!unsigned.valid || !unsigned.value) {
      throw unauthorized("Sessão inválida.");
    }
    const decoded = req.server.jwt.verify<{ sub: string }>(unsigned.value);
    const user = await findUserById(decoded.sub);
    if (!user) throw unauthorized("Utilizador não encontrado.");
    req.sessionUser = user;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw unauthorized("Sessão inválida ou expirada.");
  }
}

export async function requirePlatformAdmin(
  req: FastifyRequest,
  reply: FastifyReply
) {
  await requireAuth(req, reply);
  if (!req.sessionUser?.isPlatformAdmin) {
    throw forbidden("Acesso reservado ao administrador da plataforma.");
  }
}

export async function assertEmpresaAccess(
  req: FastifyRequest,
  empresaId: string
) {
  assertUuid(empresaId, "Empresa");
  if (!req.sessionUser) throw unauthorized();
  const { userCanAccessEmpresa } = await import("../services/users.js");
  const ok = await userCanAccessEmpresa(req.sessionUser, empresaId);
  if (!ok) throw forbidden("Sem permissão para esta empresa.");
}