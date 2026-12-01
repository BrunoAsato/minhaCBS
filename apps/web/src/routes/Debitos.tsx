import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";
import { RequireEmpresa } from "../components/RequireEmpresa";

export function Debitos() {
  const { empresaAtiva } = useEmpresa();
  return (
    <RequireEmpresa>
      {empresaAtiva && (
        <ConsultaPanel
          empresaId={empresaAtiva.id}
          tipoApi="debitos"
          titulo="Débitos CBS"
          modoTabela="debitos"
        />
      )}
    </RequireEmpresa>
  );
}