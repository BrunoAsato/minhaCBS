import { HttpError } from "./http-errors.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertUuid(id: string, label = "Identificador"): string {
  const t = id?.trim();
  if (!t || !UUID_RE.test(t)) {
    throw new HttpError(400, `${label} inválido.`);
  }
  return t;
}

export function validateAccountPassword(password: string): void {
  if (password.length < 12 || password.length > 256) {
    throw new HttpError(
      400,
      "A senha deve ter entre 12 e 256 caracteres."
    );
  }
  if (!/[a-z]/i.test(password) || !/[0-9]/.test(password)) {
    throw new HttpError(
      400,
      "A senha deve incluir letras e números."
    );
  }
}

export function normalizeAuthEmail(email: string): string {
  const norm = email.trim().toLowerCase();
  if (!norm || norm.length > 254) {
    throw new HttpError(400, "E-mail inválido.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(norm)) {
    throw new HttpError(400, "E-mail inválido.");
  }
  return norm;
}