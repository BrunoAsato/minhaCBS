import { Link } from "react-router-dom";
import { Button, Card } from "@minhacbs/ui";

export function Welcome() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 py-16">
      <Card title="minhaCBS" subtitle="Apuração Assistida de CBS — certificado no seu dispositivo">
        <p className="mb-4 text-sm text-slate-300">
          Nenhum upload de arquivo <code className="text-slate-200">.pfx</code>. O{" "}
          <strong>client_secret</strong> fica no cofre do sistema operacional.
        </p>
        <Link to="/onboarding">
          <Button className="w-full">Começar configuração</Button>
        </Link>
      </Card>
    </div>
  );
}