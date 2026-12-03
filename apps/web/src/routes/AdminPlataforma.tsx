import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Spinner,
} from "@minhacbs/ui";
import { api, type AdminClientesResponse, type ClienteFeedbackItem } from "../lib/api";
import { maskCnpjBase } from "../lib/format";
import {
  describeAuditoriaMetadata,
  labelAuditoriaAcao,
} from "../lib/audit-labels";

type Tab = "visao" | "clientes" | "empresas" | "auditoria" | "ouvidoria" | "sistema";

const FEEDBACK_TIPO: Record<string, string> = {
  sugestao: "Sugestão",
  elogio: "Elogio",
  reclamacao: "Reclamação",
};

export function AdminPlataforma() {
  const [tab, setTab] = useState<Tab>("visao");
  const [data, setData] = useState<AdminClientesResponse | null>(null);
  const [resumo, setResumo] = useState<Awaited<ReturnType<typeof api.adminResumo>> | null>(null);
  const [sistema, setSistema] = useState<Awaited<ReturnType<typeof api.adminSistema>> | null>(null);
  const [empresas, setEmpresas] = useState<Awaited<ReturnType<typeof api.adminEmpresas>>>([]);
  const [auditoria, setAuditoria] = useState<Awaited<ReturnType<typeof api.adminAuditoria>>>([]);
  const [feedback, setFeedback] = useState<ClienteFeedbackItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busca, setBusca] = useState("");
  const [novoEmail, setNovoEmail] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [vinculos, setVinculos] = useState<Record<string, string>>({});
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetSenha, setResetSenha] = useState("");
  const [toast, setToast] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const notify = (tone: "ok" | "err", text: string) => {
    setToast({ tone, text });
    setTimeout(() => setToast(null), 5000);
  };

  const reload = useCallback(async () => {
    const [c, r, s, e, a, f] = await Promise.all([
      api.adminClientes(),
      api.adminResumo(),
      api.adminSistema(),
      api.adminEmpresas(),
      api.adminAuditoria(100),
      api.adminFeedback(120),
    ]);
    setData(c);
    setResumo(r);
    setSistema(s);
    setEmpresas(e);
    setAuditoria(a);
    setFeedback(f);
    const v: Record<string, string> = {};
    for (const o of c.empresasSemDono) {
      v[o.id] = c.clientes[0]?.id ?? "";
    }
    setVinculos((prev) => ({ ...v, ...prev }));
  }, []);

  useEffect(() => {
    reload()
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [reload]);

  const clientesFiltrados = useMemo(() => {
    if (!data) return [];
    const q = busca.trim().toLowerCase();
    if (!q) return data.clientes;
    return data.clientes.filter(
      (c) =>
        c.email.toLowerCase().includes(q) ||
        c.empresas.some((e) => e.razaoSocial.toLowerCase().includes(q))
    );
  }, [data, busca]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await reload();
      notify("ok", "Dados atualizados.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : String(e));
    } finally {
      setRefreshing(false);
    }
  };

  const criarCliente = async () => {
    try {
      await api.adminCriarCliente(novoEmail, novaSenha);
      setNovoEmail("");
      setNovaSenha("");
      await reload();
      notify("ok", "Cliente criado. E-mail pode entrar em /login.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : String(e));
    }
  };

  const vincular = async (empresaId: string) => {
    const userId = vinculos[empresaId];
    if (!userId) return;
    try {
      await api.adminVincularEmpresa(empresaId, userId);
      await reload();
      notify("ok", "Empresa vinculada.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : String(e));
    }
  };

  const aplicarResetSenha = async () => {
    if (!resetUserId || !resetSenha) return;
    try {
      await api.adminResetSenha(resetUserId, resetSenha);
      setResetUserId(null);
      setResetSenha("");
      notify("ok", "Senha redefinida.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : String(e));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-muted">
        <Spinner />
        <span className="text-sm">Carregando plataforma…</span>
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

  const tabs: { id: Tab; label: string }[] = [
    { id: "visao", label: "Visão geral" },
    { id: "clientes", label: "Clientes" },
    { id: "empresas", label: "Empresas" },
    { id: "auditoria", label: "Auditoria" },
    { id: "ouvidoria", label: "Ouvidoria" },
    { id: "sistema", label: "Sistema" },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          eyebrow="Plataforma minhaCBS"
          title="Gestão da plataforma"
          description="Utilizadores, empresas CBS, auditoria e configuração operacional."
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onRefresh} disabled={refreshing}>
            {refreshing ? "Atualizando…" : "Atualizar"}
          </Button>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl border border-line bg-panel/80 px-4 py-2.5 text-sm font-semibold text-fg hover:bg-panel"
          >
            Painel CBS
          </Link>
        </div>
      </header>

      {toast && (
        <Alert tone={toast.tone === "ok" ? "success" : "error"} title={toast.tone === "ok" ? "OK" : "Erro"}>
          {toast.text}
        </Alert>
      )}

      <nav className="flex flex-wrap gap-2 border-b border-line pb-3" aria-label="Secções admin">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-brand-500/20 text-brand-100"
                : "text-muted hover:bg-panel hover:text-fg"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "visao" && resumo && (
        <div className="space-y-6">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="Utilizadores" value={resumo.totalUsers} />
            <Stat label="Empresas CBS" value={resumo.totalEmpresas} />
            <Stat label="Sem dono" value={resumo.empresasSemDono} warn={resumo.empresasSemDono > 0} />
            <Stat label="Consultas (24 h)" value={resumo.consultas24h} />
            <Stat label="Novos users (7 d)" value={resumo.novosUsuarios7d} />
            <Stat label="Novas empresas (7 d)" value={resumo.novasEmpresas7d} />
          </dl>
          {data && data.empresasSemDono.length > 0 && (
            <Card title="Ação rápida — empresas órfãs">
              <p className="mb-3 text-sm text-muted">
                {data.empresasSemDono.length} empresa(s) sem utilizador. Vincule na aba{" "}
                <strong className="text-fg">Clientes</strong> ou <strong className="text-fg">Empresas</strong>.
              </p>
              <Button variant="secondary" onClick={() => setTab("clientes")}>
                Ir para vínculos
              </Button>
            </Card>
          )}
        </div>
      )}

      {tab === "clientes" && data && (
        <div className="space-y-6">
          <Card title="Convidar novo cliente">
            <p className="mb-4 text-sm text-muted">
              Cadastro público fechado em produção. Senha: mín. 12 caracteres, letras e números.
            </p>
            <div className="grid gap-4 lg:grid-cols-3">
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
              <div className="flex items-end">
                <Button onClick={criarCliente} disabled={!novoEmail || novaSenha.length < 12}>
                  Criar cliente
                </Button>
              </div>
            </div>
          </Card>

          <Card title="Utilizadores">
            <Field label="Buscar" htmlFor="busca" hint="E-mail ou razão social da empresa.">
              <Input
                id="busca"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="filtrar…"
              />
            </Field>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                    <th className="py-2 pr-3">E-mail</th>
                    <th className="py-2 pr-3">Cadastro</th>
                    <th className="py-2 pr-3">Empresas</th>
                    <th className="py-2 pr-3">Perfil</th>
                    <th className="py-2">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {clientesFiltrados.map((c) => (
                    <tr key={c.id} className="border-b border-line/50 align-top">
                      <td className="py-3 pr-3">
                        <span className="font-medium text-fg">{c.email}</span>
                        <p className="mt-0.5 font-mono text-[10px] text-muted">{c.id}</p>
                      </td>
                      <td className="py-3 pr-3 text-xs text-muted tabular-nums">
                        {new Date(c.createdAt).toLocaleString("pt-BR")}
                      </td>
                      <td className="py-3 pr-3 text-xs">
                        {c.empresas.length === 0 ? (
                          <span className="text-muted">Nenhuma</span>
                        ) : (
                          <ul className="space-y-1 text-muted">
                            {c.empresas.map((e) => (
                              <li key={e.id}>
                                {e.razaoSocial} · {maskCnpjBase(e.cnpjBase)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        {c.isPlatformAdmin ? (
                          <Badge tone="warn">Admin</Badge>
                        ) : (
                          <Badge tone="default">Cliente</Badge>
                        )}
                      </td>
                      <td className="py-3">
                        <Button
                          type="button"
                          variant="ghost"
                          className="text-xs"
                          onClick={() => {
                            setResetUserId(c.id);
                            setResetSenha("");
                          }}
                        >
                          Redefinir senha
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {data.empresasSemDono.length > 0 && (
            <Card title="Vincular empresas órfãs">
              <ul className="space-y-3">
                {data.empresasSemDono.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-col gap-2 rounded-xl border border-line bg-ink/30 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-medium text-fg">{e.razaoSocial}</p>
                      <p className="text-xs text-muted">
                        CNPJ {maskCnpjBase(e.cnpjBase)} · {new Date(e.createdAt).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        className="rounded-lg border border-line bg-ink px-2 py-2 text-sm text-fg"
                        value={vinculos[e.id] ?? ""}
                        onChange={(ev) =>
                          setVinculos((prev) => ({ ...prev, [e.id]: ev.target.value }))
                        }
                      >
                        {data.clientes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.email}
                          </option>
                        ))}
                      </select>
                      <Button variant="secondary" type="button" onClick={() => vincular(e.id)}>
                        Vincular
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {tab === "empresas" && (
        <Card title="Todas as empresas CBS">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase text-muted">
                  <th className="py-2 pr-3">Razão social</th>
                  <th className="py-2 pr-3">CNPJ base</th>
                  <th className="py-2 pr-3">Dono</th>
                  <th className="py-2">Criada em</th>
                </tr>
              </thead>
              <tbody>
                {empresas.map((e) => (
                  <tr key={e.id} className="border-b border-line/40">
                    <td className="py-2.5 pr-3 font-medium">{e.razaoSocial}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted">{maskCnpjBase(e.cnpjBase)}</td>
                    <td className="py-2.5 pr-3 text-muted">{e.ownerEmail ?? "— órfã —"}</td>
                    <td className="py-2.5 text-xs text-muted tabular-nums">
                      {new Date(e.createdAt).toLocaleString("pt-BR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "auditoria" && (
        <Card
          title="Eventos recentes"
          subtitle="Login, consultas CBS, DARF e ações de administração — com duração, tíquete e mensagens de erro"
        >
          <div className="max-h-[28rem] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-ink-2">
                <tr className="border-b border-line text-muted uppercase">
                  <th className="py-2 pr-2">Quando</th>
                  <th className="py-2 pr-2">Ator</th>
                  <th className="py-2 pr-2">Ação</th>
                  <th className="py-2">Detalhe</th>
                </tr>
              </thead>
              <tbody>
                {auditoria.map((row, i) => (
                  <tr key={i} className="border-b border-line/30 align-top">
                    <td className="py-2 pr-2 whitespace-nowrap text-muted tabular-nums">
                      {new Date(row.createdAt).toLocaleString("pt-BR")}
                    </td>
                    <td className="py-2 pr-2 text-muted" title={row.actor}>
                      {row.actor}
                    </td>
                    <td className="py-2 pr-2 text-fg" title={row.acao}>
                      {labelAuditoriaAcao(row.acao)}
                    </td>
                    <td className="py-2 text-xs text-muted leading-relaxed">
                      {describeAuditoriaMetadata(row.acao, row.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "ouvidoria" && (
        <Card title="Mensagens dos clientes" subtitle="Sugestões, elogios e reclamações enviadas na área Contato">
          {feedback.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma mensagem ainda.</p>
          ) : (
            <div className="max-h-[28rem] space-y-4 overflow-y-auto">
              {feedback.map((row) => (
                <article
                  key={row.id}
                  className="rounded-xl border border-line/60 bg-ink/40 px-4 py-3 text-sm"
                >
                  <header className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        row.tipo === "reclamacao"
                          ? "err"
                          : row.tipo === "elogio"
                            ? "ok"
                            : "default"
                      }
                    >
                      {FEEDBACK_TIPO[row.tipo] ?? row.tipo}
                    </Badge>
                    <span className="text-xs text-muted tabular-nums">
                      {new Date(row.createdAt).toLocaleString("pt-BR")}
                    </span>
                    <span className="text-xs text-muted">· {row.userEmail}</span>
                    {row.empresaRazao && (
                      <span className="text-xs text-muted">
                        · {row.empresaRazao}
                        {row.empresaCnpj ? ` (${row.empresaCnpj})` : ""}
                      </span>
                    )}
                  </header>
                  <p className="whitespace-pre-wrap text-fg/90">{row.mensagem}</p>
                  {row.contatoResposta && (
                    <p className="mt-2 text-xs text-muted">
                      Contacto para resposta: <span className="text-fg">{row.contatoResposta}</span>
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "sistema" && sistema && (
        <Card title="Configuração em execução">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Row label="URL pública" value={sistema.publicUrl} />
            <Row label="Cadastro público" value={sistema.registrationOpen ? "Aberto" : "Fechado"} />
            <Row label="Cookie seguro (HTTPS)" value={sistema.cookieSecure ? "Sim" : "Não"} />
            <Row
              label="Credencial RF automática"
              value={sistema.rfAutoCredentials ? "Ativa" : "Desativada"}
            />
          </dl>
          <p className="mt-4 text-xs text-muted">
            Alterações via variáveis de ambiente no Docker da VPS. Ver{" "}
            <code className="text-fg">docs/SECURITY.md</code>.
          </p>
        </Card>
      )}

      {resetUserId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-labelledby="reset-title"
        >
          <Card title="Redefinir senha do cliente">
            <Field label="Nova senha" htmlFor="resetPass">
              <Input
                id="resetPass"
                type="password"
                value={resetSenha}
                onChange={(e) => setResetSenha(e.target.value)}
                minLength={12}
                autoComplete="new-password"
              />
            </Field>
            <div className="mt-4 flex gap-2">
              <Button onClick={aplicarResetSenha} disabled={resetSenha.length < 12}>
                Salvar
              </Button>
              <Button variant="ghost" onClick={() => setResetUserId(null)}>
                Cancelar
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  warn,
}: {
  label: string;
  value: number;
  warn?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-4 py-3 ${
        warn ? "border-gold-600/40 bg-gold-900/15" : "border-line bg-ink/50"
      }`}
    >
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line/60 px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-fg">{value}</dd>
    </div>
  );
}