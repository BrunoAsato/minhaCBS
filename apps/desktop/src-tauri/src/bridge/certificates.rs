use regex::Regex;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CertificateInfo {
    pub id: String,
    pub subject: String,
    pub issuer: String,
    pub not_before: String,
    pub not_after: String,
    pub cnpj: Option<String>,
    pub tipo: String,
}

fn extract_cnpj(subject: &str) -> Option<String> {
    let re14 = Regex::new(r"(\d{14})").ok()?;
    let re11 = Regex::new(r"(\d{11})").ok()?;
    re14
        .find(subject)
        .map(|m| m.as_str().to_string())
        .or_else(|| re11.find(subject).map(|m| m.as_str().to_string()))
}

#[cfg(target_os = "macos")]
pub fn list_certificates() -> Result<Vec<CertificateInfo>, String> {
    use std::process::Command;

    let output = Command::new("security")
        .args(["find-identity", "-v", "-p", "ssl-client"])
        .output()
        .map_err(|e| format!("Não foi possível executar 'security find-identity': {e}"))?;

    if !output.status.success() && output.stdout.is_empty() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    let text = String::from_utf8_lossy(&output.stdout);
    let mut out = Vec::new();

    for line in text.lines() {
        let line = line.trim();
        if !line.contains('"') || line.contains("0 valid identities found") {
            continue;
        }
        let parts: Vec<&str> = line.splitn(2, '"').collect();
        if parts.len() < 2 {
            continue;
        }
        let subject = parts[1].trim_matches('"').to_string();
        let id_part = parts[0].trim();
        let sha = id_part
            .split_whitespace()
            .find(|s| s.chars().all(|c| c.is_ascii_hexdigit()))
            .unwrap_or("")
            .to_string();

        let cnpj = extract_cnpj(&subject);
        let tipo = if subject.to_uppercase().contains("A3") {
            "A3"
        } else {
            "A1"
        };

        out.push(CertificateInfo {
            id: if sha.is_empty() {
                uuid::Uuid::new_v4().to_string()
            } else {
                sha
            },
            subject: subject.clone(),
            issuer: "ICP-Brasil".to_string(),
            not_before: String::new(),
            not_after: String::new(),
            cnpj,
            tipo: tipo.to_string(),
        });
    }

    Ok(out)
}

#[cfg(target_os = "windows")]
pub fn list_certificates() -> Result<Vec<CertificateInfo>, String> {
    use std::process::Command;
    let output = Command::new("powershell")
        .args([
            "-NoProfile",
            "-Command",
            "Get-ChildItem Cert:\\CurrentUser\\My | Where-Object { $_.Subject -match 'CN=' } | ForEach-Object { $_.Thumbprint + '|' + $_.Subject + '|' + $_.NotAfter }",
        ])
        .output()
        .map_err(|e| format!("PowerShell cert list: {e}"))?;

    let text = String::from_utf8_lossy(&output.stdout);
    let mut out = Vec::new();
    for line in text.lines() {
        let parts: Vec<&str> = line.split('|').collect();
        if parts.len() < 2 {
            continue;
        }
        let subject = parts[1].to_string();
        out.push(CertificateInfo {
            id: parts[0].to_string(),
            subject: subject.clone(),
            issuer: "Windows".to_string(),
            not_before: String::new(),
            not_after: parts.get(2).unwrap_or(&"").to_string(),
            cnpj: extract_cnpj(&subject),
            tipo: "desconhecido".to_string(),
        });
    }
    Ok(out)
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
pub fn list_certificates() -> Result<Vec<CertificateInfo>, String> {
    Ok(vec![])
}