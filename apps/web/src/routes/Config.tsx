import { useEffect, useState } from "react";
import { Alert, Button, Card, Field, Input } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { api } from "../lib/api";
import { extrairChavesApuracao } from "@minhacbs/cbs-client";
import { RequireEmpresa } from "../components/RequireEmpresa";

export function Config() {
  const { empresaAtiva } = useEmpresa();
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [saved, setSaved] = useState(false);
  const [diffMsg, setDiffMsg] = useState<string | null>(null);

  useEffect(() => {
    if (empresaAtiva) {
      api.getCredencial(empresaAtiva.id).then((c) => setClientId(c.clientId));
    }
  }, [empresaAtiva?.id]);

  const salvarCredencial = async () => {
    if (!empresaAtiva || !clientSecret) return;
    await api.updateCredencial(empresaAtiva.id, clientId, clientSecret);
    setClientSecret("");
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const compararSnapshots = async () => {
    if (!empresaAtiva) return;
    const res = await api.diffSnapshots(empresaAtiva.id, "creditos");
    const r = res as {
      message?: string;
      anterior?: unknown;
      atual?: unknown;
    };
    if (r.message) {
      setDiffMsg(r.message);
      return;
    }
    const ant = extrairChavesApuracao(r.anterior);
    const atu = extrairChavesApuracao(r.atual);
    setDiffMsg(
      `Novos/alterados: ${atu.length - ant.length} chaves (comparativo simplificado).`
    );
  };

  return (
    <RequireEmpresa>
      {empresaAtiva && (
        <div className="mx-auto max-w-2xl space-y-6">
          <header>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
              Administração
            </p>
            <h1 className="text-3xl font-bold">Configurações</h1>
          </header>

          <Card title="Credenciais Receita Integra">
            <Alert tone="info" title="Certificado digital">
              Use o certificado no portal da RF no seu computador. Nunca envie arquivo{" "}
              <code>.pfx</code> para este servidor.
            </Alert>
            <div className="mt-4 space-y-4">
              <Field label="client_id" htmlFor="cfgClientId">
                <Input
                  id="cfgClientId"
                  className="font-mono text-xs"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                />
              </Field>
              <Field label="Novo client_secret" htmlFor="cfgSecret">
                <Input
                  id="cfgSecret"
                  type="password"
                  className="font-mono text-xs"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  autoComplete="new-password"
                />
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={salvarCredencial} disabled={!clientSecret}>
                Salvar credenciais
              </Button>
              {saved && (
                <span className="text-sm text-emerald-400">Atualizado com sucesso.</span>
              )}
            </div>
          </Card>

          <Card title="Portal Receita Federal">
            <Button variant="secondary" onClick={() => api.openPortalRf()}>
              Abrir portal ↗
            </Button>
          </Card>

          <Card title="Comparar snapshots (créditos)">
            <Button variant="secondary" onClick={compararSnapshots}>
              Executar diff
            </Button>
            {diffMsg && (
              <p className="mt-2 text-sm text-slate-400">{diffMsg}</p>
            )}
          </Card>
        </div>
      )}
    </RequireEmpresa>
  );
}