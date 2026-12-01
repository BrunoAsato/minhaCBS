import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Spinner } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";

/**
 * Rotas do painel exigem empresa cadastrada e identificada (onboarding concluído).
 */
export function IdentificacaoGate() {
  const { empresaAtiva, loading } = useEmpresa();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="flex min-h-[40vh] items-center justify-center gap-2 text-muted"
        aria-busy
      >
        <Spinner />
        <span className="text-sm">Carregando…</span>
      </div>
    );
  }

  if (!empresaAtiva) {
    return (
      <Navigate
        to="/onboarding"
        replace
        state={{ from: location.pathname, reason: "identificacao" }}
      />
    );
  }

  return <Outlet />;
}