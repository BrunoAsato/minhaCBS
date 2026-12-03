import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Spinner } from "@minhacbs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./context/AuthContext";
import { EmpresaProvider, useEmpresa } from "./context/EmpresaContext";
import { AppShell } from "./layout/AppShell";
import { AuthGate } from "./components/AuthGate";
import { IdentificacaoGate } from "./components/IdentificacaoGate";
import { PlatformAdminGate } from "./components/PlatformAdminGate";
import { Login } from "./routes/Login";
import { Register } from "./routes/Register";
import { Onboarding } from "./routes/Onboarding";
import { AdminPlataforma } from "./routes/AdminPlataforma";
import { Home } from "./routes/Home";
import { Creditos } from "./routes/Creditos";
import { Debitos } from "./routes/Debitos";
import { Pagamentos } from "./routes/Pagamentos";
import { Recolhimentos } from "./routes/Recolhimentos";
import { Solicitacoes } from "./routes/Solicitacoes";
import { Darf } from "./routes/Darf";
import { Config } from "./routes/Config";
import { Contato } from "./routes/Contato";

const queryClient = new QueryClient();

function RootRedirect() {
  const { empresaAtiva, loading } = useEmpresa();
  if (loading) {
    return (
      <form
        className="flex min-h-[40vh] items-center justify-center gap-2 text-muted"
        aria-busy
        onSubmit={(e) => e.preventDefault()}
      >
        <Spinner />
        <span className="text-sm">Carregando…</span>
      </form>
    );
  }
  if (!empresaAtiva) {
    return <Navigate to="/onboarding" replace />;
  }
  return <Home />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <EmpresaProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route element={<AuthGate />}>
                  <Route path="/onboarding" element={<Onboarding />} />
                  <Route element={<PlatformAdminGate />}>
                    <Route path="/admin" element={<AdminPlataforma />} />
                  </Route>
                  <Route element={<IdentificacaoGate />}>
                    <Route path="/" element={<RootRedirect />} />
                    <Route path="/creditos" element={<Creditos />} />
                    <Route path="/debitos" element={<Debitos />} />
                    <Route path="/pagamentos" element={<Pagamentos />} />
                    <Route path="/recolhimentos" element={<Recolhimentos />} />
                    <Route path="/solicitacoes" element={<Solicitacoes />} />
                    <Route path="/darf" element={<Darf />} />
                    <Route path="/config" element={<Config />} />
                    <Route path="/contato" element={<Contato />} />
                  </Route>
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </EmpresaProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}