import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Card, PageHeader, Spinner } from "@minhacbs/ui";
import { api, type AdminClientesResponse } from "../lib/api";
import { maskCnpjBase } from "../lib/format";

export function AdminPlataforma() {
  const [data, setData] = useState<AdminClientesResponse | null>(null);
  const [resumo, setResumo] = useState<{
    totalUsers: number;
    totalEmpresas: number;
    empresasSemDono: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.adminClientes(), api.adminResumo()])
      .then(([c, r]) => {
        setData(c);
        setResumo(r);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-muted">
        <Spinner />
        <span className="text-sm">Carregando clientes…</span>
      </div>
    );
  }

  if (error) {
    return (
      <p className="mx-auto max-w-2xl px-4 py-10 text-sm text-red-400" role="alert">
        {error}
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          eyebrow="Plataforma"
          title="Gestão de clientes"
          description="Utilizadores cadastrados e empresas CBS vinculadas."
        />
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-xl border border-line bg-panel/80 px-4 py-2.5 text-sm font-semibold text-fg hover:bg-panel"
        >
          Voltar ao painel
        </Link>
      </div>

      {resumo && (
        <dl className="grid gap-3 sm:grid-cols-3">
          <Stat label="Utilizadores" value={String(resumo.totalUsers)} />
          <Stat label="Empresas" value={String(resumo.totalEmpresas)} />
          <Stat label="Empresas sem dono" value={String(resumo.empresasSemDono)} />
        </dl>
      )}

      {data && data.empresasSemDono.length > 0 && (
        <Card title="Empresas sem utilizador (legado)">
          <p className="mb-4 text-sm text-muted">
            Cadastros criados antes da autenticação. Podem ser associados manualmente no banco
            ou recriados pelo cliente.
          </p>
          <ul className="space-y-2 text-sm">
            {data.empresasSemDono.map((e) => (
              <li key={e.id} className="rounded-lg border border-line px-3 py-2">
                {e.razaoSocial} · {maskCnpjBase(e.cnpjBase)}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Clientes (utilizadores)">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <th className="py-2 pr-4">E-mail</th>
                <th className="py-2 pr-4">Cadastro</th>
                <th className="py-2 pr-4">Empresas</th>
                <th className="py-2">Perfil</th>
              </tr>
            </thead>
            <tbody>
              {data?.clientes.map((c) => (
                <tr key={c.id} className="border-b border-line/60 align-top">
                  <td className="py-3 pr-4 font-medium text-fg">{c.email}</td>
                  <td className="py-3 pr-4 text-muted">
                    {new Date(c.createdAt).toLocaleString("pt-BR")}
                  </td>
                  <td className="py-3 pr-4">
                    {c.empresas.length === 0 ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <ul className="space-y-1">
                        {c.empresas.map((e) => (
                          <li key={e.id} className="text-xs text-muted">
                            {e.razaoSocial}{" "}
                            <span className="tabular-nums">
                              ({maskCnpjBase(e.cnpjBase)})
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="py-3">
                    {c.isPlatformAdmin ? (
                      <Badge tone="warn">Admin plataforma</Badge>
                    ) : (
                      <Badge tone="default">Cliente</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-ink/50 px-4 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  );
}