import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import { requirePlatformAdmin } from "../plugins/auth.js";
import { auditAuthEvent } from "../services/auth-audit.js";
import {
  getClienteDetalhe,
  listAuditoria,
  listEmpresasPlatform,
  platformStatsExtended,
} from "../services/admin-platform.js";
import { listClienteFeedback } from "../services/repository.js";
import {
  adminLinkOrphanEmpresa,
  adminResetUserPassword,
  createUser,
  listClientesPlatform,
  listEmpresasSemDono,
} from "../services/users.js";
import { assertUuid } from "../validation.js";

const adminWriteLimit = {
  config: {
    rateLimit: {
      max: 30,
      timeWindow: "15 minutes",
    },
  },
};

export function registerAdminRoutes(app: FastifyInstance) {
  app.register(
    async (admin) => {
      admin.addHook("preHandler", requirePlatformAdmin);

      admin.get("/resumo", async () => platformStatsExtended());

      admin.get("/sistema", async () => ({
        registrationOpen: config.registrationOpen,
        rfAutoCredentials: config.rfAutoCredentials,
        cookieSecure: config.cookieSecure,
        publicUrl: config.publicUrl,
      }));

      admin.get("/auditoria", async (req) => {
        const q = req.query as { limit?: string };
        const limit = q.limit ? Number(q.limit) : 80;
        return listAuditoria(Number.isFinite(limit) ? limit : 80);
      });

      admin.get("/feedback", async (req) => {
        const q = req.query as { limit?: string };
        const limit = q.limit ? Number(q.limit) : 100;
        return listClienteFeedback(Number.isFinite(limit) ? limit : 100);
      });

      admin.get("/empresas", async () => listEmpresasPlatform());

      admin.get("/clientes", async () => {
        const clientes = await listClientesPlatform();
        const orfas = await listEmpresasSemDono();
        return { clientes, empresasSemDono: orfas };
      });

      admin.get<{ Params: { userId: string } }>(
        "/clientes/:userId",
        async (req) => getClienteDetalhe(assertUuid(req.params.userId, "Utilizador"))
      );

      admin.post("/clientes", adminWriteLimit, async (req) => {
        const body = req.body as { email: string; password: string };
        const user = await createUser(body.email ?? "", body.password ?? "", {
          allowPlatformAdmin: false,
        });
        await auditAuthEvent(
          "admin_user_created",
          {
            adminId: req.sessionUser!.id,
            userId: user.id,
            email: user.email,
          },
          req
        );
        return {
          id: user.id,
          email: user.email,
          isPlatformAdmin: user.isPlatformAdmin,
        };
      });

      admin.put<{ Params: { userId: string } }>(
        "/clientes/:userId/senha",
        adminWriteLimit,
        async (req) => {
          const userId = assertUuid(req.params.userId, "Utilizador");
          const body = req.body as { password: string };
          await adminResetUserPassword(userId, body.password ?? "");
          await auditAuthEvent(
            "admin_password_reset",
            { adminId: req.sessionUser!.id, userId },
            req
          );
          return { ok: true };
        }
      );

      admin.post<{ Params: { empresaId: string } }>(
        "/empresas/:empresaId/vincular",
        adminWriteLimit,
        async (req) => {
          const empresaId = assertUuid(req.params.empresaId, "Empresa");
          const body = req.body as { userId: string };
          const userId = assertUuid(body.userId ?? "", "Utilizador");
          await adminLinkOrphanEmpresa(userId, empresaId);
          await auditAuthEvent(
            "admin_empresa_vinculada",
            { adminId: req.sessionUser!.id, userId, empresaId },
            req
          );
          return { ok: true };
        }
      );
    },
    { prefix: "/api/admin" }
  );
}