import { invoke } from "@tauri-apps/api/core";
import type {
  AppAlert,
  CertificateInfo,
  CredencialMeta,
  Empresa,
  QuotaInfo,
  SolicitacaoJob,
} from "@minhacbs/bridge-api";

export const api = {
  listCertificates: () => invoke<CertificateInfo[]>("list_certificates"),
  createEmpresa: (input: {
    cnpjBase: string;
    razaoSocial: string;
    cnpjCompleto?: string;
    certThumbprint?: string;
    clientId: string;
    clientSecret: string;
    ambiente?: string;
  }) => invoke<Empresa>("create_empresa", { input }),
  listEmpresas: () => invoke<Empresa[]>("list_empresas_cmd"),
  getCredencial: (empresaId: string) =>
    invoke<CredencialMeta>("get_credencial", { empresaId }),
  updateCredencial: (empresaId: string, clientId: string, clientSecret: string) =>
    invoke<void>("update_credencial", { empresaId, clientId, clientSecret }),
  getQuotas: (empresaId: string) =>
    invoke<QuotaInfo[]>("get_quotas", { empresaId }),
  iniciarConsulta: (empresaId: string, tipoApi: string) =>
    invoke<{ solicitacaoId: string; tiquete: string; data: unknown }>(
      "iniciar_consulta",
      { input: { empresaId, tipoApi } }
    ),
  listSolicitacoes: (empresaId: string) =>
    invoke<SolicitacaoJob[]>("list_solicitacoes_cmd", { empresaId }),
  getSnapshot: (solicitacaoId: string) =>
    invoke<unknown>("get_snapshot", { solicitacaoId }),
  listAlertas: (empresaId: string) =>
    invoke<AppAlert[]>("list_alertas_cmd", { empresaId }),
  diffSnapshots: (empresaId: string, tipoApi: string) =>
    invoke<unknown>("diff_snapshots_cmd", { empresaId, tipoApi }),
  gerarDarf: (input: {
    empresaId: string;
    cnpj14: string;
    pa: string;
    opcaoPagamento: string;
    valorDarfParcial?: number;
    modo: "pcont" | "rad";
  }) => invoke<unknown>("gerar_darf", { input }),
  openPortalRf: (url?: string) => invoke<void>("open_portal_rf", { url }),
  checkCertExpiry: () =>
    invoke<Array<{ subject: string; diasRestantes: number; notAfter: string }>>(
      "check_cert_expiry"
    ),
};