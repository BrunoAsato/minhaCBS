import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";
import { RequireEmpresa } from "../components/RequireEmpresa";

export function Pagamentos() {
  const { empresaAtiva } = useEmpresa();
  return (
    <RequireEmpresa>
      {empresaAtiva && (
        <ConsultaPanel
          empresaId={empresaAtiva.id}
          tipoApi="pagamentos"
          titulo="Pagamentos CBS"
          modoTabela="debitos"
        />
      )}
    </RequireEmpresa>
  );
}