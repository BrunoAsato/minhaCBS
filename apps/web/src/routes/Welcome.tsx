import { useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  IconLock,
  IconQuota,
  IconShield,
  IconSpark,
  LogoMark,
  Wordmark,
} from "@minhacbs/ui";

const features = [
  {
    title: "Apuração oficial CBS",
    text: "Consultas à Receita Federal com janela incremental de até 8 dias.",
    icon: IconSpark,
  },
  {
    title: "Cotas inteligentes",
    text: "Até 4 consultas por API e por dia — saldo visível em tempo real.",
    icon: IconQuota,
  },
  {
    title: "Certificado no seu computador",
    text: "Autenticação no portal RF. Nenhum upload de arquivo .pfx.",
    icon: IconLock,
  },
  {
    title: "DARF PCONT e RAD",
    text: "Geração e acompanhamento em fluxos alinhados à documentação oficial.",
    icon: IconShield,
  },
];

export function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl flex-col justify-center gap-12 px-4 py-14">
      <div className="brand-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />

      <header className="relative space-y-6 text-center md:text-left">
        <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
          <Badge tone="ok">Receita Integra</Badge>
          <Badge tone="default">CBS · Reforma tributária</Badge>
        </div>
        <div className="flex flex-col items-center gap-5 md:flex-row md:items-end">
          <LogoMark size="xl" />
          <div>
            <Wordmark size="xl" className="block" />
            <p className="mt-2 text-sm font-medium uppercase tracking-[0.28em] text-gold-500">
              Clareza fiscal
            </p>
          </div>
        </div>
        <p className="mx-auto max-w-2xl text-pretty text-lg leading-relaxed text-muted md:mx-0">
          Painel profissional para créditos, débitos, pagamentos e recolhimentos CBS —
          credenciais criptografadas e histórico auditável.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-1 md:justify-start">
          <Button className="min-w-[200px]" onClick={() => navigate("/onboarding")}>
            Configurar empresa
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              window.open(
                "https://docs.receitafederal.gov.br/apuracao-cbs/",
                "_blank",
                "noopener"
              )
            }
          >
            Documentação RF
          </Button>
        </div>
      </header>

      <div className="relative grid gap-4 sm:grid-cols-2">
        {features.map((f) => (
          <Card key={f.title}>
            <f.icon className="mb-3 size-5 text-gold-500" />
            <h2 className="text-lg font-semibold tracking-tight text-fg">{f.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.text}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
