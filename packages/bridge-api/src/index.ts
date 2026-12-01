/** Tipos espelhando comandos Tauri / Bridge local. */

export interface CertificateInfo {
  id: string;
  subject: string;
  issuer: string;
  notBefore: string;
  notAfter: string;
  cnpj?: string;
  tipo: "A1" | "A3" | "desconhecido";
}

export interface Empresa {
  id: string;
  cnpjBase: string;
  razaoSocial: string;
  cnpjCompleto?: string;
  certThumbprint?: string;
  createdAt: string;
}

export interface CredencialMeta {
  empresaId: string;
  clientId: string;
  hasSecret: boolean;
  ambiente: string;
}

export interface SolicitacaoJob {
  id: string;
  empresaId: string;
  tipoApi: string;
  tiquete?: string;
  status: string;
  tEaSegundos?: number;
  codigoErro?: string;
  mensagem?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuotaInfo {
  tipoApi: string;
  count: number;
  restante: number;
  data?: string;
}

export interface AppAlert {
  id: string;
  nivel: "info" | "aviso" | "erro";
  titulo: string;
  mensagem: string;
  createdAt?: string;
}