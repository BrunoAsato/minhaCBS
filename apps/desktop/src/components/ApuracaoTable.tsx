import { useMemo, useState } from "react";
import { Badge } from "@minhacbs/ui";
import { formatBRL } from "../lib/format";

interface Linha {
  pa: string;
  chave: string;
  documento: number;
  origem: number;
  emissao?: string;
  apurado?: number;
  saldoCredor?: number;
  raw: Record<string, unknown>;
}

function flattenApuracao(data: unknown, modo: "creditos" | "debitos"): Linha[] {
  if (!data || typeof data !== "object") return [];
  const root = data as {
    apuracao?: Array<{
      pa?: string;
      creditos?: Array<Record<string, unknown>>;
      debitos?: Array<Record<string, unknown>>;
    }>;
  };
  const out: Linha[] = [];
  for (const ap of root.apuracao ?? []) {
    const list = modo === "creditos" ? ap.creditos : ap.debitos;
    for (const item of list ?? []) {
      const cbs = item.cbs as Record<string, unknown> | undefined;
      const naoUtil = (cbs?.apropriacao as Record<string, unknown> | undefined)
        ?.utilizacao as Record<string, unknown> | undefined;
      const saldo = (naoUtil?.naoUtilizado as Record<string, unknown> | undefined)
        ?.saldoCredor as number | undefined;
      out.push({
        pa: ap.pa ?? "",
        chave: String(item.chave ?? ""),
        documento: Number(item.documento ?? 0),
        origem: Number(item.origem ?? 0),
        emissao: item.emissao as string | undefined,
        apurado: cbs?.apurado as number | undefined,
        saldoCredor: saldo,
        raw: item,
      });
    }
  }
  return out;
}

export function ApuracaoTable({
  data,
  modo,
}: {
  data: unknown;
  modo: "creditos" | "debitos";
}) {
  const [selected, setSelected] = useState<Linha | null>(null);
  const linhas = useMemo(() => flattenApuracao(data, modo), [data, modo]);

  const exportCsv = () => {
    const header = "pa;chave;documento;origem;apurado\n";
    const rows = linhas
      .map(
        (l) =>
          `${l.pa};${l.chave};${l.documento};${l.origem};${l.apurado ?? ""}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `minhacbs-${modo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="overflow-hidden rounded-xl border border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2">
          <p className="text-sm text-slate-400">{linhas.length} registros</p>
          <button
            type="button"
            className="text-sm text-brand-500 hover:underline"
            onClick={exportCsv}
          >
            Exportar CSV
          </button>
        </div>
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-900 text-slate-400">
              <tr>
                <th className="px-3 py-2">PA</th>
                <th className="px-3 py-2">Chave</th>
                <th className="px-3 py-2">Apurado</th>
                {modo === "creditos" && <th className="px-3 py-2">Saldo credor</th>}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr
                  key={`${l.pa}-${l.chave}`}
                  className="cursor-pointer border-t border-slate-800 hover:bg-slate-900/80"
                  onClick={() => setSelected(l)}
                >
                  <td className="px-3 py-2">{l.pa}</td>
                  <td className="max-w-[200px] truncate px-3 py-2 font-mono text-xs">
                    {l.chave}
                  </td>
                  <td className="tabular-nums px-3 py-2">{formatBRL(l.apurado)}</td>
                  {modo === "creditos" && (
                    <td className="tabular-nums px-3 py-2">
                      {formatBRL(l.saldoCredor)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <aside className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <h3 className="mb-2 font-semibold">Detalhe</h3>
        {!selected && (
          <p className="text-sm text-slate-500">Selecione uma linha na tabela.</p>
        )}
        {selected && (
          <dl className="space-y-2 text-sm">
            <DetailItem label="Origem" value={String(selected.origem)} />
            <DetailItem label="Doc tipo" value={String(selected.documento)} />
            <Badge tone="default">{`PA ${selected.pa}`}</Badge>
            <pre className="max-h-72 overflow-auto rounded bg-slate-950 p-2 text-xs text-slate-300">
              {JSON.stringify(selected.raw, null, 2)}
            </pre>
          </dl>
        )}
      </aside>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}