import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Spinner } from "@minhacbs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EmpresaProvider, useEmpresa } from "./context/EmpresaContext";
import { AppShell } from "./layout/AppShell";
import { Welcome } from "./routes/Welcome";
import { Onboarding } from "./routes/Onboarding";
import { Home } from "./routes/Home";
import { Creditos } from "./routes/Creditos";
import { Debitos } from "./routes/Debitos";
import { Pagamentos } from "./routes/Pagamentos";
import { Recolhimentos } from "./routes/Recolhimentos";
import { Solicitacoes } from "./routes/Solicitacoes";
import { Darf } from "./routes/Darf";
import { Config } from "./routes/Config";

const queryClient = new QueryClient();

function RootRedirect() {
  const { empresaAtiva, loading, empresas } = useEmpresa();
  if (loading) {
    return (
      <form
        className="flex min-h-[40vh] items-center justify-center gap-2 text-slate-400"
        aria-busy
        onSubmit={(e) => e.preventDefault()}
      >
        <Spinner />
        <span className="text-sm">Carregando…</span>
      </form>
    );
  }
  if (empresas.length === 0) return <Welcome />;
  if (!empresaAtiva) return <Navigate to="/onboarding" replace />;
  return <Home />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <EmpresaProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/onboarding" element={<Onboarding />} />
              <Route path="/creditos" element={<Creditos />} />
              <Route path="/debitos" element={<Debitos />} />
              <Route path="/pagamentos" element={<Pagamentos />} />
              <Route path="/recolhimentos" element={<Recolhimentos />} />
              <Route path="/solicitacoes" element={<Solicitacoes />} />
              <Route path="/darf" element={<Darf />} />
              <Route path="/config" element={<Config />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </EmpresaProvider>
    </QueryClientProvider>
  );
}