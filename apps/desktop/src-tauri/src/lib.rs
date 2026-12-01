mod bridge;
mod cbs;
mod db;
mod state;

use bridge::list_certificates as bridge_list_certs;
use cbs::client::{gerar_darf_pcont, gerar_darf_rad, ApiTipo, DarfBody};
use cbs::run_pipeline;
use db::*;
use serde::Deserialize;
use state::AppState;
use std::sync::Arc;
use tauri::Manager;

#[tauri::command]
fn list_certificates() -> Result<Vec<bridge::certificates::CertificateInfo>, String> {
    bridge_list_certs()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateEmpresaInput {
    cnpj_base: String,
    razao_social: String,
    cnpj_completo: Option<String>,
    cert_thumbprint: Option<String>,
    client_id: String,
    client_secret: String,
    ambiente: Option<String>,
}

#[tauri::command]
fn create_empresa(state: tauri::State<'_, AppState>, input: CreateEmpresaInput) -> Result<EmpresaRow, String> {
    if input.client_secret.len() < 8 {
        return Err("client_secret inválido".into());
    }
    let cnpj_base: String = input.cnpj_base.chars().filter(|c| c.is_ascii_digit()).collect();
    if cnpj_base.len() != 8 {
        return Err("CNPJ base deve ter 8 dígitos".into());
    }
    let emp = insert_empresa(
        &state.db,
        &cnpj_base,
        &input.razao_social,
        input.cnpj_completo.as_deref(),
        input.cert_thumbprint.as_deref(),
    )?;
    upsert_credencial(
        &state.db,
        &emp.id,
        &input.client_id,
        input.ambiente.as_deref().unwrap_or("producao"),
    )?;
    bridge::store_client_secret(&emp.id, &input.client_secret)?;
    Ok(emp)
}

#[tauri::command]
fn list_empresas_cmd(state: tauri::State<'_, AppState>) -> Result<Vec<EmpresaRow>, String> {
    list_empresas(&state.db)
}

#[tauri::command]
fn get_credencial(state: tauri::State<'_, AppState>, empresa_id: String) -> Result<CredencialMeta, String> {
    let has = bridge::load_client_secret(&empresa_id).is_ok();
    get_credencial_meta(&state.db, &empresa_id, has)
}

#[tauri::command]
fn update_credencial(
    state: tauri::State<'_, AppState>,
    empresa_id: String,
    client_id: String,
    client_secret: String,
) -> Result<(), String> {
    upsert_credencial(&state.db, &empresa_id, &client_id, "producao")?;
    bridge::store_client_secret(&empresa_id, &client_secret)?;
    Ok(())
}

#[tauri::command]
fn get_quotas(state: tauri::State<'_, AppState>, empresa_id: String) -> Result<Vec<serde_json::Value>, String> {
    let data = cbs::quota::hoje_local();
    let tipos = ["debitos", "creditos", "pagamentos", "recolhimentos"];
    Ok(tipos
        .iter()
        .map(|t| {
            let count = quota_count(&state.db, &empresa_id, t, &data).unwrap_or(0);
            serde_json::json!({
                "tipoApi": t,
                "count": count,
                "restante": cbs::quota::restante(count),
                "data": data,
            })
        })
        .collect())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ConsultaInput {
    empresa_id: String,
    tipo_api: String,
}

#[tauri::command]
fn iniciar_consulta(state: tauri::State<'_, AppState>, input: ConsultaInput) -> Result<serde_json::Value, String> {
    let tipo = ApiTipo::from_str(&input.tipo_api)?;
    let data = cbs::quota::hoje_local();
    let count = quota_count(&state.db, &input.empresa_id, &input.tipo_api, &data)?;
    if !cbs::quota::pode_consultar(count) {
        return Err(format!(
            "Cota diária esgotada para {} (máximo {} por dia)",
            input.tipo_api,
            cbs::quota::LIMIT_PER_DAY
        ));
    }

    let emp = list_empresas(&state.db)?
        .into_iter()
        .find(|e| e.id == input.empresa_id)
        .ok_or("Empresa não encontrada")?;

    let token = state.token_for_empresa(&input.empresa_id)?;
    let sol_id = insert_solicitacao(&state.db, &input.empresa_id, &input.tipo_api, "EM_PROCESSAMENTO", None, None)?;

    let result = run_pipeline(tipo, &emp.cnpj_base, &token, None);

    match result {
        Ok(ok) => {
            let _ = increment_quota(&state.db, &input.empresa_id, &input.tipo_api, &data);
            update_solicitacao(&state.db, &sol_id, "CONCLUIDA", Some(&ok.tiquete), None, None)?;
            save_snapshot(&state.db, &sol_id, &ok.json)?;
            let _ = state.db.audit("consulta_concluida", Some(&input.tipo_api));
            Ok(serde_json::json!({
                "solicitacaoId": sol_id,
                "tiquete": ok.tiquete,
                "data": ok.json,
            }))
        }
        Err(e) => {
            update_solicitacao(&state.db, &sol_id, "ERRO", None, Some("ERRO"), Some(&e))?;
            if e.to_lowercase().contains("expirad") {
                let _ = insert_alerta(&state.db, &input.empresa_id, "erro", "Solicitação expirada", &e);
            }
            Err(e)
        }
    }
}

#[tauri::command]
fn list_solicitacoes_cmd(state: tauri::State<'_, AppState>, empresa_id: String) -> Result<Vec<SolicitacaoRow>, String> {
    list_solicitacoes(&state.db, &empresa_id)
}

#[tauri::command]
fn get_snapshot(state: tauri::State<'_, AppState>, solicitacao_id: String) -> Result<serde_json::Value, String> {
    let raw = get_snapshot_by_solicitacao(&state.db, &solicitacao_id)?
        .ok_or("Snapshot não encontrado")?;
    serde_json::from_str(&raw).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_alertas_cmd(state: tauri::State<'_, AppState>, empresa_id: String) -> Result<Vec<AlertaRow>, String> {
    list_alertas(&state.db, &empresa_id)
}

#[tauri::command]
fn diff_snapshots_cmd(
    state: tauri::State<'_, AppState>,
    empresa_id: String,
    tipo_api: String,
) -> Result<serde_json::Value, String> {
    let snaps = latest_snapshots(&state.db, &empresa_id, &tipo_api, 2)?;
    if snaps.len() < 2 {
        return Ok(serde_json::json!({ "message": "Necessário pelo menos 2 consultas concluídas" }));
    }
    let atual: serde_json::Value = serde_json::from_str(&snaps[0].0).map_err(|e| e.to_string())?;
    let anterior: serde_json::Value = serde_json::from_str(&snaps[1].0).map_err(|e| e.to_string())?;
    Ok(serde_json::json!({
        "anteriorGeradoEm": snaps[1].1,
        "atualGeradoEm": snaps[0].1,
        "anterior": anterior,
        "atual": atual,
    }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DarfInput {
    empresa_id: String,
    cnpj14: String,
    pa: String,
    opcao_pagamento: String,
    valor_darf_parcial: Option<f64>,
    modo: String,
}

#[tauri::command]
fn gerar_darf(state: tauri::State<'_, AppState>, input: DarfInput) -> Result<serde_json::Value, String> {
    let token = state.token_for_empresa(&input.empresa_id)?;
    let body = DarfBody {
        pa: input.pa,
        opcao_pagamento: input.opcao_pagamento,
        valor_darf_parcial: input.valor_darf_parcial,
    };
    if input.modo == "rad" {
        gerar_darf_rad(&input.cnpj14, body, &token)
    } else {
        gerar_darf_pcont(&input.cnpj14, body, &token)
    }
}

#[tauri::command]
fn open_portal_rf(app: tauri::AppHandle, url: Option<String>) -> Result<(), String> {
    let target = url.unwrap_or_else(|| "https://servicos.receitafederal.gov.br".to_string());
    use tauri_plugin_opener::OpenerExt;
    app.opener().open_url(target, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn check_cert_expiry() -> Result<Vec<serde_json::Value>, String> {
    let certs = bridge_list_certs()?;
    Ok(certs
        .iter()
        .filter_map(|c| {
            if c.not_after.is_empty() {
                return None;
            }
            let parsed = chrono::DateTime::parse_from_rfc3339(&c.not_after).ok()?;
            let days = (parsed.with_timezone(&chrono::Utc) - chrono::Utc::now()).num_days();
            if days <= 30 {
                Some(serde_json::json!({
                    "subject": c.subject,
                    "diasRestantes": days,
                    "notAfter": c.not_after,
                }))
            } else {
                None
            }
        })
        .collect())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let dir = app
                .path()
                .app_data_dir()
                .map_err(|e| e.to_string())?;
            let db = DbState::new(dir)?;
            let state = AppState {
                db: Arc::new(db),
                tokens: Arc::new(cbs::TokenService::default()),
            };
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_certificates,
            create_empresa,
            list_empresas_cmd,
            get_credencial,
            update_credencial,
            get_quotas,
            iniciar_consulta,
            list_solicitacoes_cmd,
            get_snapshot,
            list_alertas_cmd,
            diff_snapshots_cmd,
            gerar_darf,
            open_portal_rf,
            check_cert_expiry,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}