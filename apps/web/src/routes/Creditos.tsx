import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";
import { RequireEmpresa } from "../components/RequireEmpresa";

export function Creditos() {
  const { empresaAtiva } = useEmpresa();
  return (
    <RequireEmpresa>
      {empresaAtiva && (
    <ConsultaPanel
      empresaId={empresaAtiva.id}
      tipoApi="creditos"
      titulo="Créditos CBS"
      modoTabela="creditos"
    />
      )}
    </RequireEmpresa>
  );
}