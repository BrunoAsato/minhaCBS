import { describe, expect, it } from "vitest";
import {
  explainOAuthTokenError,
  isTokenValid,
  normalizeRfCredentials,
} from "./token.js";

describe("isTokenValid", () => {
  it("invalida quando próximo do vencimento", () => {
    const cache = { accessToken: "x", expiresAtMs: Date.now() + 60_000 };
    expect(isTokenValid(cache, Date.now() + 30_000)).toBe(false);
  });

  it("válido com margem suficiente", () => {
    const cache = { accessToken: "x", expiresAtMs: Date.now() + 600_000 };
    expect(isTokenValid(cache)).toBe(true);
  });
});

describe("normalizeRfCredentials", () => {
  it("remove espaços nas bordas", () => {
    const r = normalizeRfCredentials("  abc1234  ", "  secret-long  ");
    expect(r.clientId).toBe("abc1234");
    expect(r.clientSecret).toBe("secret-long");
  });
});

describe("explainOAuthTokenError", () => {
  it("mensagem amigável para invalid_client", () => {
    const msg = explainOAuthTokenError(
      400,
      '{"error":"invalid_client","error_description":"Invalid client authentication"}'
    );
    expect(msg).toContain("recusou");
    expect(msg).toContain("Apuração CBS");
  });
});