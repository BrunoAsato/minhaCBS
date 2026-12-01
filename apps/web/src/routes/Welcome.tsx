import { useNavigate } from "react-router-dom";
import { Button, Card, Badge } from "@minhacbs/ui";

const features = [
  {
    title: "Apuração Assistida CBS",
    text: "Consultas oficiais à Receita Federal com janela incremental de até 8 dias.",
  },
  {
    title: "Cotas inteligentes",
    text: "Até 4 consultas por API e por dia — acompanhe o saldo em tempo real.",
  },
  {
    title: "Sem upload de .pfx",
    text: "Autenticação no portal RF com certificado instalado no navegador.",
  },
  {
    title: "DARF PCONT / RAD",
    text: "Geração e acompanhamento em fluxos dedicados, alinhados à documentação RF.",
  },
];

export function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl flex-col justify-center gap-10 px-4 py-12">
      <header className="space-y-4 text-center md:text-left">
        <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
          <Badge tone="ok">Receita Integra</Badge>
          <Badge tone="default">CBS · Reforma tributária</Badge>
        </div>
        <h1 className="text-balance text-4xl font-extrabold tracking-tight text-white md:text-5xl">
          minhaCBS
        </h1>
        <p className="mx-auto max-w-2xl text-pretty text-lg text-slate-400 md:mx-0">
          Painel profissional para créditos, débitos, pagamentos e recolhimentos CBS —
          com credenciais criptografadas e histórico auditável.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2 md:justify-start">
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

      <div className="grid gap-4 sm:grid-cols-2">
        {features.map((f) => (
          <Card key={f.title} title={f.title}>
            <p className="text-sm leading-relaxed text-slate-400">{f.text}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}