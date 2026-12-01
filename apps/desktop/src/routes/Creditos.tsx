import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";

export function Creditos() {
  const { empresaAtiva } = useEmpresa();
  if (!empresaAtiva) return null;
  return (
    <ConsultaPanel
      empresaId={empresaAtiva.id}
      tipoApi="creditos"
      titulo="Créditos CBS"
      modoTabela="creditos"
    />
  );
}