import forge from "node-forge";
import { createHash } from "node:crypto";

export type PfxInfo = {
  thumbprint: string;
  cnpjRaiz?: string;
  cnpj14?: string;
  subject: string;
  notAfter?: Date;
};

function onlyDigits(s: string) {
  return s.replace(/\D/g, "");
}

/** Extrai CNPJ do subject ou extensões ICP-Brasil. */
export function extractCnpjFromSubject(subject: string): {
  cnpjRaiz?: string;
  cnpj14?: string;
} {
  const digits = onlyDigits(subject);
  const m14 = digits.match(/(\d{14})/);
  if (m14) {
    const cnpj14 = m14[1];
    return { cnpj14, cnpjRaiz: cnpj14.slice(0, 8) };
  }
  const m8 = digits.match(/(\d{8})/);
  if (m8) return { cnpjRaiz: m8[1] };
  return {};
}

export function parsePfx(pfx: Buffer, password: string): PfxInfo {
  const asn1 = forge.asn1.fromDer(pfx.toString("binary"));
  let bags: forge.pkcs12.Pkcs12Pfx;
  try {
    bags = forge.pkcs12.pkcs12FromAsn1(asn1, password);
  } catch {
    throw new Error(
      "Não foi possível abrir o arquivo .pfx/.p12. Verifique a senha e o formato."
    );
  }

  const certBags =
    bags.getBags({ bagType: forge.pki.oids.certBag })[
      forge.pki.oids.certBag
    ] ?? [];
  const certBag = certBags.find((b) => b.cert);
  if (!certBag?.cert) {
    throw new Error("O arquivo não contém certificado digital.");
  }

  const cert = certBag.cert;
  const der = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
  const thumbprint = createHash("sha1")
    .update(Buffer.from(der, "binary"))
    .digest("hex")
    .toUpperCase();

  const subject = cert.subject.attributes
    .map((a) => {
      const name = (a.shortName ?? a.name ?? "") as string;
      const val = (a.value ?? "") as string;
      return `${name}=${val}`;
    })
    .join(", ");

  const { cnpjRaiz, cnpj14 } = extractCnpjFromSubject(subject);
  const notAfter = cert.validity.notAfter;

  return { thumbprint, cnpjRaiz, cnpj14, subject, notAfter };
}

export function assertPfxMatchesCnpjBase(
  info: PfxInfo,
  cnpjBase: string
): void {
  if (!info.cnpjRaiz) return;
  if (info.cnpjRaiz !== cnpjBase) {
    throw new Error(
      `O certificado pertence ao CNPJ raiz ${info.cnpjRaiz}, diferente do informado (${cnpjBase}).`
    );
  }
}