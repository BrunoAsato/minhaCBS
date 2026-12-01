import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";

export function Debitos() {
  const { empresaAtiva } = useEmpresa();
  if (!empresaAtiva) return null;
  return (
    <ConsultaPanel
      empresaId={empresaAtiva.id}
      tipoApi="debitos"
      titulo="Débitos CBS"
      modoTabela="debitos"
    />
  );
}