import { Link } from "react-router-dom";
import { Badge, Button, Card, LogoMark, Wordmark } from "@minhacbs/ui";

export function Welcome() {
  return (
    <div className="relative mx-auto flex min-h-full max-w-xl flex-col justify-center gap-8 px-4 py-16">
      <div className="brand-grid pointer-events-none absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
      <div className="relative flex flex-col items-center gap-4 text-center">
        <LogoMark size="lg" />
        <Wordmark size="lg" />
        <Badge tone="ok">Certificado local</Badge>
        <p className="text-sm font-medium uppercase tracking-[0.28em] text-gold-500">
          Clareza fiscal
        </p>
      </div>
      <Card
        className="relative"
        title="Apuração Assistida de CBS"
        subtitle="O certificado permanece no seu dispositivo"
      >
        <p className="mb-4 text-sm leading-relaxed text-muted">
          Nenhum upload de arquivo <code className="text-fg">.pfx</code>. O{" "}
          <strong className="text-fg">client_secret</strong> fica no cofre do sistema
          operacional.
        </p>
        <Link to="/onboarding">
          <Button className="w-full">Começar configuração</Button>
        </Link>
      </Card>
    </div>
  );
}
