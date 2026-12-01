import { Outlet } from "react-router-dom";
import { Alert, Spinner } from "@minhacbs/ui";
import { useAuth } from "../context/AuthContext";

export function PlatformAdminGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <span className="flex min-h-[40vh] items-center justify-center gap-2 text-muted">
        <Spinner />
      </span>
    );
  }

  if (!user?.isPlatformAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <Alert tone="error" title="Acesso negado">
          Esta área é só para o administrador da plataforma minhaCBS.
        </Alert>
      </div>
    );
  }

  return <Outlet />;
}