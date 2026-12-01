/** Comparação simples de snapshots (chaves de crédito/débito por chave NF). */
export function extrairChavesApuracao(data) {
    if (!data || typeof data !== "object")
        return [];
    const root = data;
    const out = [];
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
export function diffSnapshots(anterior, atual) {
    const mapAnt = new Map(anterior.map((r) => [r.chave, r]));
    const mapAtu = new Map(atual.map((r) => [r.chave, r]));
    const novos = [];
    const alterados = [];
    const removidos = [];
    for (const [chave, reg] of mapAtu) {
        const ant = mapAnt.get(chave);
        if (!ant)
            novos.push(reg);
        else if (ant.atualizacao !== reg.atualizacao || ant.valor !== reg.valor) {
            alterados.push(reg);
        }
    }
    for (const [chave, reg] of mapAnt) {
        if (!mapAtu.has(chave))
            removidos.push(reg);
    }
    return { novos, alterados, removidos };
}
