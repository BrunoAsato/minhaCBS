import { Link } from "react-router-dom";
import { Button, Card } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";

export function RequireEmpresa({ children }: { children: React.ReactNode }) {
  const { empresaAtiva, empresas, loading } = useEmpresa();

  if (loading) return null;
  if (empresaAtiva) return <>{children}</>;

  const title =
    empresas.length > 0
      ? "Selecione uma empresa"
      : "Configure sua primeira empresa";
  const text =
    empresas.length > 0
      ? "Escolha uma empresa no menu lateral ou revise o cadastro."
      : "Conecte as credenciais da Receita Integra para consultar créditos e débitos CBS.";

  return (
    <div className="mx-auto flex max-w-md justify-center py-16">
      <Card title={title}>
        <p className="mb-4 text-sm text-slate-400">{text}</p>
        <Link to="/onboarding">
          <Button>Ir para configuração</Button>
        </Link>
      </Card>
    </div>
  );
}