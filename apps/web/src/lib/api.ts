import type {
  AppAlert,
  CertificateInfo,
  CredencialMeta,
  Empresa,
  QuotaInfo,
  SolicitacaoJob,
} from "@minhacbs/bridge-api";

const base =
  import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

async function request<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { message?: string; error?: string }).message ??
        (data as { error?: string }).error ??
        `HTTP ${res.status}`
    );
  }
  return data as T;
}

async function requestForm<T>(path: string, form: FormData, method = "POST") {
  const res = await fetch(`${base}${path}`, {
    method,
    body: form,
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { message?: string }).message ??
        (data as { error?: string }).error ??
        `HTTP ${res.status}`
    );
  }
  return data as T;
}

export type GerarCredencialAutoResult = {
  clientId: string;
  clientSecret: string;
  portal: string;
  certThumbprint: string;
  cnpjRaiz?: string;
  cnpj14?: string;
  certNotAfter?: string;
};

export const api = {
  listCertificates: async () => {
    const r = await request<{ items: CertificateInfo[]; message?: string }>(
      "/api/certificates"
    );
    return r.items;
  },
  getRfCapabilities: () =>
    request<{ autoCredencial: boolean }>("/api/rf/capabilities"),
  gerarCredencialAutomatica: (input: {
    file: File;
    senha: string;
    cnpjBase?: string;
    nomeCredencial?: string;
  }) => {
    const form = new FormData();
    form.append("certificado", input.file);
    form.append("senha", input.senha);
    if (input.cnpjBase) form.append("cnpjBase", input.cnpjBase);
    if (input.nomeCredencial) form.append("nomeCredencial", input.nomeCredencial);
    return requestForm<GerarCredencialAutoResult>("/api/rf/gerar-credencial", form);
  },
  uploadCertificadoServidor: (empresaId: string, file: File, senha: string) => {
    const form = new FormData();
    form.append("certificado", file);
    form.append("senha", senha);
    return requestForm<{ ok: boolean; certThumbprint: string }>(
      `/api/empresas/${empresaId}/certificado`,
      form,
      "PUT"
    );
  },
  removerCertificadoServidor: (empresaId: string) =>
    request<void>(`/api/empresas/${empresaId}/certificado`, { method: "DELETE" }),
  regenerarCredencialAutomatica: (empresaId: string) =>
    request<{ ok: boolean; clientId: string; portal: string }>(
      `/api/empresas/${empresaId}/credencial/regenerar-automatica`,
      { method: "POST" }
    ),
  createEmpresa: (input: {
    cnpjBase: string;
    razaoSocial: string;
    cnpjCompleto?: string;
    certThumbprint?: string;
    clientId: string;
    clientSecret: string;
    ambiente?: string;
  }) =>
    request<Empresa>("/api/empresas", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  listEmpresas: () => request<Empresa[]>("/api/empresas"),
  getCredencial: (empresaId: string) =>
    request<CredencialMeta>(`/api/empresas/${empresaId}/credencial`),
  updateCredencial: (empresaId: string, clientId: string, clientSecret: string) =>
    request<void>(`/api/empresas/${empresaId}/credencial`, {
      method: "PUT",
      body: JSON.stringify({ clientId, clientSecret }),
    }),
  getQuotas: (empresaId: string) =>
    request<QuotaInfo[]>(`/api/empresas/${empresaId}/quotas`),
  iniciarConsulta: (empresaId: string, tipoApi: string) =>
    request<{ solicitacaoId: string; tiquete: string; data: unknown }>(
      `/api/empresas/${empresaId}/consultas`,
      { method: "POST", body: JSON.stringify({ tipoApi }) }
    ),
  listSolicitacoes: (empresaId: string) =>
    request<SolicitacaoJob[]>(`/api/empresas/${empresaId}/solicitacoes`),
  getSnapshot: (solicitacaoId: string) =>
    request<unknown>(`/api/solicitacoes/${solicitacaoId}/snapshot`),
  listAlertas: (empresaId: string) =>
    request<AppAlert[]>(`/api/empresas/${empresaId}/alertas`),
  diffSnapshots: (empresaId: string, tipoApi: string) =>
    request<unknown>(`/api/empresas/${empresaId}/diff?tipo=${encodeURIComponent(tipoApi)}`),
  gerarDarf: (input: {
    empresaId: string;
    cnpj14: string;
    pa: string;
    opcaoPagamento: string;
    valorDarfParcial?: number;
    modo: "pcont" | "rad";
  }) =>
    request<unknown>(`/api/empresas/${input.empresaId}/darf`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  openPortalRf: (url?: string) => {
    window.open(url ?? "https://servicos.receitafederal.gov.br", "_blank");
    return Promise.resolve();
  },
  checkCertExpiry: async () => [] as Array<{
    subject: string;
    diasRestantes: number;
    notAfter: string;
  }>,
};