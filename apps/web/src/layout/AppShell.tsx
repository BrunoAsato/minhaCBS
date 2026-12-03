import { useState, type ComponentType, type SVGProps } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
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
  IconFeedback,
  Spinner,
} from "@minhacbs/ui";
import { useAuth } from "../context/AuthContext";
import { useEmpresa } from "../context/EmpresaContext";
import { DevBanner } from "../components/DevBanner";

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
  { to: "/contato", label: "Contato", icon: IconFeedback },
  { to: "/config", label: "Configurações", icon: IconSettings },
];

const publicPaths = new Set(["/login", "/register", "/onboarding", "/admin"]);

export function AppShell() {
  const { user, logout } = useAuth();
  const { empresas, empresaAtiva, setEmpresaId, loading } = useEmpresa();
  const [mobileNav, setMobileNav] = useState(false);
  const location = useLocation();
  const isPublic = publicPaths.has(location.pathname);

  const skipLoadingBlock = publicPaths.has(location.pathname);

  if (loading && !skipLoadingBlock) {
    return (
      <form
        className="flex h-full flex-col text-muted"
        aria-busy
        aria-live="polite"
        onSubmit={(e) => e.preventDefault()}
      >
        <DevBanner />
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <BrandLockup size="lg" />
          <Spinner />
          <p className="text-sm">Carregando empresas…</p>
        </div>
      </form>
    );
  }

  if (isPublic) {
    return (
      <div className="flex min-h-full flex-col">
        <DevBanner />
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
        <DevBanner />
        <PublicTopBar />
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <DevBanner />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <header className="flex items-center justify-between border-b border-line bg-ink-2/90 px-4 py-3 md:hidden">
        <BrandLockup size="sm" subtitle={empresaAtiva.razaoSocial} />
        <button
          type="button"
          className="rounded-xl border border-line px-3 py-2 text-sm text-fg"
          onClick={() => setMobileNav((v) => !v)}
          aria-expanded={mobileNav}
        >
          Menu
        </button>
      </header>

      <aside
        className={`${
          mobileNav ? "block" : "hidden"
        } md:flex w-full shrink-0 flex-col border-line bg-ink-2/90 p-4 backdrop-blur-xl md:w-64 md:border-r`}
      >
        <div className="mb-6 hidden md:block">
          <BrandLockup subtitle="Apuração assistida" />
          <div className="mt-3">
            <Badge tone="ok">Receita Integra</Badge>
          </div>
        </div>
        <label className="mb-4 text-xs font-medium text-muted">
          Empresa ativa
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
        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Principal">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={() => setMobileNav(false)}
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
        {user?.isPlatformAdmin && (
          <NavLink
            to="/admin"
            className="mt-4 block rounded-xl border border-gold-600/30 bg-gold-900/20 px-3 py-2 text-xs font-semibold text-gold-300 hover:bg-gold-900/35"
          >
            Gestão da plataforma
          </NavLink>
        )}
        <div className="mt-4 border-t border-line pt-4">
          <p
            className="truncate text-xs text-muted hidden md:block"
            title={user?.email}
          >
            {user?.email}
          </p>
          <button
            type="button"
            className="mt-0 text-xs font-semibold text-brand-300 hover:text-brand-200 md:mt-2"
            onClick={() => void logout()}
          >
            Sair
          </button>
        </div>
        <p className="mt-4 hidden text-[10px] uppercase tracking-[0.18em] text-muted/70 md:block">
          minhacbs.com.br
        </p>
      </aside>
      <main className="min-h-0 flex-1 overflow-auto p-4 md:p-8">
        <Outlet />
      </main>
      </div>
    </div>
  );
}

function PublicTopBar() {
  const { empresaAtiva } = useEmpresa();
  const { user, logout } = useAuth();
  return (
    <header className="border-b border-line/80 bg-ink-2/75 px-4 py-3 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <BrandLockup size="sm" />
        <PublicNav
          empresaAtiva={empresaAtiva}
          user={user}
          onLogout={() => void logout()}
        />
      </div>
    </header>
  );
}

function PublicNav({
  empresaAtiva,
  user,
  onLogout,
}: {
  empresaAtiva: ReturnType<typeof useEmpresa>["empresaAtiva"];
  user: ReturnType<typeof useAuth>["user"];
  onLogout: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs">
      {user?.isPlatformAdmin && (
        <NavLink to="/admin" className="font-semibold text-gold-400 hover:text-gold-300">
          Admin
        </NavLink>
      )}
      {user && (
        <span className="hidden text-muted sm:inline">{user.email}</span>
      )}
      {user && (
        <button
          type="button"
          className="font-semibold text-muted hover:text-fg"
          onClick={onLogout}
        >
          Sair
        </button>
      )}
      {!empresaAtiva && user && (
        <NavLink
          to="/onboarding"
          className="font-semibold text-gold-400 hover:text-gold-300"
        >
          Cadastro da empresa
        </NavLink>
      )}
      {!user && (
        <NavLink to="/login" className="font-semibold text-gold-400 hover:text-gold-300">
          Entrar
        </NavLink>
      )}
    </div>
  );
}
