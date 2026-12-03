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
  const [cooldownSec, setCooldownSec] = useState(0);
  const [persistidoEm, setPersistidoEm] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setInterval(
      () => setCooldownSec((s) => Math.max(0, s - 1)),
      1000
    );
    return () => window.clearInterval(t);
  }, [cooldownSec]);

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

  const carregarPersistido = async () => {
    const row = await api.getDadosCbsAtual(empresaId, tipoApi);
    if (row.data != null) {
      setData(row.data);
      if (row.tiquete) setTiquete(row.tiquete);
      setPersistidoEm(formatRfInstant(row.geradoEm ?? row.updatedAt));
    }
  };

  useEffect(() => {
    refreshQuota().catch(console.error);
    carregarPersistido().catch(console.error);
  }, [empresaId, tipoApi]);

  const consultar = async () => {
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const res = await api.iniciarConsulta(empresaId, tipoApi);
      setTiquete(res.tiquete);
      setData(res.data);
      const gerado = (res.data as { geradoEm?: string } | null)?.geradoEm;
      setPersistidoEm(formatRfInstant(gerado ?? new Date().toISOString()));
      await refreshQuota();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      if (/429|limitou temporariamente|entre consultas à Receita/i.test(msg)) {
        const m = msg.match(/Aguarde (\d+)s/);
        setCooldownSec(m ? parseInt(m[1], 10) : 90);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        eyebrow="Consulta"
        title={titulo}
        description={
          persistidoEm
            ? `Dados oficiais da Receita Federal. Última gravação no servidor: ${persistidoEm}. Nova consulta substitui este retorno.`
            : "Dados oficiais da Receita Federal. O processamento pode levar alguns minutos; a resposta é gravada no servidor ao concluir."
        }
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
          <Button
            onClick={consultar}
            disabled={loading || quota === 0 || cooldownSec > 0}
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Spinner className="size-4 border-2" />
                Consultando RF…
              </span>
            ) : cooldownSec > 0 ? (
              `Aguarde ${cooldownSec}s…`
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
            <Alert
              tone="error"
              title={
                /HTTP 429|limitou temporariamente/i.test(error)
                  ? "Limite temporário da Receita Federal"
                  : /HTTP 404|page not found|não inclui essa API|não liberada/i.test(
                        error
                      )
                    ? "API não disponível na credencial"
                    : /Receita Federal/i.test(error)
                      ? "Falha na Receita Federal"
                      : "Falha na consulta"
              }
            >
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
            Use <strong className="text-fg">Atualizar apuração</strong> para buscar na RF e
            atualizar o que está salvo no servidor. Histórico em Solicitações.
          </p>
        </Card>
      ) : null}
    </section>
  );
}

function formatRfInstant(iso: string | null | undefined): string | null {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}