import { config, DEV_ENCRYPTION_KEY, DEV_SESSION_SECRET } from "../config.js";

const INSECURE_SESSION = new Set([
  DEV_SESSION_SECRET,
  "dev-session-change-me",
  "changeme",
]);

export function validateProductionSecurity() {
  if (!config.isProduction) return;

  const problems: string[] = [];

  if (!config.cookieSecure) {
    problems.push("COOKIE_SECURE deve ser true em produção.");
  }

  if (config.jwtSecret.length < 32 || INSECURE_SESSION.has(config.jwtSecret)) {
    problems.push("SESSION_SECRET fraco ou padrão de desenvolvimento.");
  }

  if (
    config.encryptionKey === DEV_ENCRYPTION_KEY ||
    !/^[0-9a-f]{64}$/i.test(config.encryptionKey)
  ) {
    problems.push(
      "ENCRYPTION_KEY deve ser 64 caracteres hexadecimais (32 bytes), não o valor de dev."
    );
  }

  if (config.platformAdminEmails.length === 0) {
    problems.push(
      "PLATFORM_ADMIN_EMAILS deve listar pelo menos um e-mail de administrador."
    );
  }

  if (config.corsOrigins.length === 0) {
    problems.push("CORS_ORIGINS deve definir a origem do site (ex.: PUBLIC_URL).");
  }

  if (config.registrationOpen) {
    problems.push(
      "REGISTRATION_OPEN deve ser false em produção (clientes criados só pelo admin)."
    );
  }

  if (config.rfAutoCredentials) {
    problems.push(
      "RF_AUTO_CREDENTIALS deve ser false em produção (evita .pfx e Playwright no servidor)."
    );
  }

  if (problems.length > 0) {
    throw new Error(
      `Configuração insegura em produção:\n- ${problems.join("\n- ")}`
    );
  }
}