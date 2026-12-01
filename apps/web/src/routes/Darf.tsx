import { useState } from "react";
import { Button, Card } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { RequireEmpresa } from "../components/RequireEmpresa";
import { api } from "../lib/api";
import { formatBRL, onlyDigits } from "../lib/format";

export function Darf() {
  const { empresaAtiva } = useEmpresa();
  const [pa, setPa] = useState("01/2026");
  const [modo, setModo] = useState<"pcont" | "rad">("pcont");
  const [opcao, setOpcao] = useState<"PAGAMENTO_TOTAL" | "PAGAMENTO_PARCIAL">(
    "PAGAMENTO_TOTAL"
  );
  const [parcial, setParcial] = useState("");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const gerar = async () => {
    if (!empresaAtiva) return;
    const cnpj14 =
      onlyDigits(empresaAtiva.cnpjCompleto ?? "") ||
      onlyDigits(empresaAtiva.cnpjBase).padEnd(14, "0").slice(0, 14);
    setLoading(true);
    setError(null);
    try {
      const res = await api.gerarDarf({
        empresaId: empresaAtiva.id,
        cnpj14,
        pa,
        opcaoPagamento: opcao,
        valorDarfParcial:
          opcao === "PAGAMENTO_PARCIAL" ? Number(parcial.replace(",", ".")) : undefined,
        modo,
      });
      setResult(res as Record<string, unknown>);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const darf = result?.darf as Record<string, string> | undefined;
  const info = result?.informacoesPagamento as Record<string, number> | undefined;

  return (
    <RequireEmpresa>
      {empresaAtiva && (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">Gerar DARF</h1>
      <Card title="Pagamento CBS" subtitle="API síncrona PCONT / RAD">
        <div className="space-y-3">
          <label className="block text-sm">
            Modo
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
              value={modo}
              onChange={(e) => setModo(e.target.value as "pcont" | "rad")}
            >
              <option value="pcont">Contribuinte (PCONT)</option>
              <option value="rad">Adquirente (RAD)</option>
            </select>
          </label>
          <label className="block text-sm">
            Período (mm/aaaa)
            <input
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
              value={pa}
              onChange={(e) => setPa(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Opção
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
              value={opcao}
              onChange={(e) =>
                setOpcao(e.target.value as "PAGAMENTO_TOTAL" | "PAGAMENTO_PARCIAL")
              }
            >
              <option value="PAGAMENTO_TOTAL">Pagamento total</option>
              <option value="PAGAMENTO_PARCIAL">Pagamento parcial</option>
            </select>
          </label>
          {opcao === "PAGAMENTO_PARCIAL" && (
            <label className="block text-sm">
              Valor parcial
              <input
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 tabular-nums"
                value={parcial}
                onChange={(e) => setParcial(e.target.value)}
              />
            </label>
          )}
        </div>
        <Button className="mt-4 w-full" onClick={gerar} disabled={loading}>
          {loading ? "Gerando…" : "Gerar DARF"}
        </Button>
        {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      </Card>

      {result && (
        <Card title={`Retorno: ${String(result.cdRetorno ?? "")}`}>
          {info && (
            <p className="mb-2 text-lg font-semibold tabular-nums">
              Total: {formatBRL(info.valorDarfTotal)}
            </p>
          )}
          {darf && (
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-slate-500">PIX:</span> {darf.chavePIX}
              </p>
              <p className="break-all font-mono text-xs">{darf.codigoBarras}</p>
              {darf.linkDarfPDF && (
                <a
                  className="text-brand-400 hover:underline"
                  href={darf.linkDarfPDF}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir PDF do DARF
                </a>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
      )}
    </RequireEmpresa>
  );
}