import type { FastifyInstance } from "fastify";
import type { ApiTipo } from "@minhacbs/cbs-client";
import { podeConsultar } from "@minhacbs/cbs-client";
import * as repo from "./services/repository.js";
import { consultarCbs, darf, getBearerToken } from "./services/orchestrator.js";

function asApiTipo(tipo: string): ApiTipo {
  const allowed: ApiTipo[] = [
    "debitos",
    "creditos",
    "pagamentos",
    "recolhimentos",
  ];
  if (!allowed.includes(tipo as ApiTipo)) {
    throw new Error(`tipo de API inválido: ${tipo}`);
  }
  return tipo as ApiTipo;
}

export async function registerRoutes(app: FastifyInstance) {
  app.get("/api/health", async () => ({ ok: true, service: "minhacbs-api" }));

  app.get("/api/certificates", async () => ({
    items: [],
    message:
      "Listagem de certificado ICP-Brasil é feita no navegador/desktop local. Na web, use o portal RF com o certificado instalado.",
  }));

  app.get("/api/empresas", async () => repo.listEmpresas());

  app.post("/api/empresas", async (req) => {
    const body = req.body as {
      cnpjBase: string;
      razaoSocial: string;
      cnpjCompleto?: string;
      certThumbprint?: string;
      clientId: string;
      clientSecret: string;
      ambiente?: string;
    };
    const cnpjBase = body.cnpjBase.replace(/\D/g, "").slice(0, 8);
    if (cnpjBase.length !== 8) throw new Error("CNPJ base deve ter 8 dígitos");
    return repo.createEmpresa({ ...body, cnpjBase });
  });

  app.get<{ Params: { id: string } }>(
    "/api/empresas/:id/credencial",
    async (req) => repo.getCredencialMeta(req.params.id)
  );

  app.put<{ Params: { id: string } }>(
    "/api/empresas/:id/credencial",
    async (req) => {
      const body = req.body as { clientId: string; clientSecret: string };
      await repo.updateCredencial(
        req.params.id,
        body.clientId,
        body.clientSecret
      );
      return { ok: true };
    }
  );

  app.get<{ Params: { id: string } }>(
    "/api/empresas/:id/quotas",
    async (req) => repo.getQuotas(req.params.id)
  );

  app.get<{ Params: { id: string } }>(
    "/api/empresas/:id/solicitacoes",
    async (req) => repo.listSolicitacoes(req.params.id)
  );

  app.get<{ Params: { id: string } }>(
    "/api/solicitacoes/:id/snapshot",
    async (req) => {
      const data = await repo.getSnapshot(req.params.id);
      if (!data) throw new Error("Snapshot não encontrado");
      return data;
    }
  );

  app.get<{ Params: { id: string }; Querystring: { tipo: string } }>(
    "/api/empresas/:id/diff",
    async (req) => {
      const snaps = await repo.latestSnapshots(
        req.params.id,
        req.query.tipo,
        2
      );
      if (snaps.length < 2) {
        return { message: "Necessário pelo menos 2 consultas concluídas" };
      }
      return {
        anteriorGeradoEm: snaps[1].gerado_em,
        atualGeradoEm: snaps[0].gerado_em,
        anterior: snaps[1].json_blob,
        atual: snaps[0].json_blob,
      };
    }
  );

  app.get<{ Params: { id: string } }>(
    "/api/empresas/:id/alertas",
    async (req) => repo.listAlertas(req.params.id)
  );

  app.post<{ Params: { id: string } }>(
    "/api/empresas/:id/consultas",
    async (req) => {
      const body = req.body as { tipoApi: string };
      const empresaId = req.params.id;
      const data = repo.hojeLocal();
      const count = await repo.quotaCount(empresaId, body.tipoApi, data);
      if (!podeConsultar(count)) {
        throw new Error(
          `Cota diária esgotada para ${body.tipoApi} (máximo 4 por dia)`
        );
      }

      const meta = await repo.getCredencialMeta(empresaId);
      const secret = await repo.getClientSecret(empresaId);
      const token = await getBearerToken(empresaId, meta.clientId, secret);
      const cnpjBase = await repo.getEmpresaCnpjBase(empresaId);
      const solId = await repo.insertSolicitacao(
        empresaId,
        body.tipoApi,
        "EM_PROCESSAMENTO"
      );

      try {
        const tipo = asApiTipo(body.tipoApi);
        const result = await consultarCbs(tipo, cnpjBase, token, (status) => {
          if (status === "EM_PROCESSAMENTO") {
            void repo.updateSolicitacao(solId, status);
          }
        });
        await repo.incrementQuota(empresaId, body.tipoApi, data);
        await repo.updateSolicitacao(solId, "CONCLUIDA", {
          tiquete: result.tiquete,
        });
        await repo.saveSnapshot(solId, result.data);
        await repo.audit("consulta_concluida", {
          empresaId,
          tipo: body.tipoApi,
        });
        return {
          solicitacaoId: solId,
          tiquete: result.tiquete,
          data: result.data,
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await repo.updateSolicitacao(solId, "ERRO", {
          codigoErro: "ERRO",
          mensagem: msg,
        });
        if (msg.toLowerCase().includes("expirad")) {
          await repo.insertAlerta(
            empresaId,
            "erro",
            "Solicitação expirada",
            msg
          );
        }
        throw e;
      }
    }
  );

  app.post<{ Params: { id: string } }>("/api/empresas/:id/darf", async (req) => {
    const body = req.body as {
      cnpj14: string;
      pa: string;
      opcaoPagamento: string;
      valorDarfParcial?: number;
      modo: "pcont" | "rad";
    };
    const empresaId = req.params.id;
    const meta = await repo.getCredencialMeta(empresaId);
    const secret = await repo.getClientSecret(empresaId);
    const token = await getBearerToken(empresaId, meta.clientId, secret);
    return darf(
      body.modo,
      body.cnpj14.replace(/\D/g, ""),
      {
        pa: body.pa,
        opcaoPagamento: body.opcaoPagamento as "PAGAMENTO_TOTAL" | "PAGAMENTO_PARCIAL",
        valorDarfParcial: body.valorDarfParcial,
      },
      token
    );
  });
}