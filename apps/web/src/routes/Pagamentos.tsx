import { Alert } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";

export function Pagamentos() {
  const { empresaAtiva } = useEmpresa();
  if (!empresaAtiva) return null;
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <Alert tone="warn">
          Pagamentos exige a mesma credencial OAuth, com a API <strong>Pagamentos CBS</strong>{" "}
          habilitada no portal Receita Integra. Se Créditos/Débitos funcionam e Pagamentos
          retorna erro 404, regenere o <code>client_id</code> / <code>client_secret</code> em
          Configurações.
        </Alert>
      </div>
      <ConsultaPanel
        empresaId={empresaAtiva.id}
        tipoApi="pagamentos"
        titulo="Pagamentos CBS"
        modoTabela="debitos"
      />
    </>
  );
}