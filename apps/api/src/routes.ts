import type { FastifyInstance } from "fastify";
import type { ApiTipo } from "@minhacbs/cbs-client";
import { sondarApisCbs } from "@minhacbs/cbs-client";
import { podeConsultar } from "@minhacbs/cbs-client";
import { config } from "./config.js";
import * as repo from "./services/repository.js";
import {
  consultarCbs,
  darf,
  getBearerToken,
  invalidateTokenCache,
  probeOAuthToken,
  assertIntervaloConsulta,
} from "./services/orchestrator.js";
import { normalizeRfCredentials } from "@minhacbs/cbs-client";
import { HttpError } from "./http-errors.js";
import {
  assertPfxMatchesCnpjBase,
  parsePfx,
} from "./services/pfx.js";
import { gerarCredencialReceita } from "./services/rfCredentialBot.js";
import {
  assertEmpresaAccess,
  requireAuth,
} from "./plugins/auth.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerAdminRoutes } from "./routes/admin.js";
import {
  getSolicitacaoEmpresaId,
  linkUserEmpresa,
} from "./services/users.js";
import { assertUuid } from "./validation.js";
import { auditForRequest } from "./services/request-audit.js";

function parseRfCreds(clientId: string, clientSecret: string) {
  try {
    return normalizeRfCredentials(clientId, clientSecret);
  } catch (e) {
    throw new HttpError(400, e instanceof Error ? e.message : String(e));
  }
}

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
  registerAuthRoutes(app);
  registerAdminRoutes(app);

  app.get("/api/health", async () => ({ ok: true, service: "minhacbs-api" }));

  await app.register(async (api) => {
    api.addHook("preHandler", requireAuth);

    api.get("/certificates", async () => ({
      items: [],
      message:
        "Na web você pode enviar .pfx ao servidor (modo automático) ou usar certificado local no portal (modo manual).",
    }));

    api.get("/rf/capabilities", async () => ({
      autoCredencial: config.rfAutoCredentials,
    }));

    api.post("/rf/gerar-credencial", {
      config: { rateLimit: { max: 3, timeWindow: "1 hour" } },
    }, async (req) => {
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

    api.get("/empresas", async (req) =>
      repo.listEmpresasForUser(req.sessionUser!.id)
    );

    api.post("/empresas", async (req) => {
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
      const creds = parseRfCreds(body.clientId, body.clientSecret);
      const empresa = await repo.createEmpresa({
        ...body,
        cnpjBase,
        clientId: creds.clientId,
        clientSecret: creds.clientSecret,
      });
      await linkUserEmpresa(req.sessionUser!.id, empresa.id);
      await auditForRequest(req, "empresa_criada", {
        empresaId: empresa.id,
        cnpjBase,
        razaoSocial: body.razaoSocial.trim(),
      });
      return empresa;
    });

    api.get<{ Params: { id: string } }>(
      "/empresas/:id/credencial",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        return repo.getCredencialMeta(req.params.id);
      }
    );

    api.put<{ Params: { id: string } }>(
      "/empresas/:id/credencial",
      async (req, reply) => {
        await assertEmpresaAccess(req, req.params.id);
        const empresaId = req.params.id;
        const body = req.body as { clientId: string; clientSecret: string };
        const creds = parseRfCreds(body.clientId, body.clientSecret);
        try {
          await repo.updateCredencial(
            empresaId,
            creds.clientId,
            creds.clientSecret
          );
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          throw new HttpError(
            503,
            `Não foi possível gravar as credenciais agora (${msg}). Se acabou de atualizar o site, aguarde 1 minuto e tente outra vez.`
          );
        }
        invalidateTokenCache(empresaId);
        let oauth: {
          tested: boolean;
          ok: boolean;
          expiresInSec?: number;
          error?: string;
        } = { tested: true, ok: false };
        try {
          const probe = await probeOAuthToken(
            creds.clientId,
            creds.clientSecret,
            12_000
          );
          oauth = { tested: true, ok: true, expiresInSec: probe.expiresInSec };
          await auditForRequest(req, "oauth_validacao_ok", {
            empresaId,
            expiresInSec: probe.expiresInSec,
          });
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          oauth = { tested: true, ok: false, error: msg };
          await auditForRequest(req, "oauth_validacao_falha", {
            empresaId,
            message: msg.slice(0, 500),
          });
        }
        return reply.send({
          ok: true,
          saved: true,
          clientId: creds.clientId,
          oauth,
        });
      }
    );

    api.post<{ Params: { id: string } }>(
      "/empresas/:id/credencial/verificar-apis",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        const empresaId = req.params.id;
        const meta = await repo.getCredencialMeta(empresaId);
        const secret = await repo.getClientSecret(empresaId);
        const token = await getBearerToken(empresaId, meta.clientId, secret);
        const cnpjBase = await repo.getEmpresaCnpjBase(empresaId);
        const body = (req.body ?? {}) as { tipos?: string[] };
        const filtro = (body.tipos ?? [
          "creditos",
          "debitos",
          "pagamentos",
          "recolhimentos",
        ]) as import("@minhacbs/cbs-client").ApiTipo[];
        const resultados = await sondarApisCbs(cnpjBase, token, filtro);
        await auditForRequest(req, "credencial_verificar_apis", {
          empresaId,
          resultados: resultados.map(
            (r: { tipo: string; disponivel: boolean; httpStatus: number }) => ({
              tipo: r.tipo,
              disponivel: r.disponivel,
              httpStatus: r.httpStatus,
            })
          ),
        });
        return {
          cnpjBase,
          aviso:
            "APIs disponíveis podem ter aberto solicitação na RF (cota 4/dia) ao retornar HTTP 201.",
          resultados,
        };
      }
    );

    api.post<{ Params: { id: string } }>(
      "/empresas/:id/credencial/validar",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        const empresaId = req.params.id;
        const meta = await repo.getCredencialMeta(empresaId);
        const secret = await repo.getClientSecret(empresaId);
        invalidateTokenCache(empresaId);
        try {
          const probe = await probeOAuthToken(meta.clientId, secret);
          await auditForRequest(req, "oauth_validacao_ok", {
            empresaId,
            expiresInSec: probe.expiresInSec,
          });
          return { ok: true, expiresInSec: probe.expiresInSec };
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          await auditForRequest(req, "oauth_validacao_falha", {
            empresaId,
            message: msg.slice(0, 500),
          });
          throw new HttpError(400, msg);
        }
      }
    );

    api.put<{ Params: { id: string } }>(
      "/empresas/:id/certificado",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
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

    api.delete<{ Params: { id: string } }>(
      "/empresas/:id/certificado",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        await repo.clearCertificadoServidor(req.params.id);
        return { ok: true };
      }
    );

    api.post<{ Params: { id: string } }>(
      "/empresas/:id/credencial/regenerar-automatica",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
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
        const creds = parseRfCreds(cred.clientId, cred.clientSecret);
        await repo.updateCredencial(
          req.params.id,
          creds.clientId,
          creds.clientSecret
        );
        invalidateTokenCache(req.params.id);
        return { ok: true, clientId: creds.clientId, portal: cred.portal };
      }
    );

    api.get<{ Params: { id: string } }>(
      "/empresas/:id/quotas",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        return repo.getQuotas(req.params.id);
      }
    );

    api.get<{ Params: { id: string } }>(
      "/empresas/:id/dados-cbs",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        return repo.listDadosCbsAtual(req.params.id);
      }
    );

    api.get<{ Params: { id: string; tipoApi: string } }>(
      "/empresas/:id/dados-cbs/:tipoApi",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        const row = await repo.getDadosCbsAtual(
          req.params.id,
          req.params.tipoApi
        );
        if (!row) {
          return { data: null, updatedAt: null, tiquete: null, geradoEm: null };
        }
        return row;
      }
    );

    api.get<{ Params: { id: string } }>(
      "/empresas/:id/solicitacoes",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        return repo.listSolicitacoes(req.params.id);
      }
    );

    api.get<{ Params: { id: string } }>(
      "/solicitacoes/:id/snapshot",
      async (req) => {
        assertUuid(req.params.id, "Solicitação");
        const empresaId = await getSolicitacaoEmpresaId(req.params.id);
        if (!empresaId) throw new Error("Snapshot não encontrado");
        await assertEmpresaAccess(req, empresaId);
        const data = await repo.getSnapshot(req.params.id);
        if (!data) throw new Error("Snapshot não encontrado");
        return data;
      }
    );

    api.get<{ Params: { id: string }; Querystring: { tipo: string } }>(
      "/empresas/:id/diff",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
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

    api.get<{ Params: { id: string } }>(
      "/empresas/:id/alertas",
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        return repo.listAlertas(req.params.id);
      }
    );

    api.post<{ Params: { id: string } }>(
      "/empresas/:id/consultas",
      { config: { rateLimit: { max: 24, timeWindow: "1 hour" } } },
      async (req) => {
        await assertEmpresaAccess(req, req.params.id);
        const body = req.body as { tipoApi: string };
        const empresaId = req.params.id;
        const data = repo.hojeLocal();
        const count = await repo.quotaCount(empresaId, body.tipoApi, data);
        if (!podeConsultar(count)) {
          const msg = `Cota diária esgotada para ${body.tipoApi} (máximo 4 por dia)`;
          await auditForRequest(req, "consulta_recusada_cota", {
            empresaId,
            tipoApi: body.tipoApi,
            quotaAntes: count,
            message: msg,
          });
          throw new Error(msg);
        }

        assertIntervaloConsulta(empresaId);

        const meta = await repo.getCredencialMeta(empresaId);
        const secret = await repo.getClientSecret(empresaId);
        const token = await getBearerToken(empresaId, meta.clientId, secret);
        const cnpjBase = await repo.getEmpresaCnpjBase(empresaId);
        const solId = await repo.insertSolicitacao(
          empresaId,
          body.tipoApi,
          "EM_PROCESSAMENTO"
        );
        const started = Date.now();

        await auditForRequest(req, "consulta_iniciada", {
          empresaId,
          tipoApi: body.tipoApi,
          cnpjBase,
          solicitacaoId: solId,
          quotaAntes: count,
        });
        req.log.info(
          {
            empresaId,
            tipoApi: body.tipoApi,
            solicitacaoId: solId,
            userId: req.sessionUser?.id,
          },
          "consulta_rf_iniciada"
        );

        try {
          const tipo = asApiTipo(body.tipoApi);
          const result = await consultarCbs(tipo, cnpjBase, token, {
            onTiquete: (tiquete) => {
              void repo.updateSolicitacao(solId, "EM_PROCESSAMENTO", {
                tiquete,
              });
            },
            onPoll: (status) => {
              req.log.debug(
                { solicitacaoId: solId, status },
                "consulta_rf_situacao"
              );
              if (status === "EM_PROCESSAMENTO" || status === "PENDENTE") {
                void repo.updateSolicitacao(solId, status);
              }
            },
          });
          const durationMs = Date.now() - started;
          await repo.incrementQuota(empresaId, body.tipoApi, data);
          await repo.updateSolicitacao(solId, "CONCLUIDA", {
            tiquete: result.tiquete,
          });
          await repo.saveSnapshot(solId, result.data);
          await repo.upsertDadosCbsAtual(
            empresaId,
            body.tipoApi,
            solId,
            result.data,
            result.tiquete
          );
          await auditForRequest(req, "consulta_concluida", {
            empresaId,
            tipoApi: body.tipoApi,
            solicitacaoId: solId,
            tiquete: result.tiquete,
            durationMs,
            cnpjBase,
          });
          req.log.info(
            {
              empresaId,
              tipoApi: body.tipoApi,
              solicitacaoId: solId,
              tiquete: result.tiquete,
              durationMs,
            },
            "consulta_rf_concluida"
          );
          return {
            solicitacaoId: solId,
            tiquete: result.tiquete,
            data: result.data,
          };
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          const durationMs = Date.now() - started;
          await repo.updateSolicitacao(solId, "ERRO", {
            codigoErro: "ERRO",
            mensagem: msg.slice(0, 4000),
          });
          await auditForRequest(req, "consulta_erro", {
            empresaId,
            tipoApi: body.tipoApi,
            solicitacaoId: solId,
            durationMs,
            message: msg.slice(0, 500),
            cnpjBase,
          });
          req.log.warn(
            {
              empresaId,
              tipoApi: body.tipoApi,
              solicitacaoId: solId,
              durationMs,
              err: msg,
            },
            "consulta_rf_erro"
          );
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

    api.post("/feedback", {
      config: { rateLimit: { max: 12, timeWindow: "1 hour" } },
    }, async (req) => {
      const body = req.body as {
        tipo?: string;
        mensagem?: string;
        contatoResposta?: string;
        empresaId?: string;
      };
      const tipoRaw = (body.tipo ?? "").trim().toLowerCase();
      const tipos: Array<"sugestao" | "elogio" | "reclamacao"> = [
        "sugestao",
        "elogio",
        "reclamacao",
      ];
      if (!tipos.includes(tipoRaw as (typeof tipos)[number])) {
        throw new HttpError(400, "Escolha o tipo: sugestão, elogio ou reclamação.");
      }
      const mensagem = (body.mensagem ?? "").trim();
      if (mensagem.length < 10) {
        throw new HttpError(400, "Descreva com pelo menos 10 caracteres.");
      }
      if (mensagem.length > 4000) {
        throw new HttpError(400, "Mensagem muito longa (máx. 4000 caracteres).");
      }
      const contato = (body.contatoResposta ?? "").trim().slice(0, 200) || null;
      let empresaId: string | null = null;
      if (body.empresaId?.trim()) {
        const eid = assertUuid(body.empresaId.trim(), "Empresa");
        await assertEmpresaAccess(req, eid);
        empresaId = eid;
      }
      const tipo = tipoRaw as "sugestao" | "elogio" | "reclamacao";
      const saved = await repo.insertClienteFeedback({
        userId: req.sessionUser!.id,
        empresaId,
        tipo,
        mensagem,
        contatoResposta: contato,
      });
      await auditForRequest(req, "cliente_feedback", {
        feedbackId: saved.id,
        tipo,
        empresaId,
        mensagemPreview: mensagem.slice(0, 240),
        contatoResposta: contato ?? undefined,
      });
      return { ok: true, id: saved.id };
    });

    api.post<{ Params: { id: string } }>("/empresas/:id/darf", async (req) => {
      await assertEmpresaAccess(req, req.params.id);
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
      const started = Date.now();
      try {
        const out = await darf(
          body.modo,
          body.cnpj14.replace(/\D/g, ""),
          {
            pa: body.pa,
            opcaoPagamento: body.opcaoPagamento as
              | "PAGAMENTO_TOTAL"
              | "PAGAMENTO_PARCIAL",
            valorDarfParcial: body.valorDarfParcial,
          },
          token
        );
        await auditForRequest(req, "darf_ok", {
          empresaId,
          modo: body.modo,
          pa: body.pa,
          durationMs: Date.now() - started,
        });
        return out;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await auditForRequest(req, "darf_erro", {
          empresaId,
          modo: body.modo,
          pa: body.pa,
          durationMs: Date.now() - started,
          message: msg.slice(0, 500),
        });
        throw e;
      }
    });
  }, { prefix: "/api" });
}