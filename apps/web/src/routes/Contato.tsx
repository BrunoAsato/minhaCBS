import { useState } from "react";
import { Alert, Button, Card, Field, Input, PageHeader } from "@minhacbs/ui";
import { useAuth } from "../context/AuthContext";
import { useEmpresa } from "../context/EmpresaContext";
import { api, type ClienteFeedbackTipo } from "../lib/api";

const TIPO_OPTIONS: Array<{ value: ClienteFeedbackTipo; label: string; hint: string }> = [
  { value: "elogio", label: "Elogio", hint: "O que está funcionando bem?" },
  { value: "sugestao", label: "Sugestão", hint: "Ideias para melhorar o minhaCBS." },
  { value: "reclamacao", label: "Reclamação", hint: "Algo que não atendeu às expectativas." },
];

export function Contato() {
  const { user } = useAuth();
  const { empresaAtiva } = useEmpresa();
  const [tipo, setTipo] = useState<ClienteFeedbackTipo>("sugestao");
  const [mensagem, setMensagem] = useState("");
  const [contatoResposta, setContatoResposta] = useState("");
  const [incluirEmpresa, setIncluirEmpresa] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);

  if (!empresaAtiva) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setEnviado(false);
    try {
      await api.enviarFeedback({
        tipo,
        mensagem,
        contatoResposta: contatoResposta.trim() || undefined,
        empresaId: incluirEmpresa ? empresaAtiva.id : undefined,
      });
      setMensagem("");
      setContatoResposta("");
      setEnviado(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const hint = TIPO_OPTIONS.find((o) => o.value === tipo)?.hint;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        eyebrow="Comunicação"
        title="Sugestões, elogios e reclamações"
        description="Sua opinião ajuda a melhorar o minhaCBS. A equipa da plataforma recebe cada mensagem."
      />

      {enviado && (
        <Alert tone="success" title="Mensagem enviada">
          Obrigado pelo retorno. Guardámos o seu texto com segurança e analisamos periodicamente.
        </Alert>
      )}

      <Card title="Enviar mensagem" subtitle={hint}>
        <form className="space-y-5" onSubmit={submit}>
          <fieldset>
            <legend className="text-sm font-medium text-fg">Tipo</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {TIPO_OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-sm transition ${
                    tipo === o.value
                      ? "border-brand-400/60 bg-brand-500/15 text-brand-100"
                      : "border-line text-muted hover:border-line/80 hover:text-fg"
                  }`}
                >
                  <input
                    type="radio"
                    name="feedbackTipo"
                    className="sr-only"
                    value={o.value}
                    checked={tipo === o.value}
                    onChange={() => setTipo(o.value)}
                  />
                  {o.label}
                </label>
              ))}
            </div>
          </fieldset>

          <Field
            label="Mensagem"
            htmlFor="feedbackMsg"
            required
            hint="Mínimo 10 caracteres. Não inclua senhas nem credenciais da Receita."
          >
            <textarea
              id="feedbackMsg"
              className="control min-h-[140px] resize-y"
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              required
              minLength={10}
              maxLength={4000}
              placeholder="Escreva com o detalhe que achar necessário…"
            />
          </Field>

          <Field
            label="Contacto para resposta (opcional)"
            htmlFor="feedbackContato"
            hint="E-mail ou telefone, se quiser que entremos em contacto."
          >
            <Input
              id="feedbackContato"
              type="text"
              autoComplete="email tel"
              value={contatoResposta}
              onChange={(e) => setContatoResposta(e.target.value)}
              maxLength={200}
              placeholder={user?.email ?? "seu@email.com"}
            />
          </Field>

          <label className="flex items-start gap-2 text-sm text-muted">
            <input
              type="checkbox"
              className="mt-1"
              checked={incluirEmpresa}
              onChange={(e) => setIncluirEmpresa(e.target.checked)}
            />
            <span>
              Associar à empresa ativa{" "}
              <strong className="text-fg/90">{empresaAtiva.razaoSocial}</strong> (ajuda no contexto
              técnico).
            </span>
          </label>

          {error && (
            <Alert tone="error" title="Não foi possível enviar">
              {error}
            </Alert>
          )}

          <Button type="submit" disabled={loading}>
            {loading ? "Enviando…" : "Enviar"}
          </Button>
        </form>
      </Card>
    </div>
  );
}