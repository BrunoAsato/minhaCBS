import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Empresa } from "@minhacbs/bridge-api";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";

interface EmpresaContextValue {
  empresas: Empresa[];
  empresaAtiva: Empresa | null;
  setEmpresaId: (id: string) => void;
  refresh: (activeId?: string) => Promise<void>;
  loading: boolean;
}

const EmpresaContext = createContext<EmpresaContextValue | null>(null);

export function EmpresaProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaId, setEmpresaId] = useState<string | null>(
    localStorage.getItem("minhacbs.empresaId")
  );
  const [loading, setLoading] = useState(true);

  const refresh = async (activeId?: string) => {
    const list = await api.listEmpresas();
    setEmpresas(list);
    if (list.length === 0) {
      setEmpresaId(null);
      localStorage.removeItem("minhacbs.empresaId");
      return;
    }
    const currentId =
      activeId ?? empresaId ?? localStorage.getItem("minhacbs.empresaId");
    const valid = currentId && list.some((e) => e.id === currentId);
    if (valid) {
      if (currentId !== empresaId) setEmpresaId(currentId);
      return;
    }
    if (list.length === 1) {
      const onlyId = list[0].id;
      setEmpresaId(onlyId);
      localStorage.setItem("minhacbs.empresaId", onlyId);
      return;
    }
    // Várias empresas: exige escolha explícita (ex. onboarding / seletor lateral).
    setEmpresaId(null);
    localStorage.removeItem("minhacbs.empresaId");
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setEmpresas([]);
      setEmpresaId(null);
      localStorage.removeItem("minhacbs.empresaId");
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh()
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user?.id, authLoading]);

  useEffect(() => {
    if (empresaId) localStorage.setItem("minhacbs.empresaId", empresaId);
  }, [empresaId]);

  const empresaAtiva = useMemo(
    () => empresas.find((e) => e.id === empresaId) ?? null,
    [empresas, empresaId]
  );

  return (
    <EmpresaContext.Provider
      value={{
        empresas,
        empresaAtiva,
        setEmpresaId: setEmpresaId,
        refresh,
        loading,
      }}
    >
      {children}
    </EmpresaContext.Provider>
  );
}

export function useEmpresa() {
  const ctx = useContext(EmpresaContext);
  if (!ctx) throw new Error("useEmpresa fora do provider");
  return ctx;
}