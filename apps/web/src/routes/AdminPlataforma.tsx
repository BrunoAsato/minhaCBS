import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, Field, Input, PageHeader, Spinner } from "@minhacbs/ui";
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
  const [novoEmail, setNovoEmail] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(() => {
    return Promise.all([api.adminClientes(), api.adminResumo()]).then(([c, r]) => {
      setData(c);
      setResumo(r);
    });
  }, []);

  useEffect(() => {
    reload()
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [reload]);

  const criarCliente = async () => {
    setSaving(true);
    setAdminMsg(null);
    try {
      await api.adminCriarCliente(novoEmail, novaSenha);
      setNovoEmail("");
      setNovaSenha("");
      await reload();
      setAdminMsg("Cliente criado. Pode entrar em /login com esse e-mail.");
    } catch (e) {
      setAdminMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const vincular = async (empresaId: string, userId: string) => {
    setAdminMsg(null);
    try {
      await api.adminVincularEmpresa(empresaId, userId);
      await reload();
      setAdminMsg("Empresa vinculada ao cliente.");
    } catch (e) {
      setAdminMsg(e instanceof Error ? e.message : String(e));
    }
  };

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

      {adminMsg && (
        <p className="text-sm text-muted" role="status">
          {adminMsg}
        </p>
      )}

      <Card title="Convidar novo cliente">
        <p className="mb-4 text-sm text-muted">
          Cadastro público está desativado em produção. Crie contas aqui (senha com letras e
          números, mín. 12 caracteres).
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="E-mail" htmlFor="admEmail">
            <Input
              id="admEmail"
              type="email"
              value={novoEmail}
              onChange={(e) => setNovoEmail(e.target.value)}
              autoComplete="off"
            />
          </Field>
          <Field label="Senha inicial" htmlFor="admSenha">
            <Input
              id="admSenha"
              type="password"
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              autoComplete="new-password"
              minLength={12}
            />
          </Field>
        </div>
        <Button className="mt-4" onClick={criarCliente} disabled={saving || !novoEmail || !novaSenha}>
          Criar cliente
        </Button>
      </Card>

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
          <ul className="space-y-3 text-sm">
            {data.empresasSemDono.map((e) => (
              <li
                key={e.id}
                className="flex flex-col gap-2 rounded-lg border border-line px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <span>
                  {e.razaoSocial} · {maskCnpjBase(e.cnpjBase)}
                </span>
                {data.clientes.length > 0 && (
                  <label className="flex items-center gap-2 text-xs text-muted">
                    Vincular a
                    <select
                      className="rounded-lg border border-line bg-ink px-2 py-1 text-fg"
                      defaultValue={data.clientes[0]!.id}
                      id={`vinc-${e.id}`}
                    >
                      {data.clientes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.email}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        const sel = document.getElementById(
                          `vinc-${e.id}`
                        ) as HTMLSelectElement | null;
                        if (sel) void vincular(e.id, sel.value);
                      }}
                    >
                      Vincular
                    </Button>
                  </label>
                )}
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