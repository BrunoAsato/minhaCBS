import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Spinner } from "@minhacbs/ui";
import { useAuth } from "../context/AuthContext";

/** Exige conta na plataforma (login/cadastro). */
export function AuthGate() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <span
        className="flex min-h-[40vh] items-center justify-center gap-2 text-muted"
        aria-busy
      >
        <Spinner />
        <span className="text-sm">Verificando sessão…</span>
      </span>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}