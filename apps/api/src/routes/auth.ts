import type { FastifyInstance } from "fastify";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
} from "../plugins/auth.js";
import { loginUser, registerUser } from "../services/users.js";

export function registerAuthRoutes(app: FastifyInstance) {
  app.post("/api/auth/register", async (req, reply) => {
    const body = req.body as { email: string; password: string };
    const user = await registerUser(body.email ?? "", body.password ?? "");
    setSessionCookie(reply, app, user);
    return { id: user.id, email: user.email, isPlatformAdmin: user.isPlatformAdmin };
  });

  app.post("/api/auth/login", async (req, reply) => {
    const body = req.body as { email: string; password: string };
    const user = await loginUser(body.email ?? "", body.password ?? "");
    setSessionCookie(reply, app, user);
    return { id: user.id, email: user.email, isPlatformAdmin: user.isPlatformAdmin };
  });

  app.post("/api/auth/logout", async (_req, reply) => {
    clearSessionCookie(reply);
    return { ok: true };
  });

  app.get("/api/auth/me", { preHandler: requireAuth }, async (req) => ({
    id: req.sessionUser!.id,
    email: req.sessionUser!.email,
    isPlatformAdmin: req.sessionUser!.isPlatformAdmin,
  }));
}