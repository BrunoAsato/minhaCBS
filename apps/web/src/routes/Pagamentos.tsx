import { Link } from "react-router-dom";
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
          retorna erro 404, use{" "}
          <Link to="/config" className="font-semibold text-brand-400 hover:text-gold-400">
            Configurações
          </Link>{" "}
          → <strong>Verificar APIs CBS</strong> e regenere a credencial no portal.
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