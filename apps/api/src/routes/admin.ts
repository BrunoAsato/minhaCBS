import type { FastifyInstance } from "fastify";
import { requirePlatformAdmin } from "../plugins/auth.js";
import { auditAuthEvent } from "../services/auth-audit.js";
import {
  adminLinkOrphanEmpresa,
  createUser,
  listClientesPlatform,
  listEmpresasSemDono,
  platformStats,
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

      admin.get("/resumo", async () => platformStats());

      admin.get("/clientes", async () => {
        const clientes = await listClientesPlatform();
        const orfas = await listEmpresasSemDono();
        return { clientes, empresasSemDono: orfas };
      });

      admin.post("/clientes", adminWriteLimit, async (req) => {
        const body = req.body as { email: string; password: string };
        const user = await createUser(body.email ?? "", body.password ?? "", {
          allowPlatformAdmin: false,
        });
        await auditAuthEvent("admin_user_created", {
          adminId: req.sessionUser!.id,
          userId: user.id,
          email: user.email,
        });
        return {
          id: user.id,
          email: user.email,
          isPlatformAdmin: user.isPlatformAdmin,
        };
      });

      admin.post<{ Params: { empresaId: string } }>(
        "/empresas/:empresaId/vincular",
        adminWriteLimit,
        async (req) => {
          const empresaId = assertUuid(req.params.empresaId, "Empresa");
          const body = req.body as { userId: string };
          const userId = assertUuid(body.userId ?? "", "Utilizador");
          await adminLinkOrphanEmpresa(userId, empresaId);
          await auditAuthEvent("admin_empresa_vinculada", {
            adminId: req.sessionUser!.id,
            userId,
            empresaId,
          });
          return { ok: true };
        }
      );
    },
    { prefix: "/api/admin" }
  );
}