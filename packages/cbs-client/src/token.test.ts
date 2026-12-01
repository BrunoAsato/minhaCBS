import { describe, expect, it } from "vitest";
import { isTokenValid } from "./token.js";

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