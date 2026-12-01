import type { FastifyInstance } from "fastify";
import { requirePlatformAdmin } from "../plugins/auth.js";
import {
  listClientesPlatform,
  listEmpresasSemDono,
  platformStats,
} from "../services/users.js";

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
    },
    { prefix: "/api/admin" }
  );
}