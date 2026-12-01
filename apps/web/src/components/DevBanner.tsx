export function DevBanner() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-gold-500/35 bg-gold-600/12 px-4 py-2 text-center text-xs text-gold-200"
    >
      <strong className="font-semibold text-gold-100">Em desenvolvimento</strong>
      <span className="hidden sm:inline"> — </span>
      <span className="block sm:inline">
        O minhaCBS ainda está em construção. Funcionalidades podem falhar ou mudar; valide dados
        críticos com a documentação oficial da Receita Federal e sua contabilidade.
      </span>
    </div>
  );
}