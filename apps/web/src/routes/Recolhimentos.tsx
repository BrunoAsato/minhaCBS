import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";
import { RequireEmpresa } from "../components/RequireEmpresa";

export function Recolhimentos() {
  const { empresaAtiva } = useEmpresa();
  return (
    <RequireEmpresa>
      {empresaAtiva && (
        <ConsultaPanel
          empresaId={empresaAtiva.id}
          tipoApi="recolhimentos"
          titulo="Recolhimentos CBS"
          modoTabela="debitos"
        />
      )}
    </RequireEmpresa>
  );
}