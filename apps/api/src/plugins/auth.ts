import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import { config } from "../config.js";
import type { SessionUser } from "../services/users.js";
import { findUserById } from "../services/users.js";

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
  const token = app.jwt.sign({
    sub: user.id,
    email: user.email,
    isPlatformAdmin: user.isPlatformAdmin,
  });
  reply.setCookie(SESSION_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    signed: true,
    maxAge: 7 * 24 * 60 * 60,
  });
}

export function clearSessionCookie(reply: FastifyReply) {
  reply.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  if (req.sessionUser) return;
  const raw = req.cookies[SESSION_COOKIE];
  if (!raw) {
    reply.status(401).send({ message: "Não autenticado. Faça login." });
    return;
  }
  try {
    const unsigned = req.unsignCookie(raw);
    if (!unsigned.valid || !unsigned.value) {
      reply.status(401).send({ message: "Sessão inválida." });
      return;
    }
    const decoded = req.server.jwt.verify<{
      sub: string;
      email: string;
      isPlatformAdmin: boolean;
    }>(unsigned.value);
    const user = await findUserById(decoded.sub);
    if (!user) {
      reply.status(401).send({ message: "Utilizador não encontrado." });
      return;
    }
    req.sessionUser = user;
  } catch {
    reply.status(401).send({ message: "Sessão inválida ou expirada." });
  }
}

export async function requirePlatformAdmin(
  req: FastifyRequest,
  reply: FastifyReply
) {
  await requireAuth(req, reply);
  if (reply.sent) return;
  if (!req.sessionUser?.isPlatformAdmin) {
    reply
      .status(403)
      .send({ message: "Acesso reservado ao administrador da plataforma." });
  }
}

export async function assertEmpresaAccess(
  req: FastifyRequest,
  empresaId: string
) {
  if (!req.sessionUser) throw new Error("Não autenticado");
  const { userCanAccessEmpresa } = await import("../services/users.js");
  const ok = await userCanAccessEmpresa(req.sessionUser, empresaId);
  if (!ok) throw new Error("Sem permissão para esta empresa.");
}