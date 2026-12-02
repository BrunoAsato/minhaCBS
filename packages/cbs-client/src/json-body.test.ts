import { describe, expect, it } from "vitest";
import { parseJsonText } from "./json-body.js";

describe("parseJsonText", () => {
  it("parse objeto simples", () => {
    expect(parseJsonText('{"a":1}')).toEqual({ a: 1 });
  });

  it("parse JSON codificado como string", () => {
    const inner = JSON.stringify({ apuracao: [] });
    expect(parseJsonText(JSON.stringify(inner))).toEqual({ apuracao: [] });
  });

  it("ignora prefixo antes do objeto", () => {
    expect(parseJsonText('true\n{"x":1}')).toEqual({ x: 1 });
  });
});