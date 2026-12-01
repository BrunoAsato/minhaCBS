import { describe, expect, it, vi } from "vitest";
import {
  abrirSolicitacao,
  consultarSituacao,
  pollAteConclusao,
} from "./async-pipeline.js";

describe("async-pipeline", () => {
  it("abre solicitação com urlRetorno vazio", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tiqueteSolicitacao: "t.1",
        tEASegundos: 120,
      }),
    });

    const res = await abrirSolicitacao(
      "creditos",
      "12345678",
      "token",
      fetchFn as unknown as typeof fetch
    );
    expect(res.tiqueteSolicitacao).toBe("t.1");
    const [, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ urlRetorno: "" });
  });

  it("poll para ao CONCLUIDA", async () => {
    let n = 0;
    const fetchFn = vi.fn().mockImplementation(async () => ({
      ok: true,
      json: async () => {
        n += 1;
        return n < 2
          ? { situacao: "EM_PROCESSAMENTO" }
          : { situacao: "CONCLUIDA" };
      },
    }));

    const res = await pollAteConclusao(
      "t.1",
      "token",
      { initialIntervalMs: 1 },
      fetchFn as unknown as typeof fetch
    );
    expect(res.situacao).toBe("CONCLUIDA");
  });

  it("consultarSituacao propaga erro", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        situacao: "ERRO",
        mensagemErro: "NAO_AUTORIZADO",
      }),
    });
    await expect(
      consultarSituacao("t", "x", fetchFn as unknown as typeof fetch)
    ).rejects.toThrow("NAO_AUTORIZADO");
  });
});