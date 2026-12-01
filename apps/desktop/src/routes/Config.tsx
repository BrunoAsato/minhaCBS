import { useEffect, useState } from "react";
import { Button, Card } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { api } from "../lib/tauri";
import { extrairChavesApuracao } from "@minhacbs/cbs-client";

export function Config() {
  const { empresaAtiva } = useEmpresa();
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [certs, setCerts] = useState<Awaited<ReturnType<typeof api.listCertificates>>>([]);
  const [diffMsg, setDiffMsg] = useState<string | null>(null);

  useEffect(() => {
    api.listCertificates().then(setCerts).catch(console.error);
    if (empresaAtiva) {
      api.getCredencial(empresaAtiva.id).then((c) => setClientId(c.clientId));
    }
  }, [empresaAtiva?.id]);

  if (!empresaAtiva) return null;

  const salvarCredencial = async () => {
    await api.updateCredencial(empresaAtiva.id, clientId, clientSecret);
    setClientSecret("");
    alert("Credencial atualizada no cofre local.");
  };

  const compararSnapshots = async () => {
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
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Configurações</h1>

      <Card title="Credenciais API" subtitle="Sem upload de certificado .pfx">
        <p className="mb-3 text-xs text-amber-200">
          Não é permitido enviar arquivo de certificado para o aplicativo. Use apenas o
          certificado instalado no sistema.
        </p>
        <label className="block text-sm">
          client_id
          <input
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
          />
        </label>
        <label className="mt-3 block text-sm">
          Novo client_secret
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs"
            value={clientSecret}
            onChange={(e) => setClientSecret(e.target.value)}
          />
        </label>
        <Button className="mt-3" onClick={salvarCredencial} disabled={!clientSecret}>
          Atualizar secret no cofre
        </Button>
      </Card>

      <Card title="Certificados nesta máquina">
        <ul className="max-h-48 space-y-1 overflow-auto text-sm text-slate-300">
          {certs.map((c) => (
            <li key={c.id}>{c.subject}</li>
          ))}
        </ul>
        <Button
          variant="secondary"
          className="mt-3"
          onClick={() => api.openPortalRf()}
        >
          Portal Receita Federal
        </Button>
      </Card>

      <Card title="Comparar snapshots (créditos)">
        <Button variant="secondary" onClick={compararSnapshots}>
          Executar diff
        </Button>
        {diffMsg && <p className="mt-2 text-sm text-slate-400">{diffMsg}</p>}
      </Card>
    </div>
  );
}