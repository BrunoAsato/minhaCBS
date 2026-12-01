import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
} from "../plugins/auth.js";
import { HttpError } from "../http-errors.js";
import { loginUser, registerUser } from "../services/users.js";

const authRateLimit = {
  config: {
    rateLimit: {
      max: 10,
      timeWindow: "15 minutes",
    },
  },
};

export function registerAuthRoutes(app: FastifyInstance) {
  app.post("/api/auth/register", authRateLimit, async (req, reply) => {
    if (!config.registrationOpen) {
      throw new HttpError(
        403,
        "Cadastro público desativado. Solicite acesso ao administrador."
      );
    }
    const body = req.body as { email: string; password: string };
    const user = await registerUser(body.email ?? "", body.password ?? "");
    setSessionCookie(reply, app, user);
    return {
      id: user.id,
      email: user.email,
      isPlatformAdmin: user.isPlatformAdmin,
    };
  });

  app.post("/api/auth/login", authRateLimit, async (req, reply) => {
    const body = req.body as { email: string; password: string };
    const user = await loginUser(body.email ?? "", body.password ?? "");
    setSessionCookie(reply, app, user);
    return {
      id: user.id,
      email: user.email,
      isPlatformAdmin: user.isPlatformAdmin,
    };
  });

  app.post("/api/auth/logout", authRateLimit, async (_req, reply) => {
    clearSessionCookie(reply);
    return { ok: true };
  });

  app.get("/api/auth/me", { preHandler: requireAuth }, async (req) => ({
    id: req.sessionUser!.id,
    email: req.sessionUser!.email,
    isPlatformAdmin: req.sessionUser!.isPlatformAdmin,
  }));
}