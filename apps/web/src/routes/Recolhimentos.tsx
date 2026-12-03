import { Alert } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";
import { ConsultaPanel } from "../components/ConsultaPanel";

export function Recolhimentos() {
  const { empresaAtiva } = useEmpresa();
  if (!empresaAtiva) return null;
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <Alert tone="warn">
          Recolhimentos (RAD) segue a mesma regra de credencial que Pagamentos: a API precisa
          estar habilitada na credencial do Receita Integra.
        </Alert>
      </div>
      <ConsultaPanel
      empresaId={empresaAtiva.id}
      tipoApi="recolhimentos"
      titulo="Recolhimentos CBS"
      modoTabela="debitos"
    />
    </>
  );
}