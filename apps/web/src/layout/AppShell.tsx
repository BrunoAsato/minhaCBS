import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Badge, Spinner } from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";

const nav = [
  { to: "/", label: "Início", icon: "⌂" },
  { to: "/creditos", label: "Créditos", icon: "◎" },
  { to: "/debitos", label: "Débitos", icon: "◐" },
  { to: "/pagamentos", label: "Pagamentos", icon: "₿" },
  { to: "/recolhimentos", label: "Recolhimentos", icon: "↺" },
  { to: "/solicitacoes", label: "Solicitações", icon: "≡" },
  { to: "/darf", label: "DARF", icon: "▤" },
  { to: "/config", label: "Configurações", icon: "⚙" },
];

const publicPaths = new Set(["/", "/onboarding"]);

export function AppShell() {
  const { empresas, empresaAtiva, setEmpresaId, loading } = useEmpresa();
  const [mobileNav, setMobileNav] = useState(false);
  const location = useLocation();
  const isPublic =
    empresas.length === 0 && publicPaths.has(location.pathname);

  if (loading) {
    return (
      <form
        className="flex h-full flex-col items-center justify-center gap-3 text-slate-400"
        aria-busy
        aria-live="polite"
        onSubmit={(e) => e.preventDefault()}
      >
        <Spinner />
        <p className="text-sm">Carregando empresas…</p>
      </form>
    );
  }

  if (isPublic) {
    return (
      <div className="flex min-h-full flex-col">
        <PublicTopBar />
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    );
  }

  if (!empresaAtiva) {
    return (
      <div className="flex min-h-full flex-col">
        <PublicTopBar />
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <header className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-4 py-3 md:hidden">
        <div>
          <p className="text-xs font-semibold text-brand-400">minhaCBS</p>
          <p className="truncate text-sm font-medium">{empresaAtiva.razaoSocial}</p>
        </div>
        <button
          type="button"
          className="rounded-lg border border-slate-700 px-3 py-2 text-sm"
          onClick={() => setMobileNav((v) => !v)}
          aria-expanded={mobileNav}
        >
          Menu
        </button>
      </header>

      <aside
        className={`${
          mobileNav ? "block" : "hidden"
        } md:flex w-full shrink-0 flex-col border-slate-800 bg-slate-950/95 p-4 backdrop-blur md:w-64 md:border-r`}
      >
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            minhaCBS
          </p>
          <h1 className="text-xl font-bold text-white">Apuração CBS</h1>
          <div className="mt-2">
            <Badge tone="ok">API Receita Integra</Badge>
          </div>
        </div>
        <label className="mb-4 text-xs text-slate-400">
          Empresa ativa
          <select
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2.5 text-sm focus:ring-2 focus:ring-brand-500/30"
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
        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Principal">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={() => setMobileNav(false)}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-brand-600/20 text-brand-50"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
                }`
              }
            >
              <span className="text-slate-500" aria-hidden>
                {item.icon}
              </span>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-h-0 flex-1 overflow-auto p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}

function PublicTopBar() {
  return (
    <header className="border-b border-slate-800/80 bg-slate-950/80 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <p className="text-sm font-bold tracking-tight text-white">
          minha<span className="text-brand-400">CBS</span>
        </p>
        <a
          href="https://docs.receitafederal.gov.br/apuracao-cbs/"
          className="text-xs text-slate-400 hover:text-brand-400"
          target="_blank"
          rel="noopener noreferrer"
        >
          Docs RF ↗
        </a>
      </div>
    </header>
  );
}