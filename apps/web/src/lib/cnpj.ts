import { onlyDigits } from "./format";

/** Normaliza entrada de CNPJ (8 ou 14 dígitos). */
export function parseCnpjInput(digits: string): {
  base: string;
  completo: string;
} {
  const d = onlyDigits(digits).slice(0, 14);
  const base = d.slice(0, 8);
  const completo = d.length === 14 ? d : "";
  return { base, completo };
}

export function mergeCnpjFields(
  baseDigits: string,
  fullDigits: string
): { base: string; completo: string } {
  const full = onlyDigits(fullDigits).slice(0, 14);
  if (full.length === 14) {
    return { base: full.slice(0, 8), completo: full };
  }
  const base = onlyDigits(baseDigits).slice(0, 8);
  return { base, completo: "" };
}