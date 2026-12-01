import { useEffect, useState } from "react";
import { Button, Card, Spinner, Alert } from "@minhacbs/ui";
import { QUOTA_LIMIT_PER_DAY } from "@minhacbs/cbs-client";
import { api } from "../lib/api";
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
    setData(null);
    try {
      const res = await api.iniciarConsulta(empresaId, tipoApi);
      setTiquete(res.tiquete);
      setData(res.data);
      await refreshQuota();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
            Consulta
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
          <p className="mt-1 max-w-xl text-sm text-slate-400">
            Dados oficiais da Receita Federal. O processamento pode levar alguns minutos;
            a resposta aparece abaixo quando concluída.
          </p>
        </div>
        <Card className="min-w-[180px]">
          <p className="text-xs text-slate-500">Cota hoje</p>
          <p className="text-3xl font-bold tabular-nums">
            {quota === null ? "—" : `${quota}/${QUOTA_LIMIT_PER_DAY}`}
          </p>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={consultar} disabled={loading || quota === 0}>
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Spinner className="size-4 border-2" />
                Consultando RF…
              </span>
            ) : (
              "Atualizar apuração"
            )}
          </Button>
          {tiquete && (
            <span className="text-xs font-mono text-slate-500" title="Tíquete RF">
              {tiquete}
            </span>
          )}
        </div>
        {quota === 0 && (
          <div className="mt-3">
            <Alert tone="warn">Cota diária esgotada. Novas consultas após meia-noite.</Alert>
          </div>
        )}
        {error && (
          <div className="mt-3">
            <Alert tone="error" title="Falha na consulta">
              {error}
            </Alert>
          </div>
        )}
        {loading && (
          <p className="mt-3 text-sm text-slate-400">
            Aguarde — enviamos a solicitação e aguardamos a Receita Federal (até ~4h em filas
            extremas).
          </p>
        )}
      </Card>

      {data !== null ? (
        <ApuracaoTable data={data} modo={modoTabela} />
      ) : !loading ? (
        <Card subtitle="Sem dados na tela">
          <p className="text-sm text-slate-400">
            Use <strong className="text-slate-200">Atualizar apuração</strong> para carregar o
            retorno mais recente. Consultas anteriores ficam em Solicitações.
          </p>
        </Card>
      ) : null}
    </section>
  );
}