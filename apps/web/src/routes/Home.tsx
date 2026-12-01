import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Spinner, Alert } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { api } from "../lib/api";
import { labelTipoApi, maskCnpjBase } from "../lib/format";

export function Home() {
  const { empresaAtiva } = useEmpresa();
  const [quotas, setQuotas] = useState<
    Array<{ tipoApi: string; count: number; restante: number }>
  >([]);
  const [alertas, setAlertas] = useState<
    Array<{ titulo: string; mensagem: string; nivel: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!empresaAtiva) return;
    setLoading(true);
    Promise.all([
      api.getQuotas(empresaAtiva.id),
      api.listAlertas(empresaAtiva.id).catch(() => [] as typeof alertas),
    ])
      .then(([q, a]) => {
        setQuotas(
          q.map((x) => ({
            tipoApi: (x as { tipoApi: string }).tipoApi,
            count: (x as { count: number }).count,
            restante: (x as { restante: number }).restante,
          }))
        );
        setAlertas(a);
      })
      .finally(() => setLoading(false));
  }, [empresaAtiva?.id]);

  if (!empresaAtiva) return null;

  const atualizarTudo = async () => {
    setSyncing(true);
    try {
      for (const tipo of ["creditos", "debitos"] as const) {
        const q = quotas.find((x) => x.tipoApi === tipo);
        if (q && q.restante > 0) {
          await api.iniciarConsulta(empresaAtiva.id, tipo);
        }
      }
      const fresh = await api.getQuotas(empresaAtiva.id);
      setQuotas(
        fresh.map((x) => ({
          tipoApi: (x as { tipoApi: string }).tipoApi,
          count: (x as { count: number }).count,
          restante: (x as { restante: number }).restante,
        }))
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
            Painel
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {empresaAtiva.razaoSocial}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            CNPJ base {maskCnpjBase(empresaAtiva.cnpjBase)} · Apuração Assistida CBS
          </p>
        </div>
        <Button onClick={atualizarTudo} disabled={syncing}>
          {syncing ? (
            <span className="inline-flex items-center gap-2">
              <Spinner className="size-4 border-2" /> Sincronizando…
            </span>
          ) : (
            "Atualizar créditos e débitos"
          )}
        </Button>
      </header>

      {loading ? (
        <div className="flex items-center gap-2 text-slate-400">
          <Spinner className="size-5" />
          <span className="text-sm">Carregando cotas…</span>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quotas.map((q) => (
            <Card key={q.tipoApi} title={labelTipoApi(q.tipoApi)}>
              <p className="text-4xl font-bold tabular-nums text-white">{q.restante}</p>
              <p className="text-xs text-slate-500">
                de 4 consultas restantes hoje
              </p>
              <Link
                to={`/${q.tipoApi}`}
                className="mt-3 inline-block text-xs font-medium text-brand-400 hover:underline"
              >
                Abrir módulo →
              </Link>
            </Card>
          ))}
        </div>
      )}

      {alertas.length > 0 && (
        <Alert tone="warn" title="Alertas">
          <ul className="mt-2 space-y-1">
            {alertas.map((a) => (
              <li key={a.titulo}>
                <strong>{a.titulo}:</strong> {a.mensagem}
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Acesso rápido">
          <QuickLinks />
        </Card>
        <Card title="Janela de 8 dias" subtitle="Regra oficial Apuração CBS">
          <p className="text-sm leading-relaxed text-slate-300">
            Cada consulta retorna alterações dos últimos 8 dias desde a última solicitação
            concluída (últimos 3 meses). Planeje até 4 consultas por API por dia.
          </p>
        </Card>
      </div>
    </div>
  );
}

function QuickLinks() {
  const items = [
    { to: "/creditos", label: "Créditos", desc: "Saldo credor e apropriações" },
    { to: "/debitos", label: "Débitos", desc: "Apurações e composições" },
    { to: "/solicitacoes", label: "Solicitações", desc: "Histórico e snapshots" },
    { to: "/darf", label: "DARF", desc: "PCONT e RAD" },
  ];
  return (
    <ul className="divide-y divide-slate-800">
      {items.map((i) => (
        <li key={i.to}>
          <Link
            className="flex flex-col gap-0.5 py-3 transition hover:text-brand-300"
            to={i.to}
          >
            <span className="font-medium text-brand-400">{i.label}</span>
            <span className="text-xs text-slate-500">{i.desc}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}