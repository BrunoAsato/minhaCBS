import { describe, expect, it } from "vitest";
import { erroRespostaNaoJson } from "./rf-response.js";

describe("erroRespostaNaoJson", () => {
  it("traduz 404 page not found em pagamentos", () => {
    const err = erroRespostaNaoJson(
      404,
      "404 page not found",
      "pagamentos"
    );
    expect(err.message).toMatch(/pagamentos/i);
    expect(err.message).toMatch(/credencial OAuth/i);
    expect(err.message).not.toMatch(/JSON inválido/i);
  });
});