import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, Card, PageHeader, Spinner } from "@minhacbs/ui";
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
      <PageHeader
        eyebrow="Consulta"
        title={titulo}
        description="Dados oficiais da Receita Federal. O processamento pode levar alguns minutos; a resposta aparece abaixo quando concluída."
      >
        <Card className="min-w-[180px]">
          <p className="text-xs text-muted">Cota hoje</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-gold-400">
            {quota === null ? "—" : `${quota}/${QUOTA_LIMIT_PER_DAY}`}
          </p>
        </Card>
      </PageHeader>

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
            <span className="font-mono text-xs text-muted" title="Tíquete RF">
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
          <div className="mt-3 space-y-2">
            <Alert tone="error" title="Falha na consulta">
              {error}
            </Alert>
            <p className="text-xs text-muted">
              O detalhe foi gravado em{" "}
              <Link to="/solicitacoes" className="font-semibold text-brand-400 hover:text-gold-400">
                Solicitações
              </Link>
              . Administradores podem ver o log em Gestão → Auditoria.
            </p>
          </div>
        )}
        {loading && (
          <p className="mt-3 text-sm text-muted">
            Aguarde — enviamos a solicitação e aguardamos a Receita Federal (até ~4h em filas
            extremas).
          </p>
        )}
      </Card>

      {data !== null ? (
        tipoApi === "pagamentos" || tipoApi === "recolhimentos" ? (
          <Card title="Retorno da consulta">
            <pre className="max-h-[520px] overflow-auto rounded-lg bg-ink p-3 font-mono text-xs text-fg/90">
              {JSON.stringify(data, null, 2)}
            </pre>
          </Card>
        ) : (
          <ApuracaoTable data={data} modo={modoTabela} />
        )
      ) : !loading ? (
        <Card subtitle="Sem dados na tela">
          <p className="text-sm text-muted">
            Use <strong className="text-fg">Atualizar apuração</strong> para carregar o
            retorno mais recente. Consultas anteriores ficam em Solicitações.
          </p>
        </Card>
      ) : null}
    </section>
  );
}