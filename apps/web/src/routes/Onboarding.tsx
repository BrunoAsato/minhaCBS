import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Button, Card, Field, Input, Spinner, Stepper } from "@minhacbs/ui";
import { api } from "../lib/api";
import { useEmpresa } from "../context/EmpresaContext";
import { maskCnpj14, maskCnpjBase, onlyDigits } from "../lib/format";

const STEPS = [
  { id: 1, title: "Empresa" },
  { id: 2, title: "Credenciais RF" },
  { id: 3, title: "Confirmar" },
];

export function Onboarding() {
  const navigate = useNavigate();
  const { refresh } = useEmpresa();
  const [step, setStep] = useState(1);
  const [cnpjBase, setCnpjBase] = useState("");
  const [razao, setRazao] = useState("");
  const [cnpj14, setCnpj14] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const cnpjBaseOk = onlyDigits(cnpjBase).length === 8;
  const step2Ok =
    clientId.trim().length > 4 &&
    clientSecret.length >= 8 &&
    cnpjBaseOk &&
    razao.trim().length >= 3;

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await api.createEmpresa({
        cnpjBase: onlyDigits(cnpjBase).slice(0, 8),
        razaoSocial: razao.trim(),
        cnpjCompleto: onlyDigits(cnpj14).slice(0, 14) || undefined,
        clientId: clientId.trim(),
        clientSecret,
      });
      await refresh();
      navigate("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-10">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
          Onboarding
        </p>
        <h1 className="text-3xl font-bold tracking-tight">Conectar à Apuração CBS</h1>
        <p className="text-sm text-slate-400">
          Três passos — dados da empresa, credenciais da API e confirmação.
        </p>
      </header>

      <Stepper steps={STEPS} current={step} />

      {step === 1 && (
        <Card title="Identificação da empresa" subtitle="CNPJ e razão social para o painel">
          <Alert tone="info" title="Certificado digital">
            Na web, o certificado A1/A3 é usado{" "}
            <strong>no portal da Receita Federal</strong> (navegador do seu computador).
            Não enviamos arquivo <code>.pfx</code> nem armazenamos o certificado no servidor.
          </Alert>
          <div className="mt-5 space-y-4">
            <Field label="Razão social" htmlFor="razao" required>
              <Input
                id="razao"
                value={razao}
                onChange={(e) => setRazao(e.target.value)}
                placeholder="Nome empresarial"
                autoComplete="organization"
              />
            </Field>
            <Field label="CNPJ base (8 dígitos)" htmlFor="cnpjBase" required>
              <Input
                id="cnpjBase"
                inputMode="numeric"
                className="tabular-nums"
                value={maskCnpjBase(cnpjBase)}
                onChange={(e) => setCnpjBase(onlyDigits(e.target.value))}
                placeholder="00.000.000"
              />
            </Field>
            <Field
              label="CNPJ completo (opcional)"
              htmlFor="cnpj14"
              hint="Recomendado para DARF e operações por estabelecimento."
            >
              <Input
                id="cnpj14"
                inputMode="numeric"
                className="tabular-nums"
                value={maskCnpj14(cnpj14)}
                onChange={(e) => setCnpj14(onlyDigits(e.target.value))}
                placeholder="00.000.000/0000-00"
              />
            </Field>
          </div>
          <div className="mt-6 flex flex-wrap justify-between gap-2">
            <Button variant="ghost" onClick={() => navigate("/")}>
              Voltar ao início
            </Button>
            <Button disabled={!razao.trim() || !cnpjBaseOk} onClick={() => setStep(2)}>
              Continuar
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card
          title="Credenciais Receita Integra"
          subtitle="Serviço “Gerar Credencial de Acesso para API”"
        >
          <Button
            variant="secondary"
            className="mb-4 w-full sm:w-auto"
            onClick={() => api.openPortalRf("https://servicos.receitafederal.gov.br")}
          >
            Abrir portal da Receita Federal ↗
          </Button>
          <ol className="mb-5 list-decimal space-y-2 pl-5 text-sm text-slate-400">
            <li>Entre com certificado digital no portal.</li>
            <li>Localize <em>Gerar Credencial de Acesso para API</em>.</li>
            <li>Cole <code className="text-slate-200">client_id</code> e{" "}
              <code className="text-slate-200">client_secret</code> abaixo.</li>
          </ol>
          <p className="mb-4 text-xs text-slate-500">
            O <strong>client_secret</strong> é criptografado no banco (AES-256-GCM); apenas a API
            usa o valor em memória nas consultas à RF.
          </p>
          <div className="space-y-4">
            <Field label="client_id" htmlFor="clientId" required>
              <Input
                id="clientId"
                className="font-mono text-xs"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                autoComplete="off"
              />
            </Field>
            <Field label="client_secret" htmlFor="clientSecret" required>
              <Input
                id="clientSecret"
                type="password"
                className="font-mono text-xs"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
          </div>
          <div className="mt-6 flex flex-wrap justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(1)}>
              Voltar
            </Button>
            <Button disabled={!step2Ok} onClick={() => setStep(3)}>
              Revisar
            </Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card title="Confirmar cadastro">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Stat label="Empresa" value={razao} />
            <Stat label="CNPJ base" value={maskCnpjBase(cnpjBase)} />
            {onlyDigits(cnpj14).length === 14 && (
              <Stat label="CNPJ completo" value={maskCnpj14(cnpj14)} />
            )}
            <Stat label="client_id" value={`${clientId.slice(0, 12)}…`} mono />
          </dl>
          {error && (
            <div className="mt-4">
              <Alert tone="error" title="Não foi possível salvar">
                {error}
              </Alert>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(2)} disabled={loading}>
              Voltar
            </Button>
            <Button onClick={submit} disabled={loading}>
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner className="size-4 border-2" /> Salvando…
                </span>
              ) : (
                "Concluir e abrir painel"
              )}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`mt-0.5 font-medium text-slate-100 ${mono ? "font-mono text-xs" : ""}`}>
        {value}
      </dd>
    </div>
  );
}