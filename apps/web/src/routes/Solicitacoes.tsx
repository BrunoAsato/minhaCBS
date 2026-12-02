import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Card, PageHeader } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { api } from "../lib/api";
import type { SolicitacaoJob } from "@minhacbs/bridge-api";
import { labelTipoApi } from "../lib/format";

const statusTone: Record<string, "ok" | "warn" | "err" | "default"> = {
  CONCLUIDA: "ok",
  EM_PROCESSAMENTO: "warn",
  PENDENTE: "warn",
  ERRO: "err",
  EXPIRADA: "err",
};

function fmtWhen(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("pt-BR");
}

export function Solicitacoes() {
  const { empresaAtiva } = useEmpresa();
  const [items, setItems] = useState<SolicitacaoJob[]>([]);

  useEffect(() => {
    if (!empresaAtiva) return;
    api.listSolicitacoes(empresaAtiva.id).then(setItems);
  }, [empresaAtiva?.id]);

  if (!empresaAtiva) return null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        eyebrow="Histórico"
        title="Solicitações"
        description="Cada linha é uma tentativa de consulta à Receita: tíquete, tempo e mensagem em caso de falha."
      />
      <Card subtitle="Até 240 min de processamento na RF · arquivo disponível ~48h após conclusão">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="px-2 py-2">API</th>
                <th className="px-2 py-2">Status</th>
                <th className="px-2 py-2">O que aconteceu</th>
                <th className="px-2 py-2">Tíquete</th>
                <th className="px-2 py-2">Criada</th>
                <th className="px-2 py-2">Atualizada</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id} className="border-t border-line align-top">
                  <td className="px-2 py-2">{labelTipoApi(s.tipoApi)}</td>
                  <td className="px-2 py-2">
                    <Badge tone={statusTone[s.status] ?? "default"}>{s.status}</Badge>
                    {s.tEaSegundos != null && s.status !== "CONCLUIDA" && (
                      <p className="mt-1 text-[10px] text-muted tabular-nums">
                        ETA ~{Math.round(s.tEaSegundos / 60)} min
                      </p>
                    )}
                  </td>
                  <td className="max-w-md px-2 py-2 text-xs text-fg/85">
                    {s.status === "CONCLUIDA" && (
                      <span className="text-muted">
                        Retorno recebido e guardado no histórico.
                      </span>
                    )}
                    {s.status === "EM_PROCESSAMENTO" && (
                      <span className="text-muted">Aguardando processamento na Receita Federal…</span>
                    )}
                    {(s.status === "ERRO" || s.status === "EXPIRADA") && (
                      <span className="text-red-300">
                        {s.mensagem ?? "Erro sem detalhe — veja auditoria em Admin."}
                      </span>
                    )}
                    {s.codigoErro && s.status !== "CONCLUIDA" && (
                      <p className="mt-1 font-mono text-[10px] text-muted">
                        Código: {s.codigoErro}
                      </p>
                    )}
                  </td>
                  <td className="max-w-[140px] truncate px-2 py-2 font-mono text-[10px]">
                    {s.tiquete ?? "—"}
                  </td>
                  <td className="px-2 py-2 text-xs text-muted whitespace-nowrap tabular-nums">
                    {fmtWhen(s.createdAt)}
                  </td>
                  <td className="px-2 py-2 text-xs text-muted whitespace-nowrap tabular-nums">
                    {fmtWhen(s.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && (
            <p className="py-6 text-center text-sm text-muted">
              Nenhuma solicitação ainda. Use <strong className="text-fg">Atualizar apuração</strong>{" "}
              em Créditos ou Débitos.
            </p>
          )}
        </div>
        <p className="mt-4 text-xs text-muted">
          ID interno para suporte:{" "}
          <code className="text-fg/70">
            {items[0]?.id?.slice(0, 8) ?? "—"}…
          </code>{" "}
          (primeira linha). Administradores veem o log completo em{" "}
          <Link to="/admin" className="text-brand-400 hover:text-gold-400">
            Gestão → Auditoria
          </Link>
          .
        </p>
      </Card>
    </div>
  );
}