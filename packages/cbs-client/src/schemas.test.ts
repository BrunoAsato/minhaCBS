import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = dirname(fileURLToPath(import.meta.url));

describe("schemas RF", () => {
  it("credito-retorno.schema.json é JSON válido", () => {
    const path = join(dir, "../../schemas/schemas/credito-retorno.schema.json");
    const parsed = JSON.parse(readFileSync(path, "utf-8"));
    expect(parsed.$schema).toBeDefined();
  });

  it("debito-retorno.schema.json é JSON válido", () => {
    const path = join(dir, "../../schemas/schemas/debito-retorno.schema.json");
    const parsed = JSON.parse(readFileSync(path, "utf-8"));
    expect(parsed.$schema).toBeDefined();
  });
});