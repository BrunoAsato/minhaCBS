/** Rótulos legíveis para o log de auditoria (admin). */
const ACAO_LABELS: Record<string, string> = {
  login_ok: "Login realizado",
  login_fail: "Tentativa de login falhou",
  register_ok: "Cadastro de conta",
  register_fail: "Cadastro recusado",
  logout: "Logout",
  admin_user_created: "Admin criou cliente",
  admin_password_reset: "Admin redefiniu senha",
  admin_empresa_vinculada: "Admin vinculou empresa órfã",
  empresa_criada: "Nova empresa cadastrada",
  credencial_atualizada: "Credenciais RF atualizadas",
  certificado_armazenado: "Certificado guardado no servidor",
  certificado_removido: "Certificado removido do servidor",
  consulta_iniciada: "Consulta à Receita iniciada",
  consulta_concluida: "Consulta à Receita concluída",
  consulta_erro: "Consulta à Receita com erro",
  consulta_recusada_cota: "Consulta bloqueada (cota diária)",
  darf_ok: "DARF gerado",
  darf_erro: "DARF com erro",
  oauth_validacao_ok: "Token OAuth obtido (teste)",
  oauth_validacao_falha: "Falha ao testar token OAuth",
  cliente_feedback: "Mensagem do cliente (ouvidoria)",
};

export function labelAuditoriaAcao(acao: string): string {
  return ACAO_LABELS[acao] ?? acao.replaceAll("_", " ");
}

export function describeAuditoriaMetadata(
  acao: string,
  meta: Record<string, unknown> | null
): string {
  if (!meta) return "—";
  const parts: string[] = [];

  const tipo = (meta.tipoApi ?? meta.tipo) as string | undefined;
  if (tipo) {
    parts.push(
      tipo === "sugestao" || tipo === "elogio" || tipo === "reclamacao"
        ? tipo
        : `API ${tipo}`
    );
  }

  if (typeof meta.mensagemPreview === "string") parts.push(meta.mensagemPreview);

  if (typeof meta.email === "string") parts.push(meta.email);

  if (typeof meta.razaoSocial === "string") parts.push(meta.razaoSocial);
  if (typeof meta.cnpjBase === "string") parts.push(`CNPJ ${meta.cnpjBase}`);

  if (typeof meta.solicitacaoId === "string") {
    parts.push(`solicitação ${meta.solicitacaoId.slice(0, 8)}…`);
  }
  if (typeof meta.tiquete === "string") parts.push(`tíquete ${meta.tiquete}`);

  if (typeof meta.durationMs === "number") {
    parts.push(`${(meta.durationMs / 1000).toFixed(1)}s`);
  }

  if (typeof meta.quotaAntes === "number") {
    parts.push(`cota antes: ${meta.quotaAntes}/4`);
  }

  if (typeof meta.message === "string") parts.push(meta.message);
  else if (typeof meta.erro === "string") parts.push(meta.erro);

  if (typeof meta.ip === "string" && !parts.some((p) => p.includes(meta.ip as string))) {
    parts.push(`IP ${meta.ip}`);
  }

  if (acao === "login_fail" && typeof meta.email === "string") {
    parts.push("credenciais inválidas");
  }

  if (parts.length > 0) return parts.join(" · ");

  try {
    const short = JSON.stringify(meta);
    return short.length > 220 ? `${short.slice(0, 220)}…` : short;
  } catch {
    return "—";
  }
}