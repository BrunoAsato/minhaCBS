const SERVICE: &str = "minhacbs-api";

pub fn secret_key(empresa_id: &str) -> String {
    format!("empresa_{empresa_id}")
}

pub fn store_client_secret(empresa_id: &str, client_secret: &str) -> Result<(), String> {
    let entry = keyring::Entry::new(SERVICE, &secret_key(empresa_id))
        .map_err(|e| format!("Keyring: {e}"))?;
    entry
        .set_password(client_secret)
        .map_err(|e| format!("Não foi possível salvar o client_secret no cofre do SO: {e}"))
}

pub fn load_client_secret(empresa_id: &str) -> Result<String, String> {
    let entry = keyring::Entry::new(SERVICE, &secret_key(empresa_id))
        .map_err(|e| format!("Keyring: {e}"))?;
    entry
        .get_password()
        .map_err(|e| format!("client_secret não encontrado no cofre: {e}"))
}

pub fn delete_client_secret(empresa_id: &str) -> Result<(), String> {
    let entry = keyring::Entry::new(SERVICE, &secret_key(empresa_id))
        .map_err(|e| format!("Keyring: {e}"))?;
    entry
        .delete_credential()
        .map_err(|e| format!("Falha ao remover secret: {e}"))
}