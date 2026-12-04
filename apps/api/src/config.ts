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

export const DEV_ENCRYPTION_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
export const DEV_SESSION_SECRET = "dev-session-change-me";

const nodeEnv = process.env.NODE_ENV ?? "development";
const isProduction = nodeEnv === "production";

function corsOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS;
  if (raw?.trim()) {
    return raw
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
  }
  const pub = process.env.PUBLIC_URL?.trim();
  if (pub) return [pub.replace(/\/$/, "")];
  if (isProduction) return [];
  return ["http://localhost:5173", "http://localhost:3000"];
}

export const config = {
  isProduction,
  port: Number(process.env.PORT ?? 3000),
  host: process.env.HOST ?? "0.0.0.0",
  databaseUrl: required(
    "DATABASE_URL",
    "postgresql://minhacbs:minhacbs@127.0.0.1:5432/minhacbs"
  ),
  encryptionKey: required("ENCRYPTION_KEY", DEV_ENCRYPTION_KEY),
  jwtSecret: required("SESSION_SECRET", DEV_SESSION_SECRET),
  cookieSecure: (process.env.COOKIE_SECURE ?? (isProduction ? "true" : "false"))
    .toLowerCase() === "true",
  corsOrigins: corsOrigins(),
  registrationOpen:
    (
      process.env.REGISTRATION_OPEN ?? (isProduction ? "false" : "true")
    ).toLowerCase() !== "false",
  trustProxy: (process.env.TRUST_PROXY ?? "true").toLowerCase() !== "false",
  platformAdminEmails: (process.env.PLATFORM_ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  publicUrl: process.env.PUBLIC_URL ?? "http://localhost:3000",
  webDist: existsSync(webDist) ? webDist : defaultWeb,
  /** Geração automática de credenciais RF (Playwright no servidor). */
  rfAutoCredentials:
    (
      process.env.RF_AUTO_CREDENTIALS ?? (isProduction ? "false" : "true")
    ).toLowerCase() !== "false",
};