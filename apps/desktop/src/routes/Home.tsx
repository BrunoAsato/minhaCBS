import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { api } from "../lib/tauri";

export function Home() {
  const { empresaAtiva } = useEmpresa();
  const [quotas, setQuotas] = useState<
    Array<{ tipoApi: string; count: number; restante: number }>
  >([]);
  const [alertas, setAlertas] = useState<
    Array<{ titulo: string; mensagem: string; nivel: string }>
  >([]);
  const [certAlerts, setCertAlerts] = useState<
    Array<{ subject: string; diasRestantes: number }>
  >([]);

  useEffect(() => {
    if (!empresaAtiva) return;
    api.getQuotas(empresaAtiva.id).then((q) =>
      setQuotas(
        q.map((x) => ({
          tipoApi: (x as { tipoApi: string }).tipoApi,
          count: (x as { count: number }).count,
          restante: (x as { restante: number }).restante,
        }))
      )
    );
    api.listAlertas(empresaAtiva.id).then(setAlertas).catch(() => undefined);
    api.checkCertExpiry().then(setCertAlerts).catch(() => undefined);
  }, [empresaAtiva?.id]);

  if (!empresaAtiva) return null;

  const atualizarTudo = async () => {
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
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Olá, {empresaAtiva.razaoSocial}</h1>
          <p className="text-sm text-slate-400">
            CNPJ base {empresaAtiva.cnpjBase} · dados sincronizados com a Apuração Assistida RF
          </p>
        </div>
        <Button onClick={atualizarTudo}>Atualizar créditos e débitos</Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quotas.map((q) => (
          <Card key={q.tipoApi} title={q.tipoApi}>
            <p className="text-3xl font-bold tabular-nums">{q.restante}</p>
            <p className="text-xs text-slate-500">consultas restantes hoje</p>
          </Card>
        ))}
      </div>

      {(alertas.length > 0 || certAlerts.length > 0) && (
        <Card title="Alertas">
          <ul className="space-y-2 text-sm">
            {certAlerts.map((c) => (
              <li key={c.subject} className="text-amber-300">
                Certificado expira em {c.diasRestantes} dias: {c.subject}
              </li>
            ))}
            {alertas.map((a) => (
              <li key={a.titulo} className="text-red-300">
                {a.titulo}: {a.mensagem}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Acesso rápido">
          <QuickLinks />
        </Card>
        <Card
          title="Sobre a janela de 8 dias"
          subtitle="FAQ oficial Apuração CBS"
        >
          <p className="text-sm text-slate-300">
            Cada consulta retorna alterações dos últimos 8 dias desde a última solicitação
            concluída (nos últimos 3 meses). Planeje até 4 consultas por API por dia.
          </p>
        </Card>
      </div>
    </div>
  );
}

function QuickLinks() {
  const items = [
    { to: "/creditos", label: "Créditos" },
    { to: "/debitos", label: "Débitos" },
    { to: "/solicitacoes", label: "Histórico de solicitações" },
    { to: "/darf", label: "Gerar DARF" },
  ];
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.to}>
          <Link className="text-brand-400 hover:underline" to={i.to}>
            {i.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}