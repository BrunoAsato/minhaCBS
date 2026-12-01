import { useEffect, useState } from "react";
import { Button, Card } from "@minhacbs/ui";
import { QUOTA_LIMIT_PER_DAY } from "@minhacbs/cbs-client";
import { api } from "../lib/tauri";
import { ApuracaoTable } from "./ApuracaoTable";

export function ConsultaPanel({
  empresaId,
  tipoApi,
  titulo,
  modoTabela,
}: {
  empresaId: string;
  tipoApi: "creditos" | "debitos" | "pagamentos" | "recolhimentos";
  titulo: string;
  modoTabela: "creditos" | "debitos";
}) {
  const [quota, setQuota] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<unknown>(null);
  const [tiquete, setTiquete] = useState<string | null>(null);
  const [eta, setEta] = useState<string | null>(null);

  const refreshQuota = async () => {
    const q = await api.getQuotas(empresaId);
    const item = q.find(
      (x) =>
        (x as { tipoApi?: string }).tipoApi === tipoApi ||
        (x as { tipo_api?: string }).tipo_api === tipoApi
    );
    const count = (item as { count?: number })?.count ?? 0;
    setQuota(QUOTA_LIMIT_PER_DAY - count);
  };

  useEffect(() => {
    refreshQuota().catch(console.error);
  }, [empresaId, tipoApi]);

  const consultar = async () => {
    setLoading(true);
    setError(null);
    setEta("Enviando solicitação à Receita Federal…");
    try {
      const res = await api.iniciarConsulta(empresaId, tipoApi);
      setTiquete(res.tiquete);
      setData(res.data);
      setEta(null);
      await refreshQuota();
    } catch (e) {
      setError(String(e));
      setEta(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{titulo}</h1>
          <p className="text-sm text-slate-400">
            Janela incremental de até 8 dias desde a última consulta concluída (regra RF).
          </p>
        </div>
        <Card className="min-w-[200px]">
          <p className="text-xs text-slate-500">Cota hoje</p>
          <p className="text-2xl font-semibold tabular-nums">
            {quota === null ? "—" : `${quota}/${QUOTA_LIMIT_PER_DAY}`}
          </p>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={consultar} disabled={loading || quota === 0}>
            {loading ? "Processando…" : "Atualizar apuração"}
          </Button>
          {eta && <span className="text-sm text-slate-400">{eta}</span>}
          {tiquete && (
            <span className="text-xs font-mono text-slate-500">Tíquete: {tiquete}</span>
          )}
        </div>
        {quota === 0 && (
          <p className="mt-2 text-sm text-amber-300">
            Cota diária esgotada. Novas consultas após meia-noite.
          </p>
        )}
        {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      </Card>

      {data !== null ? (
        <ApuracaoTable data={data} modo={modoTabela} />
      ) : null}
    </section>
  );
}