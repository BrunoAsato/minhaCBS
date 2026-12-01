use serde::{Deserialize, Serialize};

const API_BASE: &str = "https://api.receitafederal.gov.br/apuracao-cbs/v2";

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ApiTipo {
    Debitos,
    Creditos,
    Pagamentos,
    Recolhimentos,
}

impl ApiTipo {
    pub fn path(self) -> &'static str {
        match self {
            ApiTipo::Debitos => "debitos",
            ApiTipo::Creditos => "creditos",
            ApiTipo::Pagamentos => "pagamentos",
            ApiTipo::Recolhimentos => "recolhimentos",
        }
    }

    pub fn from_str(s: &str) -> Result<Self, String> {
        match s {
            "debitos" => Ok(ApiTipo::Debitos),
            "creditos" => Ok(ApiTipo::Creditos),
            "pagamentos" => Ok(ApiTipo::Pagamentos),
            "recolhimentos" => Ok(ApiTipo::Recolhimentos),
            _ => Err(format!("tipo de API inválido: {s}")),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AberturaResponse {
    #[serde(rename = "tiqueteSolicitacao")]
    pub tiquete_solicitacao: Option<String>,
    #[serde(rename = "tEASegundos")]
    pub t_ea_segundos: Option<i64>,
    pub codigo_erro: Option<String>,
    pub mensagem_erro: Option<String>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct SituacaoResponse {
    pub situacao: String,
    pub codigo_erro: Option<String>,
    pub mensagem_erro: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct DownloadResponse {
    #[serde(rename = "urlAssinada")]
    pub url_assinada: String,
    #[serde(rename = "urlAssinadaExpiraEm")]
    pub url_assinada_expira_em: Option<String>,
}

#[derive(Serialize)]
struct UrlRetornoBody {
    #[serde(rename = "urlRetorno")]
    url_retorno: String,
}

pub fn abrir_solicitacao(
    tipo: ApiTipo,
    cnpj_base: &str,
    token: &str,
) -> Result<AberturaResponse, String> {
    let client = reqwest::blocking::Client::new();
    let url = format!("{API_BASE}/{}/{}", tipo.path(), cnpj_base);
    let res = client
        .post(&url)
        .header("Authorization", format!("Bearer {token}"))
        .header("Content-Type", "application/json")
        .json(&UrlRetornoBody {
            url_retorno: String::new(),
        })
        .send()
        .map_err(|e| format!("{e}"))?;

    let status = res.status();
    let body: AberturaResponse = res.json().map_err(|e| format!("{e}"))?;
    if !status.is_success() {
        return Err(body
            .mensagem_erro
            .or(body.codigo_erro)
            .unwrap_or_else(|| format!("HTTP {status}")));
    }
    Ok(body)
}

pub fn consultar_situacao(tiquete: &str, token: &str) -> Result<SituacaoResponse, String> {
    let client = reqwest::blocking::Client::new();
    let url = format!("{API_BASE}/situacao/{}", urlencoding(tiquete));
    let res = client
        .get(&url)
        .header("Authorization", format!("Bearer {token}"))
        .header("Accept", "application/json")
        .send()
        .map_err(|e| format!("{e}"))?;

    let body: SituacaoResponse = res.json().map_err(|e| format!("{e}"))?;
    Ok(body)
}

pub fn obter_download(tiquete: &str, token: &str) -> Result<DownloadResponse, String> {
    let client = reqwest::blocking::Client::new();
    let url = format!("{API_BASE}/download/{}", urlencoding(tiquete));
    let res = client
        .get(&url)
        .header("Authorization", format!("Bearer {token}"))
        .header("Accept", "application/json")
        .send()
        .map_err(|e| format!("{e}"))?;

    if !res.status().is_success() {
        let err: serde_json::Value = res.json().unwrap_or_default();
        return Err(err
            .get("mensagemErro")
            .or(err.get("codigoErro"))
            .and_then(|v| v.as_str())
            .unwrap_or("Download indisponível")
            .to_string());
    }

    let raw: serde_json::Value = res.json().map_err(|e| format!("{e}"))?;
    Ok(DownloadResponse {
        url_assinada: raw
            .get("urlAssinada")
            .and_then(|v| v.as_str())
            .unwrap_or_default()
            .to_string(),
        url_assinada_expira_em: raw
            .get("urlAssinadaExpiraEm")
            .and_then(|v| v.as_str())
            .map(String::from),
    })
}

pub fn baixar_json(url_assinada: &str) -> Result<serde_json::Value, String> {
    let client = reqwest::blocking::Client::new();
    let res = client
        .get(url_assinada)
        .send()
        .map_err(|e| format!("{e}"))?;
    if !res.status().is_success() {
        return Err(format!("Download falhou: HTTP {}", res.status()));
    }
    res.json().map_err(|e| format!("{e}"))
}

#[derive(Serialize)]
pub struct DarfBody {
    pub pa: String,
    pub opcao_pagamento: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub valor_darf_parcial: Option<f64>,
}

pub fn gerar_darf_pcont(
    cnpj14: &str,
    body: DarfBody,
    token: &str,
) -> Result<serde_json::Value, String> {
    post_darf(&format!("{API_BASE}/pcont/{cnpj14}"), body, token)
}

pub fn gerar_darf_rad(
    cnpj14: &str,
    body: DarfBody,
    token: &str,
) -> Result<serde_json::Value, String> {
    post_darf(&format!("{API_BASE}/rad/{cnpj14}"), body, token)
}

fn post_darf(url: &str, body: DarfBody, token: &str) -> Result<serde_json::Value, String> {
    let client = reqwest::blocking::Client::new();
    let payload = serde_json::json!({
        "pa": body.pa,
        "opcaoPagamento": body.opcao_pagamento,
        "valorDarfParcial": body.valor_darf_parcial,
    });
    let res = client
        .post(url)
        .header("Authorization", format!("Bearer {token}"))
        .header("Content-Type", "application/json")
        .json(&payload)
        .send()
        .map_err(|e| format!("{e}"))?;
    res.json().map_err(|e| format!("{e}"))
}

fn urlencoding(s: &str) -> String {
    s.chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' {
                c.to_string()
            } else {
                format!("%{:02X}", c as u8)
            }
        })
        .collect()
}