import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { CertificateInfo } from "@minhacbs/bridge-api";
import { Button, Card } from "@minhacbs/ui";
import { api } from "../lib/api";
import { useEmpresa } from "../context/EmpresaContext";

export function Onboarding() {
  const navigate = useNavigate();
  const { refresh } = useEmpresa();
  const [step, setStep] = useState(1);
  const [certs, setCerts] = useState<CertificateInfo[]>([]);
  const [selectedCert, setSelectedCert] = useState<CertificateInfo | null>(null);
  const [cnpjBase, setCnpjBase] = useState("");
  const [razao, setRazao] = useState("");
  const [cnpj14, setCnpj14] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.listCertificates().then(setCerts).catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (selectedCert?.cnpj) {
      const digits = selectedCert.cnpj.replace(/\D/g, "");
      if (digits.length >= 8) setCnpjBase(digits.slice(0, 8));
      if (digits.length === 14) setCnpj14(digits);
    }
  }, [selectedCert]);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await api.createEmpresa({
        cnpjBase: cnpjBase.replace(/\D/g, "").slice(0, 8),
        razaoSocial: razao,
        cnpjCompleto: cnpj14.replace(/\D/g, "") || undefined,
        certThumbprint: selectedCert?.id,
        clientId,
        clientSecret,
      });
      await refresh();
      navigate("/");
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <h1 className="text-2xl font-bold">Configuração inicial</h1>
      <div className="flex gap-2 text-sm text-slate-400">
        {[1, 2, 3].map((s) => (
          <span
            key={s}
            className={step >= s ? "text-brand-500" : ""}
          >{`Etapa ${s}`}</span>
        ))}
      </div>

      {step === 1 && (
        <Card title="Selecione o certificado digital" subtitle="Instalado neste computador — sem upload">
          {certs.length === 0 && (
            <p className="text-sm text-amber-300">
              No navegador, a listagem automática de certificado não está disponível. Use o
              certificado instalado ao abrir o portal da Receita Federal no passo seguinte —
              sem upload de arquivo .pfx.
            </p>
          )}
          <ul className="mt-3 max-h-80 space-y-2 overflow-auto">
            {certs.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelectedCert(c)}
                  className={`w-full rounded-lg border p-3 text-left text-sm ${
                    selectedCert?.id === c.id
                      ? "border-brand-500 bg-brand-600/10"
                      : "border-slate-700 hover:border-slate-500"
                  }`}
                >
                  <p className="font-medium">{c.subject}</p>
                  <p className="text-xs text-slate-400">
                    {c.tipo} · {c.cnpj ?? "CNPJ não identificado"}
                  </p>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => navigate("/")}>
              Voltar
            </Button>
            <Button disabled={!selectedCert} onClick={() => setStep(2)}>
              Continuar
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title="Credenciais Receita Integra" subtitle="Geradas no portal da Receita Federal">
          <p className="mb-3 text-sm text-slate-400">
            Abra o portal, autentique com o certificado selecionado e use o serviço{" "}
            <em>Gerar Credencial de Acesso para API</em>.
          </p>
          <Button
            variant="secondary"
            className="mb-4"
            onClick={() =>
              api.openPortalRf("https://servicos.receitafederal.gov.br")
            }
          >
            Abrir portal RF
          </Button>
          <div className="space-y-3">
            <label className="block text-sm">
              Razão social
              <input
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
                value={razao}
                onChange={(e) => setRazao(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              CNPJ base (8 dígitos)
              <input
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 tabular-nums"
                value={cnpjBase}
                onChange={(e) => setCnpjBase(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              CNPJ completo (opcional, 14 dígitos)
              <input
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 tabular-nums"
                value={cnpj14}
                onChange={(e) => setCnpj14(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              client_id
              <input
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              client_secret
              <input
                type="password"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                autoComplete="off"
              />
            </label>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            O secret não é armazenado em texto claro no banco — apenas no cofre do SO.
          </p>
          <div className="mt-4 flex justify-between">
            <Button variant="ghost" onClick={() => setStep(1)}>
              Voltar
            </Button>
            <Button
              onClick={() => setStep(3)}
              disabled={!clientId || clientSecret.length < 8 || cnpjBase.length < 8 || !razao}
            >
              Revisar
            </Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card title="Confirmar">
          <ul className="space-y-2 text-sm text-slate-300">
            <li>Empresa: {razao}</li>
            <li>CNPJ base: {cnpjBase}</li>
            <li>Certificado: {selectedCert?.subject}</li>
            <li>client_id: {clientId.slice(0, 8)}…</li>
          </ul>
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
          <div className="mt-4 flex justify-between">
            <Button variant="ghost" onClick={() => setStep(2)}>
              Voltar
            </Button>
            <Button onClick={submit} disabled={loading}>
              {loading ? "Salvando…" : "Concluir"}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}