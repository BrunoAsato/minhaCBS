import { NavLink, Outlet } from "react-router-dom";
import { useEmpresa } from "../context/EmpresaContext";
import { Badge } from "@minhacbs/ui";

const nav = [
  { to: "/", label: "Início" },
  { to: "/creditos", label: "Créditos" },
  { to: "/debitos", label: "Débitos" },
  { to: "/pagamentos", label: "Pagamentos" },
  { to: "/recolhimentos", label: "Recolhimentos" },
  { to: "/solicitacoes", label: "Solicitações" },
  { to: "/darf", label: "DARF" },
  { to: "/config", label: "Configurações" },
];

export function AppShell() {
  const { empresas, empresaAtiva, setEmpresaId, loading } = useEmpresa();

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-slate-400">
        Carregando…
      </div>
    );
  }

  if (!empresaAtiva) {
    return <Outlet />;
  }

  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-800 bg-slate-950 p-4">
        <div className="mb-6">
          <p className="text-xs uppercase tracking-wider text-slate-500">minhaCBS</p>
          <h1 className="text-xl font-bold text-white">Apuração CBS</h1>
          <Badge tone="ok">Certificado local</Badge>
        </div>
        <label className="mb-4 text-xs text-slate-400">
          Empresa
          <select
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm"
            value={empresaAtiva.id}
            onChange={(e) => setEmpresaId(e.target.value)}
          >
            {empresas.map((e) => (
              <option key={e.id} value={e.id}>
                {e.razaoSocial}
              </option>
            ))}
          </select>
        </label>
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm transition ${
                  isActive
                    ? "bg-brand-600/20 text-brand-50"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-h-0 flex-1 overflow-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}