import { erroRespostaNaoJson } from "./rf-response.js";

/**
 * Lê corpo HTTP como JSON, tolerando BOM, JSON duplo (string) e prefixos inválidos
 * antes do objeto/array (comportamento observado em alguns downloads da RF).
 */
export function parseJsonText(text: string): unknown {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (!trimmed) return null;

  const tryParse = (raw: string): unknown => {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed === "string") {
      const inner = parsed.trim();
      if (inner.startsWith("{") || inner.startsWith("[")) {
        return JSON.parse(inner);
      }
    }
    return parsed;
  };

  try {
    return tryParse(trimmed);
  } catch (first) {
    const startObj = trimmed.indexOf("{");
    const startArr = trimmed.indexOf("[");
    let start = -1;
    if (startObj >= 0 && startArr >= 0) start = Math.min(startObj, startArr);
    else if (startObj >= 0) start = startObj;
    else if (startArr >= 0) start = startArr;

    if (start > 0) {
      try {
        return tryParse(trimmed.slice(start));
      } catch {
        /* continua para erro original */
      }
    }

    const preview =
      trimmed.length > 160 ? `${trimmed.slice(0, 160)}…` : trimmed;
    const detail =
      first instanceof Error ? first.message : String(first);
    throw new Error(
      `JSON inválido (${detail}). Início da resposta: ${preview}`
    );
  }
}

export async function readJsonResponse(
  res: Response,
  contexto?: string
): Promise<unknown> {
  if (typeof res.text === "function") {
    const text = await res.text();
    if (!text.trim()) {
      if (!res.ok) throw erroRespostaNaoJson(res.status, text, contexto);
      return null;
    }
    try {
      return parseJsonText(text);
    } catch (parseErr) {
      const looksJson =
        text.trimStart().startsWith("{") || text.trimStart().startsWith("[");
      if (!res.ok || !looksJson) {
        throw erroRespostaNaoJson(res.status, text, contexto);
      }
      throw parseErr;
    }
  }
  return res.json();
}