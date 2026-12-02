import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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

type CredMode = "manual" | "auto";

export function Onboarding() {
  const navigate = useNavigate();
  const location = useLocation();
  const precisaCadastro =
    (location.state as { reason?: string } | null)?.reason === "identificacao";
  const { refresh, setEmpresaId, empresas } = useEmpresa();
  const [step, setStep] = useState(1);
  const [cnpjBase, setCnpjBase] = useState("");
  const [razao, setRazao] = useState("");
  const [cnpj14, setCnpj14] = useState("");
  const [credMode, setCredMode] = useState<CredMode>("manual");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [certThumbprint, setCertThumbprint] = useState<string | undefined>();
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certPassword, setCertPassword] = useState("");
  const [storeCertOnServer, setStoreCertOnServer] = useState(false);
  const [autoAvailable, setAutoAvailable] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [autoDone, setAutoDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);

  useEffect(() => {
    api.getRfCapabilities().then(
      (c) => setAutoAvailable(c.autoCredencial),
      () => setAutoAvailable(false)
    );
  }, []);

  const { base: cnpjBaseNorm, completo: cnpj14Norm } = useMemo(
    () => mergeCnpjFields(cnpjBase, cnpj14),
    [cnpjBase, cnpj14]
  );

  const step1Ok = razao.trim().length >= 2 && cnpjBaseNorm.length === 8;
  const step2OkManual =
    clientId.trim().length > 4 && clientSecret.length >= 8 && step1Ok;
  const step2OkAuto = autoDone && step2OkManual;
  const step2Ok = credMode === "manual" ? step2OkManual : step2OkAuto;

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

  const switchCredMode = (mode: CredMode) => {
    setCredMode(mode);
    setError(null);
    setAutoDone(false);
    if (mode === "manual") {
      setClientId("");
      setClientSecret("");
    }
  };

  const gerarAutomatico = async () => {
    if (!certFile || !certPassword) {
      setError("Selecione o arquivo .pfx/.p12 e informe a senha.");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const r = await api.gerarCredencialAutomatica({
        file: certFile,
        senha: certPassword,
        cnpjBase: cnpjBaseNorm,
      });
      setClientId(r.clientId);
      setClientSecret(r.clientSecret);
      setCertThumbprint(r.certThumbprint);
      setAutoDone(true);
    } catch (e) {
      setAutoDone(false);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGenerating(false);
    }
  };

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      const empresa = await api.createEmpresa({
        cnpjBase: cnpjBaseNorm,
        razaoSocial: razao.trim(),
        cnpjCompleto: cnpj14Norm || undefined,
        certThumbprint,
        clientId: clientId.trim(),
        clientSecret,
      });
      if (credMode === "auto" && storeCertOnServer && certFile && certPassword) {
        await api.uploadCertificadoServidor(empresa.id, certFile, certPassword);
      }
      await refresh(empresa.id);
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

      {empresas.length > 0 && step === 1 && (
        <Card title="Suas empresas já cadastradas">
          <p className="mb-4 text-sm text-muted">
            Escolha qual empresa abrir neste navegador. Só aparecem empresas vinculadas à sua conta.
          </p>
          <ul className="space-y-2">
            {empresas.map((e) => (
              <li key={e.id}>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full justify-start text-left"
                  onClick={() => {
                    setEmpresaId(e.id);
                    localStorage.setItem("minhacbs.empresaId", e.id);
                    navigate("/");
                  }}
                >
                  {e.razaoSocial} · {maskCnpjBase(e.cnpjBase)}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(precisaCadastro || step === 1) && (
        <Alert tone="warn" title="Acesso ao painel">
          Para entrar no minhaCBS, a empresa precisa concluir este cadastro e identificação
          (CNPJ + credenciais da Receita Integra). Não há consulta CBS sem esse passo.
        </Alert>
      )}

      {step === 1 && (
        <Card title="Identificação da empresa" subtitle="CNPJ e razão social para o painel">
          <Alert tone="info" title="Como obter credenciais">
            No passo seguinte você escolhe: <strong>manual</strong> (certificado no seu PC,
            copiar <code>client_id</code>/<code>client_secret</code>) ou{" "}
            <strong>automático</strong> (enviar .pfx e senha — o servidor acessa o portal da
            Receita e gera as credenciais para você).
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
          <div className="mb-5 flex flex-wrap gap-2">
            <Button
              type="button"
              variant={credMode === "manual" ? "primary" : "secondary"}
              onClick={() => switchCredMode("manual")}
            >
              Manual (portal no meu PC)
            </Button>
            <Button
              type="button"
              variant={credMode === "auto" ? "primary" : "secondary"}
              onClick={() => switchCredMode("auto")}
              disabled={!autoAvailable}
              title={
                autoAvailable
                  ? undefined
                  : "Geração automática desativada neste servidor"
              }
            >
              Automático (enviar certificado)
            </Button>
          </div>

          {credMode === "manual" && (
            <>
              <Button
                type="button"
                variant="secondary"
                className="mb-4 w-full sm:w-auto"
                onClick={() => api.openPortalRf("https://consumo.tributos.gov.br")}
              >
                Abrir portal CBS (tributos.gov.br) ↗
              </Button>
              <ol className="mb-5 list-decimal space-y-2 pl-5 text-sm text-muted">
                <li>Entre com certificado digital ou gov.br no portal.</li>
                <li>
                  Localize <em>Gerar Credencial de Acesso para API</em>.
                </li>
                <li>
                  Cole <code className="text-fg">client_id</code> e{" "}
                  <code className="text-fg">client_secret</code> abaixo.
                </li>
              </ol>
            </>
          )}

          {credMode === "auto" && (
            <Alert tone="warn" title="Dados sensíveis no servidor">
              O certificado e a senha trafegam por HTTPS e ficam cifrados se você marcar
              “manter no servidor” ao concluir. Use apenas se confia nesta instalação.
              A automação pode falhar se o portal exigir passos extras (gov.br, captcha).
            </Alert>
          )}

          {credMode === "auto" && (
            <div className="mt-4 space-y-4">
              <Field label="Certificado A1 (.pfx ou .p12)" htmlFor="certFile" required>
                <input
                  ref={fileRef}
                  id="certFile"
                  type="file"
                  accept=".pfx,.p12,application/x-pkcs12"
                  className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-2 file:text-sm file:text-fg"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setCertFile(f);
                    setAutoDone(false);
                  }}
                />
              </Field>
              <Field label="Senha do certificado" htmlFor="certPass" required>
                <Input
                  id="certPass"
                  type="password"
                  value={certPassword}
                  onChange={(e) => {
                    setCertPassword(e.target.value);
                    setAutoDone(false);
                  }}
                  autoComplete="new-password"
                />
              </Field>
              <Button
                type="button"
                variant="secondary"
                disabled={generating || !certFile || !certPassword}
                onClick={gerarAutomatico}
              >
                {generating ? (
                  <span className="inline-flex items-center gap-2">
                    <Spinner className="size-4 border-2" />
                    Acessando portal da Receita…
                  </span>
                ) : (
                  "Gerar credenciais automaticamente"
                )}
              </Button>
              {autoDone && (
                <Alert tone="success" title="Credenciais obtidas">
                  Revise no passo seguinte. Os campos já foram preenchidos.
                </Alert>
              )}
            </div>
          )}

          <form
            className="mt-5 space-y-4"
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
                readOnly={credMode === "auto" && autoDone}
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
                readOnly={credMode === "auto" && autoDone}
              />
            </Field>
            {error && (
              <Alert tone="error" title="Erro">
                {error}
              </Alert>
            )}
            {!step2Ok && credMode === "manual" && (
              <p className="text-xs text-muted">
                Preencha client_id e client_secret (mínimo 8 caracteres).
              </p>
            )}
            {!step2Ok && credMode === "auto" && !autoDone && (
              <p className="text-xs text-muted">
                Envie o certificado e clique em gerar credenciais automaticamente.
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
            <Stat label="Modo credenciais" value={credMode === "auto" ? "Automático" : "Manual"} />
            <Stat label="client_id" value={`${clientId.slice(0, 12)}…`} mono />
          </dl>

          {credMode === "auto" && certFile && (
            <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm text-muted">
              <input
                type="checkbox"
                className="mt-1"
                checked={storeCertOnServer}
                onChange={(e) => setStoreCertOnServer(e.target.checked)}
              />
              <span>
                Manter certificado e senha cifrados no servidor para renovar credenciais
                automaticamente no futuro (Configurações).
              </span>
            </label>
          )}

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