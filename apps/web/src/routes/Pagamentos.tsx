import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";

export function Pagamentos() {
  const { empresaAtiva } = useEmpresa();
  if (!empresaAtiva) return null;
  return (
    <ConsultaPanel
      empresaId={empresaAtiva.id}
      tipoApi="pagamentos"
      titulo="Pagamentos CBS (PCONT / RAD)"
      modoTabela="debitos"
    />
  );
}