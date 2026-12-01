import type { FastifyInstance } from "fastify";
import type { ApiTipo } from "@minhacbs/cbs-client";
import { podeConsultar } from "@minhacbs/cbs-client";
import { config } from "./config.js";
import * as repo from "./services/repository.js";
import { consultarCbs, darf, getBearerToken } from "./services/orchestrator.js";
import {
  assertPfxMatchesCnpjBase,
  parsePfx,
} from "./services/pfx.js";
import { gerarCredencialReceita } from "./services/rfCredentialBot.js";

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

async function readCertificadoMultipart(
  req: { parts: () => AsyncIterableIterator<import("@fastify/multipart").Multipart> },
  cnpjBaseOpcional?: string
) {
  let pfx: Buffer | null = null;
  let password = "";
  let nomeCredencial = "";
  let cnpjBase = cnpjBaseOpcional ?? "";

  for await (const part of req.parts()) {
    if (part.type === "file" && part.fieldname === "certificado") {
      const chunks: Buffer[] = [];
      for await (const c of part.file) chunks.push(c);
      pfx = Buffer.concat(chunks);
    } else if (part.type === "field") {
      const v = String(part.value ?? "");
      if (part.fieldname === "senha") password = v;
      if (part.fieldname === "nomeCredencial") nomeCredencial = v;
      if (part.fieldname === "cnpjBase") cnpjBase = v.replace(/\D/g, "").slice(0, 8);
    }
  }

  if (!pfx?.length) throw new Error("Envie o arquivo .pfx ou .p12 no campo certificado.");
  if (!password) throw new Error("Informe a senha do certificado.");

  const info = parsePfx(pfx, password);
  if (cnpjBase.length === 8) assertPfxMatchesCnpjBase(info, cnpjBase);

  const nome =
    nomeCredencial.trim() ||
    `minhaCBS-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;

  return { pfx, password, info, nomeCredencial: nome };
}

export async function registerRoutes(app: FastifyInstance) {
  app.get("/api/health", async () => ({ ok: true, service: "minhacbs-api" }));

  app.get("/api/certificates", async () => ({
    items: [],
    message:
      "Na web você pode enviar .pfx ao servidor (modo automático) ou usar certificado local no portal (modo manual).",
  }));

  app.get("/api/rf/capabilities", async () => ({
    autoCredencial: config.rfAutoCredentials,
  }));

  app.post("/api/rf/gerar-credencial", async (req) => {
    if (!config.rfAutoCredentials) {
      throw new Error(
        "Geração automática desativada no servidor (RF_AUTO_CREDENTIALS=false)."
      );
    }
    const { pfx, password, info, nomeCredencial } =
      await readCertificadoMultipart(req);
    const cred = await gerarCredencialReceita({
      pfx,
      passphrase: password,
      nomeCredencial,
    });
    return {
      ...cred,
      certThumbprint: info.thumbprint,
      cnpjRaiz: info.cnpjRaiz,
      cnpj14: info.cnpj14,
      certNotAfter: info.notAfter?.toISOString(),
    };
  });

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

  app.put<{ Params: { id: string } }>(
    "/api/empresas/:id/certificado",
    async (req) => {
      const cnpjBase = await repo.getEmpresaCnpjBase(req.params.id);
      const { pfx, password, info } = await readCertificadoMultipart(
        req,
        cnpjBase
      );
      await repo.setCertificadoServidor(req.params.id, pfx, password);
      await repo.updateCertThumbprint(req.params.id, info.thumbprint);
      return { ok: true, certThumbprint: info.thumbprint };
    }
  );

  app.delete<{ Params: { id: string } }>(
    "/api/empresas/:id/certificado",
    async (req) => {
      await repo.clearCertificadoServidor(req.params.id);
      return { ok: true };
    }
  );

  app.post<{ Params: { id: string } }>(
    "/api/empresas/:id/credencial/regenerar-automatica",
    async (req) => {
      if (!config.rfAutoCredentials) {
        throw new Error(
          "Geração automática desativada no servidor (RF_AUTO_CREDENTIALS=false)."
        );
      }
      const stored = await repo.getCertificadoServidor(req.params.id);
      if (!stored) {
        throw new Error(
          "Nenhum certificado armazenado neste servidor. Envie o .pfx em Configurações."
        );
      }
      const nome = `minhaCBS-renov-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
      const cred = await gerarCredencialReceita({
        pfx: stored.pfx,
        passphrase: stored.password,
        nomeCredencial: nome,
      });
      await repo.updateCredencial(
        req.params.id,
        cred.clientId,
        cred.clientSecret
      );
      return { ok: true, clientId: cred.clientId, portal: cred.portal };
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