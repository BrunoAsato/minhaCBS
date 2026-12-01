import { useEffect, useState } from "react";
import { Badge, Card, PageHeader } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { RequireEmpresa } from "../components/RequireEmpresa";
import { api } from "../lib/api";
import type { SolicitacaoJob } from "@minhacbs/bridge-api";

const statusTone: Record<string, "ok" | "warn" | "err" | "default"> = {
  CONCLUIDA: "ok",
  EM_PROCESSAMENTO: "warn",
  PENDENTE: "warn",
  ERRO: "err",
  EXPIRADA: "err",
};

export function Solicitacoes() {
  const { empresaAtiva } = useEmpresa();
  const [items, setItems] = useState<SolicitacaoJob[]>([]);

  useEffect(() => {
    if (!empresaAtiva) return;
    api.listSolicitacoes(empresaAtiva.id).then(setItems);
  }, [empresaAtiva?.id]);

  return (
    <RequireEmpresa>
      {empresaAtiva && (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        eyebrow="Histórico"
        title="Solicitações"
        description="Acompanhe tíquetes, status e tempo estimado de processamento."
      />
      <Card subtitle="Até 240 min de processamento · arquivo disponível 48h">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="px-2 py-2">API</th>
                <th className="px-2 py-2">Status</th>
                <th className="px-2 py-2">Tíquete</th>
                <th className="px-2 py-2">ETA (s)</th>
                <th className="px-2 py-2">Atualizado</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id} className="border-t border-line">
                  <td className="px-2 py-2">{s.tipoApi}</td>
                  <td className="px-2 py-2">
                    <Badge tone={statusTone[s.status] ?? "default"}>{s.status}</Badge>
                  </td>
                  <td className="max-w-[180px] truncate px-2 py-2 font-mono text-xs">
                    {s.tiquete ?? "—"}
                  </td>
                  <td className="tabular-nums px-2 py-2">
                    {s.tEaSegundos ?? "—"}
                  </td>
                  <td className="px-2 py-2 text-muted">{s.updatedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && (
            <p className="py-6 text-center text-sm text-muted">
              Nenhuma solicitação ainda.
            </p>
          )}
        </div>
      </Card>
    </div>
      )}
    </RequireEmpresa>
  );
}