import type { ApiTipo } from "./types.js";

export const QUOTA_LIMIT_PER_DAY = 4;
export const LIMIT_PER_DAY = QUOTA_LIMIT_PER_DAY;

const ASYNC_APIS: ApiTipo[] = [
  "debitos",
  "creditos",
  "pagamentos",
  "recolhimentos",
];

export function isQuotaTracked(tipo: ApiTipo): boolean {
  return ASYNC_APIS.includes(tipo);
}

export function quotaRestante(count: number): number {
  return Math.max(0, QUOTA_LIMIT_PER_DAY - count);
}

export function podeConsultar(count: number): boolean {
  return count < QUOTA_LIMIT_PER_DAY;
}

/** Data local YYYY-MM-DD para reset à meia-noite. */
export function hojeLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}