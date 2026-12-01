import type { ComponentType, SVGProps } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Badge,
  BrandLockup,
  IconCollections,
  IconCredits,
  IconDarf,
  IconDebits,
  IconHome,
  IconPayments,
  IconRequests,
  IconSettings,
  Spinner,
} from "@minhacbs/ui";
import { useEmpresa } from "../context/EmpresaContext";

const nav: Array<{
  to: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}> = [
  { to: "/", label: "Início", icon: IconHome },
  { to: "/creditos", label: "Créditos", icon: IconCredits },
  { to: "/debitos", label: "Débitos", icon: IconDebits },
  { to: "/pagamentos", label: "Pagamentos", icon: IconPayments },
  { to: "/recolhimentos", label: "Recolhimentos", icon: IconCollections },
  { to: "/solicitacoes", label: "Solicitações", icon: IconRequests },
  { to: "/darf", label: "DARF", icon: IconDarf },
  { to: "/config", label: "Configurações", icon: IconSettings },
];

export function AppShell() {
  const { empresas, empresaAtiva, setEmpresaId, loading } = useEmpresa();

  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-muted">
        <BrandLockup size="lg" />
        <Spinner />
        <p className="text-sm">Carregando…</p>
      </div>
    );
  }

  if (!empresaAtiva) {
    return <Outlet />;
  }

  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-ink-2/90 p-4 backdrop-blur-xl">
        <div className="mb-6">
          <BrandLockup subtitle="Apuração assistida" />
          <div className="mt-3">
            <Badge tone="ok">Certificado local</Badge>
          </div>
        </div>
        <label className="mb-4 text-xs font-medium text-muted">
          Empresa
          <select
            className="control mt-1.5"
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
        <nav className="flex flex-1 flex-col gap-0.5">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-brand-500/15 text-brand-100 shadow-[inset_3px_0_0_0_var(--color-gold-500)]"
                    : "text-muted hover:bg-panel hover:text-fg"
                }`
              }
            >
              <item.icon />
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
