import type { Page } from "playwright";

const PORTAL_CBS = "https://consumo.tributos.gov.br";
const PORTAL_RF = "https://servicos.receitafederal.gov.br";

export type GerarCredencialInput = {
  pfx: Buffer;
  passphrase: string;
  /** Nome exibido no portal (cartão Chaves Secretas). */
  nomeCredencial: string;
};

export type GerarCredencialResult = {
  clientId: string;
  clientSecret: string;
  portal: string;
};

function addYears(d: Date, years: number) {
  const x = new Date(d);
  x.setFullYear(x.getFullYear() + years);
  return x;
}

function formatBrDate(d: Date) {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/** Marca explicitamente APIs da Apuração CBS (incl. Pagamentos e Recolhimentos). */
async function marcarApisApuracaoCbs(page: Page) {
  const patterns = [
    /pagamentos?\s*(cbs)?/i,
    /recolhimentos?\s*(cbs)?/i,
    /créditos?\s*(cbs)?/i,
    /creditos?\s*(cbs)?/i,
    /débitos?\s*(cbs)?/i,
    /debitos?\s*(cbs)?/i,
    /apuração\s*assistida/i,
    /apuracao\s*assistida/i,
  ];
  for (const re of patterns) {
    const byRole = page.getByRole("checkbox", { name: re });
    const n = await byRole.count();
    for (let i = 0; i < n; i++) {
      const cb = byRole.nth(i);
      if (!(await cb.isChecked().catch(() => false))) {
        await cb.check({ force: true }).catch(() => {});
      }
    }
    const label = page.getByText(re).first();
    if (await label.isVisible().catch(() => false)) {
      const near = label.locator("xpath=ancestor::label[1]//input[@type='checkbox']");
      if (await near.count()) {
        const cb = near.first();
        if (!(await cb.isChecked().catch(() => false))) {
          await cb.check({ force: true }).catch(() => {});
        }
      }
    }
  }
}

async function tryClick(page: Page, patterns: RegExp[]) {
  for (const re of patterns) {
    const loc = page.getByRole("button", { name: re }).first();
    if (await loc.isVisible().catch(() => false)) {
      await loc.click({ timeout: 15000 });
      return true;
    }
    const link = page.getByRole("link", { name: re }).first();
    if (await link.isVisible().catch(() => false)) {
      await link.click({ timeout: 15000 });
      return true;
    }
    const text = page.getByText(re).first();
    if (await text.isVisible().catch(() => false)) {
      await text.click({ timeout: 15000 });
      return true;
    }
  }
  return false;
}

async function scrapeCredentials(page: Page): Promise<{
  clientId: string;
  clientSecret: string;
} | null> {
  const inputs = page.locator("input");
  const count = await inputs.count();
  let clientId = "";
  let clientSecret = "";
  for (let i = 0; i < count; i++) {
    const el = inputs.nth(i);
    const name = ((await el.getAttribute("name")) ?? "").toLowerCase();
    const id = ((await el.getAttribute("id")) ?? "").toLowerCase();
    const placeholder = ((await el.getAttribute("placeholder")) ?? "").toLowerCase();
    const value = (await el.inputValue().catch(() => "")) || "";
    const label = `${name} ${id} ${placeholder}`;
    if (!value) continue;
    if (/client.?id|clientid/.test(label)) clientId = value;
    if (/client.?secret|clientsecret|chave.?secreta/.test(label)) clientSecret = value;
  }
  if (clientId && clientSecret) return { clientId, clientSecret };

  const body = await page.locator("body").innerText();
  const idMatch =
    body.match(/client\s*id\s*[:\s]*([^\s]+)/i) ??
    body.match(/Client\s*ID\s*[:\s]*([^\s]+)/);
  const secretMatch =
    body.match(/client\s*secret\s*[:\s]*([^\s]+)/i) ??
    body.match(/Client\s*Secret\s*[:\s]*([^\s]+)/);
  if (idMatch && secretMatch) {
    return { clientId: idMatch[1].trim(), clientSecret: secretMatch[1].trim() };
  }
  return null;
}

async function fluxoPortal(
  page: Page,
  portalUrl: string,
  nomeCredencial: string
): Promise<GerarCredencialResult> {
  await page.goto(portalUrl, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForTimeout(2000);

  await tryClick(page, [
    /certificado digital/i,
    /entrar com certificado/i,
    /e-cnpj/i,
  ]);

  await tryClick(page, [/entrar com gov\.br/i, /entrar/i, /acessar/i]);

  const servico = page.getByText(/Gerar Credencial de Acesso para API/i).first();
  await servico.waitFor({ state: "visible", timeout: 120000 });
  await servico.click();

  await tryClick(page, [/gerar token/i, /nova credencial/i, /gerar credencial/i]);

  await marcarApisApuracaoCbs(page);

  const nome = page.getByLabel(/nome/i).first();
  if (await nome.isVisible().catch(() => false)) {
    await nome.fill(nomeCredencial);
  } else {
    const nomeInput = page.locator('input[type="text"]').first();
    if (await nomeInput.isVisible().catch(() => false)) {
      await nomeInput.fill(nomeCredencial);
    }
  }

  const validade = addYears(new Date(), 5);
  const validadeStr = formatBrDate(validade);
  const valField = page.getByLabel(/validade/i).first();
  if (await valField.isVisible().catch(() => false)) {
    await valField.fill(validadeStr);
  }

  const consent = page.getByLabel(/consentimento/i).first();
  if (await consent.isVisible().catch(() => false)) {
    await consent.check({ force: true });
  } else {
    const checkboxes = page.locator('input[type="checkbox"]');
    const n = await checkboxes.count();
    for (let i = 0; i < n; i++) {
      const c = checkboxes.nth(i);
      if (!(await c.isChecked())) await c.check({ force: true });
    }
  }

  await tryClick(page, [/confirmar/i, /salvar/i, /gerar/i]);

  await page.waitForTimeout(3000);
  const cred = await scrapeCredentials(page);
  if (!cred) {
    throw new Error(
      "Credenciais não apareceram na tela do portal. O layout do site da Receita pode ter mudado — use o modo manual."
    );
  }
  if (cred.clientId.length < 4 || cred.clientSecret.length < 8) {
    throw new Error("Credenciais retornadas parecem incompletas. Tente o modo manual.");
  }

  return {
    clientId: cred.clientId,
    clientSecret: cred.clientSecret,
    portal: portalUrl,
  };
}

async function withBrowser<T>(
  pfx: Buffer,
  passphrase: string,
  fn: (page: Page) => Promise<T>
): Promise<T> {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  try {
    const context = await browser.newContext({
      locale: "pt-BR",
      clientCertificates: [
        { origin: PORTAL_CBS, pfx, passphrase },
        { origin: PORTAL_RF, pfx, passphrase },
        { origin: "https://www.gov.br", pfx, passphrase },
        { origin: "https://sso.acesso.gov.br", pfx, passphrase },
      ],
    });
    const page = await context.newPage();
    return await fn(page);
  } finally {
    await browser.close();
  }
}

/**
 * Automação assistida no portal (Playwright + certificado cliente).
 * Pode falhar se o portal exigir passos extras (gov.br, seleção de CNPJ, captcha).
 */
export async function gerarCredencialReceita(
  input: GerarCredencialInput
): Promise<GerarCredencialResult> {
  const errors: string[] = [];

  return withBrowser(input.pfx, input.passphrase, async (page) => {
    try {
      return await fluxoPortal(page, PORTAL_CBS, input.nomeCredencial);
    } catch (e) {
      errors.push(
        e instanceof Error ? e.message : `Portal CBS: ${String(e)}`
      );
    }
    try {
      return await fluxoPortal(page, PORTAL_RF, input.nomeCredencial);
    } catch (e) {
      errors.push(
        e instanceof Error ? e.message : `Portal RF: ${String(e)}`
      );
    }
    throw new Error(
      `Não foi possível gerar credenciais automaticamente. ${errors.join(" | ")}`
    );
  });
}