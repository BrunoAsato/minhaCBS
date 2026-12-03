import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Field, Input, PageHeader, Spinner } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { api } from "../lib/api";
import { extrairChavesApuracao } from "@minhacbs/cbs-client";
export function Config() {
  const { empresaAtiva } = useEmpresa();
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [saved, setSaved] = useState(false);
  const [diffMsg, setDiffMsg] = useState<string | null>(null);
  const [autoCapable, setAutoCapable] = useState(false);
  const [certMsg, setCertMsg] = useState<string | null>(null);
  const [regenLoading, setRegenLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [certSenha, setCertSenha] = useState("");
  const [oauthMsg, setOauthMsg] = useState<string | null>(null);
  const [oauthOk, setOauthOk] = useState<boolean | null>(null);
  const [testandoOAuth, setTestandoOAuth] = useState(false);
  const [verificandoApis, setVerificandoApis] = useState(false);
  const [apisCobertura, setApisCobertura] = useState<
    Array<{ tipo: string; disponivel: boolean; detalhe?: string }> | null
  >(null);

  useEffect(() => {
    if (empresaAtiva) {
      api.getCredencial(empresaAtiva.id).then((c) => setClientId(c.clientId));
    }
  }, [empresaAtiva?.id]);

  useEffect(() => {
    api.getRfCapabilities().then(
      (c) => setAutoCapable(c.autoCredencial),
      () => setAutoCapable(false)
    );
  }, []);

  const salvarCredencial = async () => {
    if (!empresaAtiva || !clientSecret) return;
    setOauthMsg(null);
    setOauthOk(null);
    let res: Awaited<ReturnType<typeof api.updateCredencial>>;
    try {
      res = await api.updateCredencial(
        empresaAtiva.id,
        clientId.trim(),
        clientSecret.trim()
      );
    } catch (e) {
      setOauthOk(false);
      setOauthMsg(e instanceof Error ? e.message : String(e));
      return;
    }
    setClientId(res.clientId);
    setClientSecret("");
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    if (res.oauth?.tested) {
      setOauthOk(res.oauth.ok);
      setOauthMsg(
        res.oauth.ok
          ? `Conexão com a Receita OK. Token válido por ~${Math.round((res.oauth.expiresInSec ?? 0) / 60)} min.`
          : (res.oauth.error ?? "Token recusado.")
      );
    }
  };

  const verificarApis = async () => {
    if (!empresaAtiva) return;
    setVerificandoApis(true);
    setApisCobertura(null);
    try {
      const r = await api.verificarApisCredencial(empresaAtiva.id);
      setApisCobertura(r.resultados);
    } catch (e) {
      setApisCobertura([]);
      setOauthOk(false);
      setOauthMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setVerificandoApis(false);
    }
  };

  const testarOAuth = async () => {
    if (!empresaAtiva) return;
    setTestandoOAuth(true);
    setOauthMsg(null);
    setOauthOk(null);
    try {
      const r = await api.validarCredencialOAuth(empresaAtiva.id);
      setOauthOk(true);
      setOauthMsg(
        `Token obtido com sucesso. Validade aproximada: ${Math.round(r.expiresInSec / 60)} min.`
      );
    } catch (e) {
      setOauthOk(false);
      setOauthMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setTestandoOAuth(false);
    }
  };

  const enviarCertificado = async () => {
    if (!empresaAtiva) return;
    const file = fileRef.current?.files?.[0];
    if (!file || !certSenha) {
      setCertMsg("Selecione o .pfx e informe a senha.");
      return;
    }
    setCertMsg(null);
    try {
      await api.uploadCertificadoServidor(empresaAtiva.id, file, certSenha);
      setCertSenha("");
      if (fileRef.current) fileRef.current.value = "";
      setCertMsg("Certificado armazenado (cifrado) no servidor.");
    } catch (e) {
      setCertMsg(e instanceof Error ? e.message : String(e));
    }
  };

  const regenerarAuto = async () => {
    if (!empresaAtiva) return;
    setRegenLoading(true);
    setCertMsg(null);
    try {
      const r = await api.regenerarCredencialAutomatica(empresaAtiva.id);
      setClientId(r.clientId);
      setCertMsg(`Credenciais renovadas via ${r.portal}`);
    } catch (e) {
      setCertMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setRegenLoading(false);
    }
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

  if (!empresaAtiva) return null;

  return (
        <div className="mx-auto max-w-2xl space-y-6">
          <PageHeader
            eyebrow="Administração"
            title="Configurações"
            description="Credenciais da Receita Integra e ferramentas da empresa ativa."
          />

          <Card title="Credenciais Receita Integra">
            <Alert tone="info" title="Manual ou automático">
              Você pode atualizar <code>client_id</code>/<code>client_secret</code> manualmente
              ou, com certificado guardado no servidor, regenerar pelo portal automaticamente.
            </Alert>
            <Alert tone="warn" title="Pagamentos e Recolhimentos">
              Se Créditos/Débitos funcionam mas Pagamentos retorna <strong>404</strong>, a
              credencial atual provavelmente foi gerada só para parte das APIs. No{" "}
              <strong>Receita Integra</strong>, ao criar credencial, marque todas as APIs da{" "}
              <strong>Apuração Assistida CBS</strong> (Pagamentos e Recolhimentos incluídos).
              Depois salve o novo par aqui.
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
            {apisCobertura && apisCobertura.length > 0 && (
              <Alert tone="info" title="Cobertura das APIs (teste na Receita)">
                <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
                  {apisCobertura.map((a) => (
                    <li key={a.tipo}>
                      <span className="font-mono">{a.tipo}</span>:{" "}
                      {a.disponivel ? (
                        <span className="text-emerald-400">liberada</span>
                      ) : (
                        <span className="text-amber-300">
                          indisponível
                          {a.detalhe ? ` — ${a.detalhe}` : ""}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted">
                  APIs liberadas com HTTP 201 podem ter aberto uma solicitação na RF (cota
                  diária).
                </p>
              </Alert>
            )}
            {oauthMsg && (
              <Alert
                tone={oauthOk ? "success" : "error"}
                title="Teste OAuth (Receita Integra)"
              >
                {oauthMsg}
              </Alert>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={salvarCredencial} disabled={!clientSecret}>
                Salvar credenciais
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={testarOAuth}
                disabled={testandoOAuth}
              >
                {testandoOAuth ? (
                  <span className="inline-flex items-center gap-2">
                    <Spinner className="size-4 border-2" />
                    Testando…
                  </span>
                ) : (
                  "Testar token OAuth"
                )}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={verificarApis}
                disabled={verificandoApis}
              >
                {verificandoApis ? (
                  <span className="inline-flex items-center gap-2">
                    <Spinner className="size-4 border-2" />
                    Verificando APIs…
                  </span>
                ) : (
                  "Verificar APIs CBS"
                )}
              </Button>
              {autoCapable && (
                <Button variant="secondary" onClick={regenerarAuto} disabled={regenLoading}>
                  {regenLoading ? (
                    <span className="inline-flex items-center gap-2">
                      <Spinner className="size-4 border-2" />
                      Regenerando…
                    </span>
                  ) : (
                    "Regenerar automaticamente"
                  )}
                </Button>
              )}
              {saved && (
                <span className="text-sm text-emerald-400">Atualizado com sucesso.</span>
              )}
            </div>
          </Card>

          {autoCapable && (
            <Card title="Certificado no servidor" subtitle="Opcional — renovação automática">
              <Alert tone="warn" title="Risco">
                O arquivo fica cifrado no banco. Envie apenas se confia neste servidor.
              </Alert>
              <div className="mt-4 space-y-4">
                <Field label="Arquivo .pfx / .p12" htmlFor="cfgCert">
                  <input
                    ref={fileRef}
                    id="cfgCert"
                    type="file"
                    accept=".pfx,.p12"
                    className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-2 file:text-sm file:text-fg"
                  />
                </Field>
                <Field label="Senha do certificado" htmlFor="cfgCertPass">
                  <Input
                    id="cfgCertPass"
                    type="password"
                    value={certSenha}
                    onChange={(e) => setCertSenha(e.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
                <Button variant="secondary" onClick={enviarCertificado}>
                  Salvar certificado no servidor
                </Button>
                {certMsg && <p className="text-sm text-muted">{certMsg}</p>}
              </div>
            </Card>
          )}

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
              <p className="mt-2 text-sm text-muted">{diffMsg}</p>
            )}
          </Card>
        </div>
  );
}