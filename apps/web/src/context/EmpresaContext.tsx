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

interface EmpresaContextValue {
  empresas: Empresa[];
  empresaAtiva: Empresa | null;
  setEmpresaId: (id: string) => void;
  refresh: () => Promise<void>;
  loading: boolean;
}

const EmpresaContext = createContext<EmpresaContextValue | null>(null);

export function EmpresaProvider({ children }: { children: ReactNode }) {
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaId, setEmpresaId] = useState<string | null>(
    localStorage.getItem("minhacbs.empresaId")
  );
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const list = await api.listEmpresas();
    setEmpresas(list);
    if (list.length === 0) {
      setEmpresaId(null);
      localStorage.removeItem("minhacbs.empresaId");
      return;
    }
    const valid = empresaId && list.some((e) => e.id === empresaId);
    if (!valid) {
      setEmpresaId(list[0]!.id);
    }
  };

  useEffect(() => {
    refresh()
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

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