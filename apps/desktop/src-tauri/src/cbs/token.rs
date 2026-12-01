use serde::Deserialize;
use std::sync::Mutex;
use std::time::{Duration, Instant};

const TOKEN_URL: &str = "https://api.receitafederal.gov.br/token";
const REFRESH_SKEW: Duration = Duration::from_secs(5 * 60);

#[derive(Clone)]
pub struct TokenCache {
    pub access_token: String,
    pub expires_at: Instant,
}

pub struct TokenService {
    cache: Mutex<Option<TokenCache>>,
    last_fetch: Mutex<Vec<Instant>>,
}

impl Default for TokenService {
    fn default() -> Self {
        Self {
            cache: Mutex::new(None),
            last_fetch: Mutex::new(Vec::new()),
        }
    }
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: String,
    #[serde(default = "default_expires")]
    expires_in: u64,
}

fn default_expires() -> u64 {
    3600
}

impl TokenService {
    pub fn get_valid_token(
        &self,
        client_id: &str,
        client_secret: &str,
    ) -> Result<String, String> {
        {
            let guard = self.cache.lock().map_err(|e| e.to_string())?;
            if let Some(ref c) = *guard {
                if Instant::now() < c.expires_at - REFRESH_SKEW {
                    return Ok(c.access_token.clone());
                }
            }
        }
        self.fetch_token(client_id, client_secret)
    }

    fn fetch_token(&self, client_id: &str, client_secret: &str) -> Result<String, String> {
        {
            let mut fetches = self.last_fetch.lock().map_err(|e| e.to_string())?;
            let now = Instant::now();
            fetches.retain(|t| now.duration_since(*t) < Duration::from_secs(3600));
            if fetches.len() >= 2 {
                return Err(
                    "Limite de 2 tokens por hora atingido. Aguarde antes de renovar.".into(),
                );
            }
            fetches.push(now);
        }

        let client = reqwest::blocking::Client::new();
        let basic = base64::Engine::encode(
            &base64::engine::general_purpose::STANDARD,
            format!("{client_id}:{client_secret}"),
        );

        let res = client
            .post(TOKEN_URL)
            .header("Authorization", format!("Basic {basic}"))
            .header("Content-Type", "application/x-www-form-urlencoded")
            .body("grant_type=client_credentials")
            .send()
            .map_err(|e| format!("Erro de rede ao obter token: {e}"))?;

        if !res.status().is_success() {
            let status = res.status();
            let body = res.text().unwrap_or_default();
            return Err(format!("Token OAuth falhou ({status}): {body}"));
        }

        let body: TokenResponse = res
            .json()
            .map_err(|e| format!("Resposta de token inválida: {e}"))?;

        let expires_at = Instant::now() + Duration::from_secs(body.expires_in);
        let token = body.access_token.clone();

        {
            let mut guard = self.cache.lock().map_err(|e| e.to_string())?;
            *guard = Some(TokenCache {
                access_token: token.clone(),
                expires_at,
            });
        }

        Ok(token)
    }
}