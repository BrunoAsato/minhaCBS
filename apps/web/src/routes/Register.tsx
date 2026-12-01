import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Alert, Button, Card, Field, Input, PageHeader } from "@minhacbs/ui";
import { useAuth } from "../context/AuthContext";

export function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to="/onboarding" replace />;
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register(email, password);
      navigate("/onboarding", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-12">
      <PageHeader
        eyebrow="Conta"
        title="Criar conta"
        description="Cadastro de utilizador da plataforma minhaCBS."
      />
      <Card title="Registo">
        <form className="space-y-4" onSubmit={submit}>
          <Field label="E-mail" htmlFor="regEmail" required>
            <Input
              id="regEmail"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Senha" htmlFor="regPassword" required hint="Mín. 12 caracteres, com letras e números.">
            <Input
              id="regPassword"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={12}
            />
          </Field>
          {error && (
            <Alert tone="error" title="Não foi possível criar a conta">
              {error}
            </Alert>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Criando…" : "Criar conta"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted">
          Já tem conta?{" "}
          <Link to="/login" className="text-gold-400 hover:text-gold-300">
            Entrar
          </Link>
        </p>
      </Card>
    </div>
  );
}