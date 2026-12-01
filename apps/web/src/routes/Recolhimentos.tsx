import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";

export function Recolhimentos() {
  const { empresaAtiva } = useEmpresa();
  if (!empresaAtiva) return null;
  return (
    <ConsultaPanel
      empresaId={empresaAtiva.id}
      tipoApi="recolhimentos"
      titulo="Recolhimentos como adquirente (RAD)"
      modoTabela="creditos"
    />
  );
}