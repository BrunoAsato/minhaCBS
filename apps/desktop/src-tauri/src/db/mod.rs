use rusqlite::{params, Connection};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use uuid::Uuid;

pub struct DbState {
    pub conn: Mutex<Connection>,
}

impl DbState {
    pub fn new(app_data: PathBuf) -> Result<Self, String> {
        std::fs::create_dir_all(&app_data).map_err(|e| e.to_string())?;
        let path = app_data.join("minhacbs.db");
        let conn = Connection::open(path).map_err(|e| e.to_string())?;
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.migrate()?;
        Ok(db)
    }

    fn migrate(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute_batch(
            r#"
            CREATE TABLE IF NOT EXISTS empresa (
                id TEXT PRIMARY KEY,
                cnpj_base TEXT NOT NULL,
                razao_social TEXT NOT NULL,
                cnpj_completo TEXT,
                cert_thumbprint TEXT,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS credencial_api (
                empresa_id TEXT PRIMARY KEY REFERENCES empresa(id),
                client_id TEXT NOT NULL,
                ambiente TEXT NOT NULL DEFAULT 'producao',
                ativo INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS solicitacao (
                id TEXT PRIMARY KEY,
                empresa_id TEXT NOT NULL,
                tipo_api TEXT NOT NULL,
                tiquete TEXT,
                status TEXT NOT NULL,
                t_ea_segundos INTEGER,
                codigo_erro TEXT,
                mensagem TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS apuracao_snapshot (
                id TEXT PRIMARY KEY,
                solicitacao_id TEXT NOT NULL,
                gerado_em TEXT,
                json_blob TEXT NOT NULL,
                schema_version TEXT DEFAULT '1.0.0'
            );
            CREATE TABLE IF NOT EXISTS quota_diaria (
                data TEXT NOT NULL,
                empresa_id TEXT NOT NULL,
                tipo_api TEXT NOT NULL,
                count INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (data, empresa_id, tipo_api)
            );
            CREATE TABLE IF NOT EXISTS audit_log (
                id TEXT PRIMARY KEY,
                actor TEXT,
                acao TEXT NOT NULL,
                metadata_json TEXT,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS alerta (
                id TEXT PRIMARY KEY,
                empresa_id TEXT,
                nivel TEXT NOT NULL,
                titulo TEXT NOT NULL,
                mensagem TEXT NOT NULL,
                lido INTEGER DEFAULT 0,
                created_at TEXT NOT NULL
            );
            "#,
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn audit(&self, acao: &str, metadata: Option<&str>) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO audit_log (id, actor, acao, metadata_json, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                Uuid::new_v4().to_string(),
                "local",
                acao,
                metadata,
                chrono::Utc::now().to_rfc3339()
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct EmpresaRow {
    pub id: String,
    pub cnpj_base: String,
    pub razao_social: String,
    pub cnpj_completo: Option<String>,
    pub cert_thumbprint: Option<String>,
    pub created_at: String,
}

pub fn list_empresas(db: &DbState) -> Result<Vec<EmpresaRow>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, cnpj_base, razao_social, cnpj_completo, cert_thumbprint, created_at FROM empresa ORDER BY created_at DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(EmpresaRow {
                id: row.get(0)?,
                cnpj_base: row.get(1)?,
                razao_social: row.get(2)?,
                cnpj_completo: row.get(3)?,
                cert_thumbprint: row.get(4)?,
                created_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

pub fn insert_empresa(
    db: &DbState,
    cnpj_base: &str,
    razao_social: &str,
    cnpj_completo: Option<&str>,
    cert_thumbprint: Option<&str>,
) -> Result<EmpresaRow, String> {
    let id = Uuid::new_v4().to_string();
    let created = chrono::Utc::now().to_rfc3339();
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO empresa (id, cnpj_base, razao_social, cnpj_completo, cert_thumbprint, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![id, cnpj_base, razao_social, cnpj_completo, cert_thumbprint, created],
    )
    .map_err(|e| e.to_string())?;
    let _ = db.audit("empresa_criada", Some(&id));
    Ok(EmpresaRow {
        id,
        cnpj_base: cnpj_base.to_string(),
        razao_social: razao_social.to_string(),
        cnpj_completo: cnpj_completo.map(String::from),
        cert_thumbprint: cert_thumbprint.map(String::from),
        created_at: created,
    })
}

pub fn upsert_credencial(
    db: &DbState,
    empresa_id: &str,
    client_id: &str,
    ambiente: &str,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO credencial_api (empresa_id, client_id, ambiente, ativo) VALUES (?1, ?2, ?3, 1)
         ON CONFLICT(empresa_id) DO UPDATE SET client_id = excluded.client_id, ambiente = excluded.ambiente",
        params![empresa_id, client_id, ambiente],
    )
    .map_err(|e| e.to_string())?;
    let _ = db.audit("credencial_atualizada", Some(empresa_id));
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CredencialMeta {
    pub empresa_id: String,
    pub client_id: String,
    pub has_secret: bool,
    pub ambiente: String,
}

pub fn get_credencial_meta(
    db: &DbState,
    empresa_id: &str,
    has_secret: bool,
) -> Result<CredencialMeta, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT client_id, ambiente FROM credencial_api WHERE empresa_id = ?1")
        .map_err(|e| e.to_string())?;
    let row = stmt.query_row(params![empresa_id], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
    });
    match row {
        Ok((client_id, ambiente)) => Ok(CredencialMeta {
            empresa_id: empresa_id.to_string(),
            client_id,
            has_secret,
            ambiente,
        }),
        Err(_) => Err("Credencial não configurada para esta empresa".into()),
    }
}

pub fn quota_count(db: &DbState, empresa_id: &str, tipo_api: &str, data: &str) -> Result<i32, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let count: i32 = conn
        .query_row(
            "SELECT count FROM quota_diaria WHERE data = ?1 AND empresa_id = ?2 AND tipo_api = ?3",
            params![data, empresa_id, tipo_api],
            |r| r.get(0),
        )
        .unwrap_or(0);
    Ok(count)
}

pub fn increment_quota(db: &DbState, empresa_id: &str, tipo_api: &str, data: &str) -> Result<i32, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO quota_diaria (data, empresa_id, tipo_api, count) VALUES (?1, ?2, ?3, 1)
         ON CONFLICT(data, empresa_id, tipo_api) DO UPDATE SET count = count + 1",
        params![data, empresa_id, tipo_api],
    )
    .map_err(|e| e.to_string())?;
    quota_count(db, empresa_id, tipo_api, data)
}

pub fn insert_solicitacao(
    db: &DbState,
    empresa_id: &str,
    tipo_api: &str,
    status: &str,
    tiquete: Option<&str>,
    t_ea: Option<i64>,
) -> Result<String, String> {
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO solicitacao (id, empresa_id, tipo_api, tiquete, status, t_ea_segundos, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![id, empresa_id, tipo_api, tiquete, status, t_ea, now, now],
    )
    .map_err(|e| e.to_string())?;
    Ok(id)
}

pub fn update_solicitacao(
    db: &DbState,
    id: &str,
    status: &str,
    tiquete: Option<&str>,
    codigo_erro: Option<&str>,
    mensagem: Option<&str>,
) -> Result<(), String> {
    let now = chrono::Utc::now().to_rfc3339();
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE solicitacao SET status = ?1, tiquete = COALESCE(?2, tiquete), codigo_erro = ?3, mensagem = ?4, updated_at = ?5 WHERE id = ?6",
        params![status, tiquete, codigo_erro, mensagem, now, id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn save_snapshot(db: &DbState, solicitacao_id: &str, json: &serde_json::Value) -> Result<(), String> {
    let id = Uuid::new_v4().to_string();
    let gerado = json
        .get("geradoEm")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let blob = json.to_string();
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO apuracao_snapshot (id, solicitacao_id, gerado_em, json_blob) VALUES (?1, ?2, ?3, ?4)",
        params![id, solicitacao_id, gerado, blob],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SolicitacaoRow {
    pub id: String,
    pub empresa_id: String,
    pub tipo_api: String,
    pub tiquete: Option<String>,
    pub status: String,
    pub t_ea_segundos: Option<i64>,
    pub codigo_erro: Option<String>,
    pub mensagem: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

pub fn list_solicitacoes(db: &DbState, empresa_id: &str) -> Result<Vec<SolicitacaoRow>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, empresa_id, tipo_api, tiquete, status, t_ea_segundos, codigo_erro, mensagem, created_at, updated_at FROM solicitacao WHERE empresa_id = ?1 ORDER BY updated_at DESC LIMIT 100",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![empresa_id], |row| {
            Ok(SolicitacaoRow {
                id: row.get(0)?,
                empresa_id: row.get(1)?,
                tipo_api: row.get(2)?,
                tiquete: row.get(3)?,
                status: row.get(4)?,
                t_ea_segundos: row.get(5)?,
                codigo_erro: row.get(6)?,
                mensagem: row.get(7)?,
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

pub fn latest_snapshots(
    db: &DbState,
    empresa_id: &str,
    tipo_api: &str,
    limit: i32,
) -> Result<Vec<(String, String)>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            r#"
            SELECT a.json_blob, a.gerado_em FROM apuracao_snapshot a
            JOIN solicitacao s ON s.id = a.solicitacao_id
            WHERE s.empresa_id = ?1 AND s.tipo_api = ?2 AND s.status = 'CONCLUIDA'
            ORDER BY a.gerado_em DESC LIMIT ?3
            "#,
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![empresa_id, tipo_api, limit], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

pub fn insert_alerta(
    db: &DbState,
    empresa_id: &str,
    nivel: &str,
    titulo: &str,
    mensagem: &str,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO alerta (id, empresa_id, nivel, titulo, mensagem, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            Uuid::new_v4().to_string(),
            empresa_id,
            nivel,
            titulo,
            mensagem,
            chrono::Utc::now().to_rfc3339()
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AlertaRow {
    pub id: String,
    pub nivel: String,
    pub titulo: String,
    pub mensagem: String,
    pub created_at: String,
}

pub fn list_alertas(db: &DbState, empresa_id: &str) -> Result<Vec<AlertaRow>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, nivel, titulo, mensagem, created_at FROM alerta WHERE empresa_id = ?1 AND lido = 0 ORDER BY created_at DESC LIMIT 20",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![empresa_id], |row| {
            Ok(AlertaRow {
                id: row.get(0)?,
                nivel: row.get(1)?,
                titulo: row.get(2)?,
                mensagem: row.get(3)?,
                created_at: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

pub fn get_snapshot_by_solicitacao(db: &DbState, solicitacao_id: &str) -> Result<Option<String>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let json: Option<String> = conn
        .query_row(
            "SELECT json_blob FROM apuracao_snapshot WHERE solicitacao_id = ?1 ORDER BY rowid DESC LIMIT 1",
            params![solicitacao_id],
            |r| r.get(0),
        )
        .ok();
    Ok(json)
}