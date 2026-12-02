import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import {
  clearSessionCookie,
  loadSessionIfPresent,
  requireAuth,
  setSessionCookie,
} from "../plugins/auth.js";
import { HttpError } from "../http-errors.js";
import { auditAuthEvent } from "../services/auth-audit.js";
import { loginUser, registerUser } from "../services/users.js";
import { normalizeAuthEmail } from "../validation.js";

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
    try {
      const user = await registerUser(body.email ?? "", body.password ?? "");
      setSessionCookie(reply, app, user);
      await auditAuthEvent(
        "register_ok",
        { userId: user.id, email: user.email },
        req
      );
      return {
        id: user.id,
        email: user.email,
        isPlatformAdmin: user.isPlatformAdmin,
      };
    } catch (e) {
      let email = "(invalid)";
      try {
        email = normalizeAuthEmail(body.email ?? "");
      } catch {
        /* noop */
      }
      await auditAuthEvent("register_fail", { email }, req);
      throw e;
    }
  });

  app.post("/api/auth/login", authRateLimit, async (req, reply) => {
    const body = req.body as { email: string; password: string };
    try {
      const user = await loginUser(body.email ?? "", body.password ?? "");
      setSessionCookie(reply, app, user);
      await auditAuthEvent(
        "login_ok",
        { userId: user.id, email: user.email },
        req
      );
      return {
        id: user.id,
        email: user.email,
        isPlatformAdmin: user.isPlatformAdmin,
      };
    } catch (e) {
      let email = "(invalid)";
      try {
        email = normalizeAuthEmail(body.email ?? "");
      } catch {
        /* noop */
      }
      await auditAuthEvent("login_fail", { email }, req);
      throw e;
    }
  });

  app.post("/api/auth/logout", async (req, reply) => {
    await loadSessionIfPresent(req);
    clearSessionCookie(reply);
    if (req.sessionUser) {
      await auditAuthEvent(
        "logout",
        { userId: req.sessionUser.id, email: req.sessionUser.email },
        req
      );
    }
    return { ok: true };
  });

  app.get("/api/auth/me", { preHandler: requireAuth }, async (req) => ({
    id: req.sessionUser!.id,
    email: req.sessionUser!.email,
    isPlatformAdmin: req.sessionUser!.isPlatformAdmin,
  }));
}