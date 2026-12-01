import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Spinner,
  Stepper,
} from "@minhacbs/ui";
import { api } from "../lib/api";
import { useEmpresa } from "../context/EmpresaContext";
import { maskCnpj14, maskCnpjBase, onlyDigits } from "../lib/format";
import { mergeCnpjFields } from "../lib/cnpj";

const STEPS = [
  { id: 1, title: "Empresa" },
  { id: 2, title: "Credenciais RF" },
  { id: 3, title: "Confirmar" },
];

export function Onboarding() {
  const navigate = useNavigate();
  const { refresh, setEmpresaId } = useEmpresa();
  const [step, setStep] = useState(1);
  const [cnpjBase, setCnpjBase] = useState("");
  const [razao, setRazao] = useState("");
  const [cnpj14, setCnpj14] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);

  const { base: cnpjBaseNorm, completo: cnpj14Norm } = useMemo(
    () => mergeCnpjFields(cnpjBase, cnpj14),
    [cnpjBase, cnpj14]
  );

  const step1Ok = razao.trim().length >= 2 && cnpjBaseNorm.length === 8;
  const step2Ok =
    clientId.trim().length > 4 && clientSecret.length >= 8 && step1Ok;

  const goStep2 = () => {
    if (!step1Ok) {
      setStep1Error(
        cnpjBaseNorm.length !== 8
          ? "Informe o CNPJ com 8 dígitos (raiz) ou os 14 dígitos no campo completo."
          : "Informe a razão social."
      );
      return;
    }
    setStep1Error(null);
    setStep(2);
  };

  const onCnpjBaseChange = (raw: string) => {
    const d = onlyDigits(raw).slice(0, 14);
    if (d.length > 8) {
      setCnpjBase(d.slice(0, 8));
      setCnpj14(d);
    } else {
      setCnpjBase(d);
    }
    setStep1Error(null);
  };

  const onCnpj14Change = (raw: string) => {
    const d = onlyDigits(raw).slice(0, 14);
    setCnpj14(d);
    if (d.length >= 8) setCnpjBase(d.slice(0, 8));
    setStep1Error(null);
  };

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      const empresa = await api.createEmpresa({
        cnpjBase: cnpjBaseNorm,
        razaoSocial: razao.trim(),
        cnpjCompleto: cnpj14Norm || undefined,
        clientId: clientId.trim(),
        clientSecret,
      });
      await refresh();
      setEmpresaId(empresa.id);
      navigate("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-10">
      <PageHeader
        eyebrow="Onboarding"
        title="Conectar à Apuração CBS"
        description="Três passos — dados da empresa, credenciais da API e confirmação."
      />

      <Stepper steps={STEPS} current={step} />

      {step === 1 && (
        <Card title="Identificação da empresa" subtitle="CNPJ e razão social para o painel">
          <Alert tone="info" title="Certificado digital">
            Na web, o certificado A1/A3 é usado{" "}
            <strong>no portal da Receita Federal</strong> (navegador do seu computador).
            Não enviamos arquivo <code>.pfx</code> nem armazenamos o certificado no servidor.
          </Alert>
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              goStep2();
            }}
          >
            <Field label="Razão social" htmlFor="razao" required>
              <Input
                id="razao"
                value={razao}
                onChange={(e) => {
                  setRazao(e.target.value);
                  setStep1Error(null);
                }}
                placeholder="Nome empresarial"
                autoComplete="organization"
                required
                minLength={2}
              />
            </Field>
            <Field
              label="CNPJ base (8 dígitos)"
              htmlFor="cnpjBase"
              required
              hint="Ou preencha só o CNPJ completo abaixo — a raiz é preenchida automaticamente."
            >
              <Input
                id="cnpjBase"
                inputMode="numeric"
                className="tabular-nums"
                value={maskCnpjBase(cnpjBaseNorm || cnpjBase)}
                onChange={(e) => onCnpjBaseChange(e.target.value)}
                placeholder="00.000.000"
                autoComplete="off"
              />
            </Field>
            <Field
              label="CNPJ completo (opcional)"
              htmlFor="cnpj14"
              hint="Recomendado para DARF. Aceita com ou sem pontuação."
            >
              <Input
                id="cnpj14"
                inputMode="numeric"
                className="tabular-nums"
                value={maskCnpj14(cnpj14)}
                onChange={(e) => onCnpj14Change(e.target.value)}
                placeholder="00.000.000/0001-00"
                autoComplete="off"
              />
            </Field>
            {step1Error && (
              <p className="text-sm text-red-400" role="alert">
                {step1Error}
              </p>
            )}
            {!step1Ok && !step1Error && (
              <p className="text-xs text-muted">
                Para continuar: razão social e CNPJ (8 ou 14 dígitos).
              </p>
            )}
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => navigate("/")}>
                Voltar ao início
              </Button>
              <Button type="submit">Continuar</Button>
            </div>
          </form>
        </Card>
      )}

      {step === 2 && (
        <Card
          title="Credenciais Receita Integra"
          subtitle="Serviço “Gerar Credencial de Acesso para API”"
        >
          <Button
            type="button"
            variant="secondary"
            className="mb-4 w-full sm:w-auto"
            onClick={() => api.openPortalRf("https://servicos.receitafederal.gov.br")}
          >
            Abrir portal da Receita Federal ↗
          </Button>
          <ol className="mb-5 list-decimal space-y-2 pl-5 text-sm text-muted">
            <li>Entre com certificado digital no portal.</li>
            <li>
              Localize <em>Gerar Credencial de Acesso para API</em>.
            </li>
            <li>
              Cole <code className="text-fg">client_id</code> e{" "}
              <code className="text-fg">client_secret</code> abaixo.
            </li>
          </ol>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (step2Ok) setStep(3);
            }}
          >
            <Field label="client_id" htmlFor="clientId" required>
              <Input
                id="clientId"
                className="font-mono text-xs"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                autoComplete="off"
                required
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
                required
                minLength={8}
              />
            </Field>
            {!step2Ok && (
              <p className="text-xs text-muted">
                Preencha client_id e client_secret (mínimo 8 caracteres).
              </p>
            )}
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setStep(1)}>
                Voltar
              </Button>
              <Button type="submit" disabled={!step2Ok}>
                Revisar
              </Button>
            </div>
          </form>
        </Card>
      )}

      {step === 3 && (
        <Card title="Confirmar cadastro">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Stat label="Empresa" value={razao} />
            <Stat label="CNPJ base" value={maskCnpjBase(cnpjBaseNorm)} />
            {cnpj14Norm && (
              <Stat label="CNPJ completo" value={maskCnpj14(cnpj14Norm)} />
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
            <Button type="button" variant="ghost" onClick={() => setStep(2)} disabled={loading}>
              Voltar
            </Button>
            <Button type="button" onClick={submit} disabled={loading}>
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
    <div className="rounded-xl border border-line bg-ink/50 px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`mt-0.5 font-medium text-fg ${mono ? "font-mono text-xs" : ""}`}>
        {value}
      </dd>
    </div>
  );
}