use super::client::{
    abrir_solicitacao, baixar_json, consultar_situacao, obter_download, ApiTipo,
};
use std::thread;
use std::time::Duration;

pub struct PipelineResult {
    pub tiquete: String,
    pub json: serde_json::Value,
}

pub fn run_pipeline(
    tipo: ApiTipo,
    cnpj_base: &str,
    token: &str,
    mut on_status: Option<&mut dyn FnMut(&str)>,
) -> Result<PipelineResult, String> {
    let abertura = abrir_solicitacao(tipo, cnpj_base, token)?;
    let tiquete = abertura
        .tiquete_solicitacao
        .ok_or_else(|| {
            abertura
                .mensagem_erro
                .unwrap_or_else(|| "Sem tiquete na resposta".into())
        })?;

    let mut interval = Duration::from_secs(5);
    let max_interval = Duration::from_secs(120);
    let deadline = std::time::Instant::now() + Duration::from_secs(4 * 60 * 60);

    loop {
        if std::time::Instant::now() > deadline {
            return Err("Tempo limite de processamento (240 min) excedido".into());
        }

        let sit = consultar_situacao(&tiquete, token)?;
        if let Some(cb) = on_status.as_mut() {
            cb(&sit.situacao);
        }

        match sit.situacao.as_str() {
            "CONCLUIDA" => break,
            "ERRO" | "EXPIRADA" => {
                return Err(sit
                    .mensagem_erro
                    .or(sit.codigo_erro)
                    .unwrap_or(sit.situacao));
            }
            _ => {
                thread::sleep(interval);
                interval = std::cmp::min(interval.mul_f32(1.5), max_interval);
            }
        }
    }

    let dl = obter_download(&tiquete, token)?;
    if dl.url_assinada.is_empty() {
        return Err("urlAssinada vazia".into());
    }
    let json = baixar_json(&dl.url_assinada)?;

    Ok(PipelineResult { tiquete, json })
}