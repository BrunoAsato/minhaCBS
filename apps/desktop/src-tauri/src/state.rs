use crate::cbs::token::TokenService;
use crate::db::DbState;
use std::sync::Arc;

pub struct AppState {
    pub db: Arc<DbState>,
    pub tokens: Arc<TokenService>,
}

impl AppState {
    pub fn token_for_empresa(&self, empresa_id: &str) -> Result<String, String> {
        let meta = crate::db::get_credencial_meta(
            &self.db,
            empresa_id,
            crate::bridge::load_client_secret(empresa_id).is_ok(),
        )?;
        let secret = crate::bridge::load_client_secret(empresa_id)?;
        self.tokens
            .get_valid_token(&meta.client_id, &secret)
    }
}