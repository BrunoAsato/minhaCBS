/** Comparação simples de snapshots (chaves de crédito/débito por chave NF). */

export interface ChaveRegistro {
  chave: string;
  atualizacao?: string;
  valor?: number;
}

export function extrairChavesApuracao(data: unknown): ChaveRegistro[] {
  if (!data || typeof data !== "object") return [];
  const root = data as {
    apuracao?: Array<{
      creditos?: Array<{ chave?: string; atualizacao?: string; cbs?: { apurado?: number } }>;
      debitos?: Array<{ chave?: string; atualizacao?: string; cbs?: { apurado?: number } }>;
    }>;
  };
  const out: ChaveRegistro[] = [];
  for (const pa of root.apuracao ?? []) {
    for (const list of [pa.creditos, pa.debitos]) {
      for (const item of list ?? []) {
        if (item.chave) {
          out.push({
            chave: item.chave,
            atualizacao: item.atualizacao,
            valor: item.cbs?.apurado,
          });
        }
      }
    }
  }
  return out;
}

export function diffSnapshots(
  anterior: ChaveRegistro[],
  atual: ChaveRegistro[]
): { novos: ChaveRegistro[]; alterados: ChaveRegistro[]; removidos: ChaveRegistro[] } {
  const mapAnt = new Map(anterior.map((r) => [r.chave, r]));
  const mapAtu = new Map(atual.map((r) => [r.chave, r]));

  const novos: ChaveRegistro[] = [];
  const alterados: ChaveRegistro[] = [];
  const removidos: ChaveRegistro[] = [];

  for (const [chave, reg] of mapAtu) {
    const ant = mapAnt.get(chave);
    if (!ant) novos.push(reg);
    else if (ant.atualizacao !== reg.atualizacao || ant.valor !== reg.valor) {
      alterados.push(reg);
    }
  }
  for (const [chave, reg] of mapAnt) {
    if (!mapAtu.has(chave)) removidos.push(reg);
  }
  return { novos, alterados, removidos };
}