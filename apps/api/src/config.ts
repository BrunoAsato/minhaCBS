import "dotenv/config";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Variável de ambiente obrigatória: ${name}`);
  return v;
}

const apiDir = dirname(fileURLToPath(import.meta.url));
const defaultWeb = join(apiDir, "..", "..", "web", "dist");
const webDist = process.env.WEB_DIST ?? defaultWeb;

export const config = {
  port: Number(process.env.PORT ?? 3000),
  host: process.env.HOST ?? "0.0.0.0",
  databaseUrl: required(
    "DATABASE_URL",
    "postgresql://minhacbs:minhacbs@127.0.0.1:5432/minhacbs"
  ),
  encryptionKey: required(
    "ENCRYPTION_KEY",
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
  ),
  jwtSecret: required("SESSION_SECRET", "dev-session-change-me"),
  cookieSecure: (process.env.COOKIE_SECURE ?? "false").toLowerCase() === "true",
  platformAdminEmails: (process.env.PLATFORM_ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  publicUrl: process.env.PUBLIC_URL ?? "http://localhost:3000",
  webDist: existsSync(webDist) ? webDist : defaultWeb,
  /** Geração automática de credenciais RF (Playwright no servidor). */
  rfAutoCredentials:
    (process.env.RF_AUTO_CREDENTIALS ?? "true").toLowerCase() !== "false",
};