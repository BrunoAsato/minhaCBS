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
  const headers = new Headers(init?.headers);
  if (init?.body != null && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const rawText = await res.text();
  let data: Record<string, unknown> = {};
  if (rawText) {
    if (rawText.trimStart().startsWith("<")) {
      throw new Error(
        res.status === 502 || res.status === 503
          ? "Servidor temporariamente indisponível (manutenção ou reinício). Aguarde ~1 minuto e tente novamente."
          : `Resposta inesperada do servidor (HTTP ${res.status}).`
      );
    }
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      if (!res.ok) {
        throw new Error(
          res.status === 429
            ? "Muitas requisições em sequência. Aguarde cerca de 1 minuto e tente novamente."
            : rawText.slice(0, 240) || `HTTP ${res.status}`
        );
      }
      throw new Error(`Resposta inválida do servidor (${res.status}).`);
    }
  }
  if (!res.ok) {
    const serverMsg =
      (data.message as string | undefined) ??
      (data.error as string | undefined);
    if (serverMsg) {
      throw new Error(serverMsg);
    }
    throw new Error(
      res.status === 429
        ? "Muitas requisições em sequência. Aguarde cerca de 1 minuto e tente novamente."
        : `HTTP ${res.status}`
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

export type AuthUser = {
  id: string;
  email: string;
  isPlatformAdmin: boolean;
};

export type ClienteFeedbackTipo = "sugestao" | "elogio" | "reclamacao";

export type ClienteFeedbackItem = {
  id: string;
  tipo: ClienteFeedbackTipo;
  mensagem: string;
  contatoResposta: string | null;
  createdAt: string;
  userEmail: string;
  empresaRazao: string | null;
  empresaCnpj: string | null;
};

export type AdminClientesResponse = {
  clientes: Array<{
    id: string;
    email: string;
    createdAt: string;
    isPlatformAdmin: boolean;
    empresas: Array<{
      id: string;
      razaoSocial: string;
      cnpjBase: string;
      createdAt: string;
    }>;
  }>;
  empresasSemDono: Array<{
    id: string;
    razaoSocial: string;
    cnpjBase: string;
    createdAt: string;
  }>;
};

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
  me: () => request<AuthUser>("/api/auth/me"),
  login: (email: string, password: string) =>
    request<AuthUser>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, password: string) =>
    request<AuthUser>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () =>
    request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  adminResumo: () =>
    request<{
      totalUsers: number;
      totalEmpresas: number;
      empresasSemDono: number;
      consultas24h: number;
      novosUsuarios7d: number;
      novasEmpresas7d: number;
    }>("/api/admin/resumo"),
  adminSistema: () =>
    request<{
      registrationOpen: boolean;
      rfAutoCredentials: boolean;
      cookieSecure: boolean;
      publicUrl: string;
    }>("/api/admin/sistema"),
  enviarFeedback: (input: {
    tipo: ClienteFeedbackTipo;
    mensagem: string;
    contatoResposta?: string;
    empresaId?: string;
  }) =>
    request<{ ok: boolean; id: string }>("/api/feedback", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  adminFeedback: (limit = 100) =>
    request<ClienteFeedbackItem[]>(`/api/admin/feedback?limit=${limit}`),
  adminAuditoria: (limit = 80) =>
    request<
      Array<{
        actor: string;
        acao: string;
        metadata: Record<string, unknown> | null;
        createdAt: string;
      }>
    >(`/api/admin/auditoria?limit=${limit}`),
  adminEmpresas: () =>
    request<
      Array<{
        id: string;
        razaoSocial: string;
        cnpjBase: string;
        createdAt: string;
        ownerEmail: string | null;
        ownerId: string | null;
      }>
    >("/api/admin/empresas"),
  adminClientes: () => request<AdminClientesResponse>("/api/admin/clientes"),
  adminResetSenha: (userId: string, password: string) =>
    request<{ ok: boolean }>(`/api/admin/clientes/${userId}/senha`, {
      method: "PUT",
      body: JSON.stringify({ password }),
    }),
  adminCriarCliente: (email: string, password: string) =>
    request<AuthUser>("/api/admin/clientes", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  adminVincularEmpresa: (empresaId: string, userId: string) =>
    request<{ ok: boolean }>(`/api/admin/empresas/${empresaId}/vincular`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),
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
    request<{
      ok: boolean;
      clientId: string;
      oauth?: {
        tested: boolean;
        ok: boolean;
        expiresInSec?: number;
        error?: string;
      };
    }>(`/api/empresas/${empresaId}/credencial`, {
      method: "PUT",
      body: JSON.stringify({ clientId, clientSecret }),
    }),
  validarCredencialOAuth: (empresaId: string) =>
    request<{ ok: boolean; expiresInSec: number }>(
      `/api/empresas/${empresaId}/credencial/validar`,
      { method: "POST" }
    ),
  verificarApisCredencial: (empresaId: string) =>
    request<{
      cnpjBase: string;
      aviso: string;
      resultados: Array<{
        tipo: string;
        httpStatus: number;
        disponivel: boolean;
        detalhe?: string;
      }>;
    }>(`/api/empresas/${empresaId}/credencial/verificar-apis`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  getQuotas: (empresaId: string) =>
    request<QuotaInfo[]>(`/api/empresas/${empresaId}/quotas`),
  getDadosCbsAtual: (empresaId: string, tipoApi: string) =>
    request<{
      data: unknown;
      updatedAt: string | null;
      tiquete: string | null;
      geradoEm: string | null;
      solicitacaoId?: string | null;
    }>(`/api/empresas/${empresaId}/dados-cbs/${encodeURIComponent(tipoApi)}`),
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