import { NextRequest, NextResponse } from "next/server";
import { CRM_SESSION_COOKIE, verifyCrmToken } from "@/app/api/crm/auth/route";

export const dynamic = "force-dynamic";

export interface CnpjLookupResult {
  cnpj: string;
  razao_social: string;
  nome_fantasia: string;
  situacao_cadastral: string;
  porte: string;
  atividade_principal: string;
  email: string;
  telefone: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  municipio: string;
  uf: string;
  cep: string;
  data_abertura: string;
  capital_social: number;
  fonte: string;
}

function formatCnpj(digits: string): string {
  const d = digits.replace(/\D/g, "").slice(0, 14);
  if (d.length !== 14) return d;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

function formatCep(val: string): string {
  const d = String(val || "").replace(/\D/g, "").slice(0, 8);
  if (d.length !== 8) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

function isValidCnpjDigits(cnpj: string): boolean {
  const digits = cnpj.replace(/\D/g, "");
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (base: string, weights: number[]) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      sum += Number(base[i]) * weights[i];
    }
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };

  const d1 = calcDigit(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcDigit(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === Number(digits[12]) && d2 === Number(digits[13]);
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "KantechRH-CRM/1.0",
      },
      cache: "no-store",
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * GET /api/crm/cnpj?cnpj=00000000000191
 * Consulta gratuita de dados cadastrais de CNPJ com redundância:
 * 1. BrasilAPI (https://brasilapi.com.br/api/cnpj/v1/{cnpj})
 * 2. MinhaReceita (https://minhareceita.org/{cnpj})
 * 3. ReceitaWS (https://receitaws.com.br/v1/cnpj/{cnpj})
 */
export async function GET(req: NextRequest) {
  const token = req.cookies.get(CRM_SESSION_COOKIE)?.value;
  const check = verifyCrmToken(token);
  if (!check.valid || !check.payload?.user) {
    return NextResponse.json(
      { success: false, error: "Sessão CRM não autenticada." },
      { status: 401 }
    );
  }

  const rawCnpj = req.nextUrl.searchParams.get("cnpj") || "";
  const digits = rawCnpj.replace(/\D/g, "");

  if (digits.length !== 14 || !isValidCnpjDigits(digits)) {
    return NextResponse.json(
      {
        success: false,
        error: "CNPJ inválido. Informe os 14 dígitos corretamente.",
      },
      { status: 400 }
    );
  }

  // 1. BrasilAPI (gratuita, rápida e sem chave)
  const brData = await fetchJsonWithTimeout(
    `https://brasilapi.com.br/api/cnpj/v1/${digits}`
  );
  if (brData && brData.razao_social) {
    const logradouro = [
      brData.descricao_tipo_de_logradouro,
      brData.logradouro,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    const result: CnpjLookupResult = {
      cnpj: formatCnpj(digits),
      razao_social: String(brData.razao_social || "").trim(),
      nome_fantasia: String(brData.nome_fantasia || "").trim(),
      situacao_cadastral: String(
        brData.descricao_situacao_cadastral || ""
      ).trim(),
      porte: String(brData.porte || brData.descricao_porte || "").trim(),
      atividade_principal: String(
        brData.cnae_fiscal_descricao || ""
      ).trim(),
      email: String(brData.email || "").trim().toLowerCase(),
      telefone: String(brData.ddd_telefone_1 || brData.ddd_telefone_2 || "").trim(),
      logradouro,
      numero: String(brData.numero || "").trim(),
      complemento: String(brData.complemento || "").trim(),
      bairro: String(brData.bairro || "").trim(),
      municipio: String(brData.municipio || "").trim(),
      uf: String(brData.uf || "").trim().toUpperCase(),
      cep: formatCep(String(brData.cep || "")),
      data_abertura: String(brData.data_inicio_atividade || "").trim(),
      capital_social: Number(brData.capital_social) || 0,
      fonte: "BrasilAPI",
    };
    return NextResponse.json({ success: true, empresa: result });
  }

  // 2. Fallback: MinhaReceita (gratuita, open-source Receita Federal)
  const mrData = await fetchJsonWithTimeout(
    `https://minhareceita.org/${digits}`
  );
  if (mrData && mrData.razao_social) {
    const logradouro = [
      mrData.descricao_tipo_de_logradouro,
      mrData.logradouro,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    const result: CnpjLookupResult = {
      cnpj: formatCnpj(digits),
      razao_social: String(mrData.razao_social || "").trim(),
      nome_fantasia: String(mrData.nome_fantasia || "").trim(),
      situacao_cadastral: String(
        mrData.descricao_situacao_cadastral || ""
      ).trim(),
      porte: String(mrData.porte || "").trim(),
      atividade_principal: String(
        mrData.cnae_fiscal_descricao || ""
      ).trim(),
      email: String(mrData.email || "").trim().toLowerCase(),
      telefone: String(mrData.ddd_telefone_1 || "").trim(),
      logradouro,
      numero: String(mrData.numero || "").trim(),
      complemento: String(mrData.complemento || "").trim(),
      bairro: String(mrData.bairro || "").trim(),
      municipio: String(mrData.municipio || "").trim(),
      uf: String(mrData.uf || "").trim().toUpperCase(),
      cep: formatCep(String(mrData.cep || "")),
      data_abertura: String(mrData.data_inicio_atividade || "").trim(),
      capital_social: Number(mrData.capital_social) || 0,
      fonte: "MinhaReceita",
    };
    return NextResponse.json({ success: true, empresa: result });
  }

  // 3. Fallback: ReceitaWS (gratuita)
  const rwsData = await fetchJsonWithTimeout(
    `https://receitaws.com.br/v1/cnpj/${digits}`
  );
  if (rwsData && rwsData.status !== "ERROR" && rwsData.nome) {
    const atv =
      Array.isArray(rwsData.atividade_principal) &&
      rwsData.atividade_principal[0]?.text
        ? String(rwsData.atividade_principal[0].text)
        : "";
    const result: CnpjLookupResult = {
      cnpj: formatCnpj(digits),
      razao_social: String(rwsData.nome || "").trim(),
      nome_fantasia: String(rwsData.fantasia || "").trim(),
      situacao_cadastral: String(rwsData.situacao || "").trim(),
      porte: String(rwsData.porte || "").trim(),
      atividade_principal: atv.trim(),
      email: String(rwsData.email || "").trim().toLowerCase(),
      telefone: String(rwsData.telefone || "").trim(),
      logradouro: String(rwsData.logradouro || "").trim(),
      numero: String(rwsData.numero || "").trim(),
      complemento: String(rwsData.complemento || "").trim(),
      bairro: String(rwsData.bairro || "").trim(),
      municipio: String(rwsData.municipio || "").trim(),
      uf: String(rwsData.uf || "").trim().toUpperCase(),
      cep: formatCep(String(rwsData.cep || "")),
      data_abertura: String(rwsData.abertura || "").trim(),
      capital_social: parseFloat(String(rwsData.capital_social || "0")) || 0,
      fonte: "ReceitaWS",
    };
    return NextResponse.json({ success: true, empresa: result });
  }

  return NextResponse.json(
    {
      success: false,
      error:
        "Não foi possível consultar este CNPJ no momento. Você pode preencher os dados manualmente.",
    },
    { status: 404 }
  );
}
