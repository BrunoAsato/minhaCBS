export const RF_API_BASE = "https://api.receitafederal.gov.br/apuracao-cbs/v2";
export const RF_TOKEN_URL = "https://api.receitafederal.gov.br/token";

export type ApiTipo =
  | "debitos"
  | "creditos"
  | "pagamentos"
  | "recolhimentos";

export type SituacaoStatus =
  | "PENDENTE"
  | "EM_PROCESSAMENTO"
  | "CONCLUIDA"
  | "ERRO"
  | "EXPIRADA";

export interface RfErrorBody {
  codigoErro?: string;
  mensagemErro?: string;
  mensagem?: string;
  cdRetorno?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface SolicitacaoAbertura {
  tiqueteSolicitacao?: string;
  tEASegundos?: number;
  codigoErro?: string;
  mensagemErro?: string;
}

export interface SituacaoResponse {
  situacao: SituacaoStatus;
  codigoErro?: string;
  mensagemErro?: string;
}

export interface DownloadResponse {
  urlAssinada: string;
  urlAssinadaExpiraEm?: string;
}

export interface DarfContribRequest {
  pa: string;
  opcaoPagamento: "PAGAMENTO_TOTAL" | "PAGAMENTO_PARCIAL";
  valorDarfParcial?: number;
}

export interface DarfResponse {
  cdRetorno: string;
  darf?: {
    chavePIX: string;
    codigoBarras: string;
    linkDarfPDF: string;
  };
  informacoesPagamento?: {
    dataMaximaPagamento: string;
    valorDarfPrincipal: number;
    valorDarfMulta: number;
    valorDarfJuros: number;
    valorDarfTotal: number;
  };
  mensagem?: string;
  dadosInvalidos?: string[];
}