import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { CRM_SESSION_COOKIE, verifyCrmToken } from "@/app/api/crm/auth/route";

export const dynamic = "force-dynamic";

export interface CrmContato {
  id: number | string;
  nome: string;
  sobrenome: string;
  email: string;
  celular: string;
  cargo_funcao: string;
  empresa: string;
  linkedin: string;
  foto_url: string;
  origem_contato: string;
  created_at: string;
  updated_at?: string;
}

export type OportunidadeStatus =
  | "Nutrição"
  | "Contato Inicial"
  | "Demonstração"
  | "Proposta"
  | "Negociação"
  | "Fechamento";

export type FechamentoResultado = "Em andamento" | "Ganho" | "Perdido";

export interface CrmOportunidade {
  id: number | string;
  numero: number;
  empresa: string;
  nome_oportunidade: string;
  status_atual: OportunidadeStatus;
  status_fechamento: FechamentoResultado;
  valor_consultoria: number;
  valor_mensal: number;
  created_at: string;
  updated_at?: string;
}

export interface CrmEmpresa {
  id: number | string;
  cnpj: string;
  razao_social: string;
  nome_fantasia: string;
  situacao_cadastral: string;
  porte: string;
  atividade_principal: string;
  cnae: string;
  site: string;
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
  num_colaboradores: number | null;
  faixa_colaboradores: string;
  faturamento_anual: number;
  contatos_ids: string[];
  created_at: string;
  updated_at?: string;
}

export type CrmMovimentoTipo = "ligacao" | "email" | "anotacao";

export interface CrmMovimentoAnexo {
  id: string;
  nome: string;
  tipo: string;
  tamanho: number;
  storage_path?: string;
  url: string;
}

export interface CrmMovimento {
  id: number | string;
  tipo: CrmMovimentoTipo;
  data_movimento: string; // YYYY-MM-DD
  hora_movimento: string; // HH:MM
  titulo: string;
  descricao: string;
  contato_id: string;
  contato_nome: string;
  empresa_nome: string;
  oportunidade_id: string;
  oportunidade_nome: string;
  anexos: CrmMovimentoAnexo[];
  criado_por: string;
  created_at: string;
  updated_at?: string;
}

const FALLBACK_CONTATO_TAG = "__crm_contato__";
const FALLBACK_OPORTUNIDADE_TAG = "__crm_oportunidade__";
const FALLBACK_EMPRESA_TAG = "__crm_empresa__";
const FALLBACK_MOVIMENTO_TAG = "__crm_movimento__";

const MOVIMENTO_TIPOS_VALIDOS: CrmMovimentoTipo[] = [
  "ligacao",
  "email",
  "anotacao",
];

const STATUS_VALIDOS: OportunidadeStatus[] = [
  "Nutrição",
  "Contato Inicial",
  "Demonstração",
  "Proposta",
  "Negociação",
  "Fechamento",
];

const FECHAMENTO_VALIDOS: FechamentoResultado[] = [
  "Em andamento",
  "Ganho",
  "Perdido",
];

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    msg.includes("could not find the table") ||
    msg.includes("does not exist")
  );
}

function splitFullName(fullName: string): { nome: string; sobrenome: string } {
  const parts = String(fullName || "")
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .filter(Boolean);
  if (parts.length === 0) return { nome: "Contato", sobrenome: "" };
  if (parts.length === 1) return { nome: parts[0], sobrenome: "" };
  return { nome: parts[0], sobrenome: parts.slice(1).join(" ") };
}

function parseMoney(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? Math.max(0, val) : 0;
  const s = String(val ?? "")
    .trim()
    .replace(/[R$\s]/g, "");
  if (!s) return 0;
  const normalized =
    s.includes(",") && s.includes(".")
      ? s.replace(/\./g, "").replace(",", ".")
      : s.includes(",")
      ? s.replace(",", ".")
      : s;
  const n = parseFloat(normalized);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
}

async function resolveFallbackTenantId(): Promise<string> {
  const supabase = getSupabaseAdmin();
  const { data: campTenant } = await supabase
    .from("tenants")
    .select("id")
    .ilike("name", "CampanhaDiagnostico")
    .limit(1)
    .maybeSingle();
  if (campTenant?.id) return String(campTenant.id);

  const { data: anyTenant } = await supabase
    .from("tenants")
    .select("id")
    .limit(1)
    .maybeSingle();
  return String(anyTenant?.id || "6233c193-7e92-466a-a475-500cb801b1ab");
}

async function readContatos(): Promise<{
  nativeTable: boolean;
  items: CrmContato[];
}> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("contatos")
    .select("*")
    .order("created_at", { ascending: false });

  if (!error) {
    // Migrar automaticamente eventuais registros gravados na tabela de contingência
    try {
      const { data: fbRows } = await supabase
        .from("cadastros")
        .select("id, descricao, created_at")
        .eq("nome", FALLBACK_CONTATO_TAG);

      if (Array.isArray(fbRows) && fbRows.length > 0) {
        const existingEmails = new Set(
          (data || [])
            .map((r: Record<string, unknown>) =>
              String(r.email || "").trim().toLowerCase()
            )
            .filter(Boolean)
        );
        for (const fb of fbRows) {
          try {
            const parsed = JSON.parse(String(fb.descricao || "{}"));
            const emailKey = String(parsed.email || "").trim().toLowerCase();
            if (!emailKey || !existingEmails.has(emailKey)) {
              const { data: ins } = await supabase
                .from("contatos")
                .insert({
                  nome: String(parsed.nome || "Contato"),
                  sobrenome: String(parsed.sobrenome || ""),
                  email: String(parsed.email || ""),
                  celular: String(parsed.celular || ""),
                  cargo_funcao: String(parsed.cargo_funcao || ""),
                  empresa: String(parsed.empresa || ""),
                  origem_contato: String(
                    parsed.origem_contato || "Cadastro Geral"
                  ),
                  created_at: parsed.created_at || fb.created_at,
                })
                .select("*")
                .single();
              if (ins) {
                (data as Record<string, unknown>[]).unshift(ins);
                if (emailKey) existingEmails.add(emailKey);
              }
            }
            await supabase.from("cadastros").delete().eq("id", fb.id);
          } catch {
            // ignore malformed fallback row
          }
        }
      }
    } catch {
      // ignore fallback check errors
    }

    const items: CrmContato[] = (data || []).map(
      (r: Record<string, unknown>) => ({
        id: r.id as number | string,
        nome: String(r.nome || ""),
        sobrenome: String(r.sobrenome || ""),
        email: String(r.email || ""),
        celular: String(r.celular || ""),
        cargo_funcao: String(r.cargo_funcao || ""),
        empresa: String(r.empresa || ""),
        linkedin: String(r.linkedin || ""),
        foto_url: String(r.foto_url || ""),
        origem_contato: String(r.origem_contato || "Cadastro Geral"),
        created_at: String(r.created_at || new Date().toISOString()),
        updated_at: r.updated_at ? String(r.updated_at) : undefined,
      })
    );
    return { nativeTable: true, items };
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  // Fallback transparente em public.cadastros enquanto a migration SQL não for executada
  const { data: fbData } = await supabase
    .from("cadastros")
    .select("id, descricao, created_at")
    .eq("nome", FALLBACK_CONTATO_TAG)
    .order("created_at", { ascending: false });

  const items: CrmContato[] = [];
  for (const row of fbData || []) {
    try {
      const p = JSON.parse(String(row.descricao || "{}"));
      items.push({
        id: `fb_${row.id}`,
        nome: String(p.nome || ""),
        sobrenome: String(p.sobrenome || ""),
        email: String(p.email || ""),
        celular: String(p.celular || ""),
        cargo_funcao: String(p.cargo_funcao || ""),
        empresa: String(p.empresa || ""),
        linkedin: String(p.linkedin || ""),
        foto_url: String(p.foto_url || ""),
        origem_contato: String(p.origem_contato || "Cadastro Geral"),
        created_at: String(p.created_at || row.created_at || new Date().toISOString()),
        updated_at: p.updated_at ? String(p.updated_at) : undefined,
      });
    } catch {
      // ignore
    }
  }
  return { nativeTable: false, items };
}

async function readOportunidades(): Promise<{
  nativeTable: boolean;
  items: CrmOportunidade[];
}> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("oportunidades")
    .select("*")
    .order("numero", { ascending: true });

  if (!error) {
    // Migrar oportunidades da tabela de contingência caso existam
    try {
      const { data: fbRows } = await supabase
        .from("cadastros")
        .select("id, descricao, created_at")
        .eq("nome", FALLBACK_OPORTUNIDADE_TAG)
        .order("id", { ascending: true });

      if (Array.isArray(fbRows) && fbRows.length > 0) {
        let maxNum = (data || []).reduce(
          (acc: number, r: Record<string, unknown>) =>
            Math.max(acc, Number(r.numero) || 0),
          0
        );
        for (const fb of fbRows) {
          try {
            const p = JSON.parse(String(fb.descricao || "{}"));
            maxNum += 1;
            const { data: ins } = await supabase
              .from("oportunidades")
              .insert({
                numero: Number(p.numero) || maxNum,
                empresa: String(p.empresa || ""),
                nome_oportunidade: String(p.nome_oportunidade || ""),
                status_atual: String(p.status_atual || "Nutrição"),
                status_fechamento: String(
                  p.status_fechamento || "Em andamento"
                ),
                valor_consultoria: parseMoney(p.valor_consultoria),
                valor_mensal: parseMoney(p.valor_mensal),
                created_at: p.created_at || fb.created_at,
              })
              .select("*")
              .single();
            if (ins) {
              (data as Record<string, unknown>[]).push(ins);
            }
            await supabase.from("cadastros").delete().eq("id", fb.id);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore
    }

    const items: CrmOportunidade[] = (data || []).map(
      (r: Record<string, unknown>, idx: number) => ({
        id: r.id as number | string,
        numero: Number(r.numero) || idx + 1,
        empresa: String(r.empresa || ""),
        nome_oportunidade: String(r.nome_oportunidade || ""),
        status_atual: (STATUS_VALIDOS.includes(
          String(r.status_atual) as OportunidadeStatus
        )
          ? String(r.status_atual)
          : "Nutrição") as OportunidadeStatus,
        status_fechamento: (FECHAMENTO_VALIDOS.includes(
          String(r.status_fechamento) as FechamentoResultado
        )
          ? String(r.status_fechamento)
          : "Em andamento") as FechamentoResultado,
        valor_consultoria: parseMoney(r.valor_consultoria),
        valor_mensal: parseMoney(r.valor_mensal),
        created_at: String(r.created_at || new Date().toISOString()),
        updated_at: r.updated_at ? String(r.updated_at) : undefined,
      })
    );
    return { nativeTable: true, items };
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const { data: fbData } = await supabase
    .from("cadastros")
    .select("id, descricao, created_at")
    .eq("nome", FALLBACK_OPORTUNIDADE_TAG)
    .order("id", { ascending: true });

  const items: CrmOportunidade[] = [];
  for (const row of fbData || []) {
    try {
      const p = JSON.parse(String(row.descricao || "{}"));
      items.push({
        id: `fb_${row.id}`,
        numero: Number(p.numero) || items.length + 1,
        empresa: String(p.empresa || ""),
        nome_oportunidade: String(p.nome_oportunidade || ""),
        status_atual: (STATUS_VALIDOS.includes(
          String(p.status_atual) as OportunidadeStatus
        )
          ? String(p.status_atual)
          : "Nutrição") as OportunidadeStatus,
        status_fechamento: (FECHAMENTO_VALIDOS.includes(
          String(p.status_fechamento) as FechamentoResultado
        )
          ? String(p.status_fechamento)
          : "Em andamento") as FechamentoResultado,
        valor_consultoria: parseMoney(p.valor_consultoria),
        valor_mensal: parseMoney(p.valor_mensal),
        created_at: String(p.created_at || row.created_at || new Date().toISOString()),
        updated_at: p.updated_at ? String(p.updated_at) : undefined,
      });
    } catch {
      // ignore
    }
  }
  items.sort((a, b) => a.numero - b.numero);
  return { nativeTable: false, items };
}

function normalizeContatosIds(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((x) => String(x).trim()).filter(Boolean)));
  }
  if (typeof raw === "string" && raw.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(parsed.map((x) => String(x).trim()).filter(Boolean))
        );
      }
    } catch {
      // ignore
    }
  }
  return [];
}

function parseOptionalInt(val: unknown): number | null {
  if (val === null || val === undefined || String(val).trim() === "") return null;
  const n = parseInt(String(val).replace(/[^\d-]/g, ""), 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function mapEmpresaRow(r: Record<string, unknown>, idOverride?: string): CrmEmpresa {
  return {
    id: idOverride ?? (r.id as number | string),
    cnpj: String(r.cnpj || ""),
    razao_social: String(r.razao_social || ""),
    nome_fantasia: String(r.nome_fantasia || ""),
    situacao_cadastral: String(r.situacao_cadastral || ""),
    porte: String(r.porte || ""),
    atividade_principal: String(r.atividade_principal || ""),
    cnae: String(r.cnae || ""),
    site: String(r.site || ""),
    email: String(r.email || ""),
    telefone: String(r.telefone || ""),
    logradouro: String(r.logradouro || ""),
    numero: String(r.numero || ""),
    complemento: String(r.complemento || ""),
    bairro: String(r.bairro || ""),
    municipio: String(r.municipio || ""),
    uf: String(r.uf || ""),
    cep: String(r.cep || ""),
    data_abertura: String(r.data_abertura || ""),
    capital_social: parseMoney(r.capital_social),
    num_colaboradores: parseOptionalInt(r.num_colaboradores),
    faixa_colaboradores: String(r.faixa_colaboradores || ""),
    faturamento_anual: parseMoney(r.faturamento_anual),
    contatos_ids: normalizeContatosIds(r.contatos_ids),
    created_at: String(r.created_at || new Date().toISOString()),
    updated_at: r.updated_at ? String(r.updated_at) : undefined,
  };
}

async function resolveEmpresasCrmTableName(): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  for (const candidate of ["empresas_CRM", "empresas_crm"]) {
    const { error } = await supabase.from(candidate).select("id").limit(1);
    if (!error) return candidate;
    if (!isMissingTableError(error)) return candidate;
  }
  return null;
}

async function readEmpresasCrm(): Promise<{
  nativeTable: boolean;
  tableName: string | null;
  items: CrmEmpresa[];
}> {
  const supabase = getSupabaseAdmin();
  const tableName = await resolveEmpresasCrmTableName();

  if (tableName) {
    // Leitura paginada em blocos de 1.000 linhas para suportar >1.000 empresas sem corte do Supabase
    const allRows: Record<string, unknown>[] = [];
    const seenIds = new Set<string>();
    const pageSize = 1000;
    let from = 0;
    let readError: { code?: string; message?: string } | null = null;

    while (true) {
      const { data: pageData, error: pageErr } = await supabase
        .from(tableName)
        .select("*")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + pageSize - 1);

      if (pageErr) {
        readError = pageErr;
        break;
      }
      if (!Array.isArray(pageData) || pageData.length === 0) break;
      for (const row of pageData as Record<string, unknown>[]) {
        const key = String(row.id ?? "");
        if (key && seenIds.has(key)) continue;
        if (key) seenIds.add(key);
        allRows.push(row);
      }
      if (pageData.length < pageSize) break;
      from += pageSize;
    }

    const data = allRows;
    const error = readError;

    if (!error) {
      // Migrar automaticamente empresas da contingência caso existam
      try {
        const { data: fbRows } = await supabase
          .from("cadastros")
          .select("id, descricao, created_at")
          .eq("nome", FALLBACK_EMPRESA_TAG);

        if (Array.isArray(fbRows) && fbRows.length > 0) {
          for (const fb of fbRows) {
            try {
              const p = JSON.parse(String(fb.descricao || "{}"));
              const { data: ins } = await supabase
                .from(tableName)
                .insert({
                  cnpj: String(p.cnpj || ""),
                  razao_social: String(p.razao_social || "Empresa"),
                  nome_fantasia: String(p.nome_fantasia || ""),
                  situacao_cadastral: String(p.situacao_cadastral || ""),
                  porte: String(p.porte || ""),
                  atividade_principal: String(p.atividade_principal || ""),
                  cnae: String(p.cnae || ""),
                  site: String(p.site || ""),
                  email: String(p.email || ""),
                  telefone: String(p.telefone || ""),
                  logradouro: String(p.logradouro || ""),
                  numero: String(p.numero || ""),
                  complemento: String(p.complemento || ""),
                  bairro: String(p.bairro || ""),
                  municipio: String(p.municipio || ""),
                  uf: String(p.uf || ""),
                  cep: String(p.cep || ""),
                  data_abertura: String(p.data_abertura || ""),
                  capital_social: parseMoney(p.capital_social),
                  num_colaboradores: parseOptionalInt(p.num_colaboradores),
                  faixa_colaboradores: String(p.faixa_colaboradores || ""),
                  faturamento_anual: parseMoney(p.faturamento_anual),
                  contatos_ids: normalizeContatosIds(p.contatos_ids),
                  created_at: p.created_at || fb.created_at,
                })
                .select("*")
                .single();
              if (ins) {
                (data as Record<string, unknown>[]).unshift(ins);
              }
              await supabase.from("cadastros").delete().eq("id", fb.id);
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // ignore
      }

      const items = (data || []).map((r: Record<string, unknown>) =>
        mapEmpresaRow(r)
      );
      return { nativeTable: true, tableName, items };
    }
  }

  // Fallback transparente em public.cadastros com paginação (>1.000 linhas) enquanto a migration SQL não for executada
  const fbRowsAll: { id: number; descricao: string; created_at: string }[] = [];
  let fbFrom = 0;
  while (true) {
    const { data: fbPage, error: fbErr } = await supabase
      .from("cadastros")
      .select("id, descricao, created_at")
      .eq("nome", FALLBACK_EMPRESA_TAG)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(fbFrom, fbFrom + 999);
    if (fbErr || !Array.isArray(fbPage) || fbPage.length === 0) break;
    fbRowsAll.push(
      ...(fbPage as { id: number; descricao: string; created_at: string }[])
    );
    if (fbPage.length < 1000) break;
    fbFrom += 1000;
  }

  const items: CrmEmpresa[] = [];
  for (const row of fbRowsAll) {
    try {
      const p = JSON.parse(String(row.descricao || "{}"));
      items.push(
        mapEmpresaRow(
          { ...p, created_at: p.created_at || row.created_at },
          `fb_${row.id}`
        )
      );
    } catch {
      // ignore
    }
  }
  return { nativeTable: false, tableName: null, items };
}

/**
 * Sincroniza automaticamente participantes existentes do Tenant CampanhaDiagnostico
 * para que todos os leads da landing page apareçam em Contatos com origem "Campanha Descubra".
 */
async function syncCampanhaLeadsIntoCrm(
  existingContatos: CrmContato[],
  nativeTable: boolean
): Promise<CrmContato[]> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: campTenant } = await supabase
      .from("tenants")
      .select("id")
      .ilike("name", "CampanhaDiagnostico")
      .limit(1)
      .maybeSingle();

    if (!campTenant?.id) return existingContatos;

    const { data: mapas } = await supabase
      .from("mapas_salvos")
      .select("nome, cargo, profissao, empresa, experiencias, perfil_json, criado_em")
      .eq("tenant_id", campTenant.id)
      .order("criado_em", { ascending: false })
      .limit(500);

    if (!Array.isArray(mapas) || mapas.length === 0) return existingContatos;

    const knownKeys = new Set(
      existingContatos.map((c) =>
        c.email
          ? c.email.trim().toLowerCase()
          : `${c.nome} ${c.sobrenome}`.trim().toLowerCase()
      )
    );

    const added: CrmContato[] = [];
    const fallbackTenantId = nativeTable ? "" : await resolveFallbackTenantId();

    for (const m of mapas) {
      const fullName = String(m.nome || "").trim();
      if (!fullName) continue;
      const { nome, sobrenome } = splitFullName(fullName);

      let email = "";
      let celular = "";
      let empresa = String(m.empresa || "").trim();
      const cargo = String(m.cargo || m.profissao || "").trim();

      const exp = String(m.experiencias || "");
      const emailMatch = exp.match(/E-mail:\s*([^|]+)/i);
      if (emailMatch) email = emailMatch[1].trim().toLowerCase();
      const celMatch = exp.match(/Celular:\s*([^|]+)/i);
      if (celMatch) celular = celMatch[1].trim();

      if (typeof m.perfil_json === "string" && m.perfil_json.startsWith("[")) {
        try {
          const pj = JSON.parse(m.perfil_json) as Array<Record<string, unknown>>;
          for (const item of pj) {
            if (item.Campo === "Campanha: Email" && !email) {
              email = String(item.Valor || "").trim().toLowerCase();
            } else if (item.Campo === "Campanha: Celular" && !celular) {
              celular = String(item.Valor || "").trim();
            } else if (item.Campo === "Campanha: EmpresaAtual" && item.Valor) {
              empresa = String(item.Valor || "").trim();
            }
          }
        } catch {
          // ignore
        }
      }

      if (empresa === "CampanhaDiagnostico") empresa = "";

      const dedupeKey = email || fullName.toLowerCase();
      if (knownKeys.has(dedupeKey)) continue;
      knownKeys.add(dedupeKey);

      const newContatoPayload = {
        nome,
        sobrenome,
        email,
        celular,
        cargo_funcao: cargo,
        empresa,
        linkedin: "",
        foto_url: "",
        origem_contato: "Campanha Descubra",
        created_at: String(m.criado_em || new Date().toISOString()),
      };

      if (nativeTable) {
        const { data: inserted } = await supabase
          .from("contatos")
          .insert(newContatoPayload)
          .select("*")
          .maybeSingle();
        if (inserted) {
          added.push({
            id: inserted.id,
            ...newContatoPayload,
          });
        }
      } else {
        const { data: fbIns } = await supabase
          .from("cadastros")
          .insert({
            tenant_id: fallbackTenantId,
            nome: FALLBACK_CONTATO_TAG,
            descricao: JSON.stringify(newContatoPayload),
          })
          .select("id")
          .maybeSingle();
        if (fbIns?.id) {
          added.push({
            id: `fb_${fbIns.id}`,
            ...newContatoPayload,
          });
        }
      }
    }

    return [...added, ...existingContatos];
  } catch {
    return existingContatos;
  }
}

function parseMovimentoAnexos(raw: unknown): CrmMovimentoAnexo[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string" && raw.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  return list
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item, idx) => ({
      id: String(item.id || `anexo_${idx}`),
      nome: String(item.nome || "documento"),
      tipo: String(item.tipo || "application/octet-stream"),
      tamanho: Number(item.tamanho) || 0,
      storage_path: item.storage_path ? String(item.storage_path) : undefined,
      url: String(item.url || ""),
    }))
    .filter((a) => !!a.url);
}

async function readMovimentos(): Promise<{
  nativeTable: boolean;
  items: CrmMovimento[];
}> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("crm_movimentos")
    .select("*")
    .order("data_movimento", { ascending: false })
    .order("created_at", { ascending: false });

  if (!error) {
    // Migrar automaticamente eventuais movimentos gravados na tabela de contingência
    try {
      const { data: fbRows } = await supabase
        .from("cadastros")
        .select("id, descricao, created_at")
        .eq("nome", FALLBACK_MOVIMENTO_TAG)
        .order("id", { ascending: true });

      if (Array.isArray(fbRows) && fbRows.length > 0) {
        for (const fb of fbRows) {
          try {
            const p = JSON.parse(String(fb.descricao || "{}"));
            const tipo = MOVIMENTO_TIPOS_VALIDOS.includes(p.tipo)
              ? (p.tipo as CrmMovimentoTipo)
              : "anotacao";
            const { data: ins } = await supabase
              .from("crm_movimentos")
              .insert({
                tipo,
                data_movimento: String(p.data_movimento || new Date().toISOString().slice(0, 10)),
                hora_movimento: String(p.hora_movimento || ""),
                titulo: String(p.titulo || ""),
                descricao: String(p.descricao || ""),
                contato_id: String(p.contato_id || ""),
                contato_nome: String(p.contato_nome || ""),
                empresa_nome: String(p.empresa_nome || ""),
                oportunidade_id: String(p.oportunidade_id || ""),
                oportunidade_nome: String(p.oportunidade_nome || ""),
                anexos: parseMovimentoAnexos(p.anexos),
                criado_por: String(p.criado_por || ""),
                created_at: p.created_at || fb.created_at,
              })
              .select("*")
              .single();
            if (ins) {
              (data as Record<string, unknown>[]).unshift(ins);
            }
            await supabase.from("cadastros").delete().eq("id", fb.id);
          } catch {
            // ignore malformed fallback row
          }
        }
      }
    } catch {
      // ignore fallback check errors
    }

    const items: CrmMovimento[] = (data || []).map((r: Record<string, unknown>) => ({
      id: r.id as number | string,
      tipo: MOVIMENTO_TIPOS_VALIDOS.includes(r.tipo as CrmMovimentoTipo)
        ? (r.tipo as CrmMovimentoTipo)
        : "anotacao",
      data_movimento: String(r.data_movimento || "").slice(0, 10),
      hora_movimento: String(r.hora_movimento || ""),
      titulo: String(r.titulo || ""),
      descricao: String(r.descricao || ""),
      contato_id: String(r.contato_id || ""),
      contato_nome: String(r.contato_nome || ""),
      empresa_nome: String(r.empresa_nome || ""),
      oportunidade_id: String(r.oportunidade_id || ""),
      oportunidade_nome: String(r.oportunidade_nome || ""),
      anexos: parseMovimentoAnexos(r.anexos),
      criado_por: String(r.criado_por || ""),
      created_at: String(r.created_at || new Date().toISOString()),
      updated_at: r.updated_at ? String(r.updated_at) : undefined,
    }));
    return { nativeTable: true, items };
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const { data: fbData } = await supabase
    .from("cadastros")
    .select("id, descricao, created_at")
    .eq("nome", FALLBACK_MOVIMENTO_TAG)
    .order("created_at", { ascending: false });

  const items: CrmMovimento[] = [];
  for (const row of fbData || []) {
    try {
      const p = JSON.parse(String(row.descricao || "{}"));
      items.push({
        id: `fb_${row.id}`,
        tipo: MOVIMENTO_TIPOS_VALIDOS.includes(p.tipo)
          ? (p.tipo as CrmMovimentoTipo)
          : "anotacao",
        data_movimento: String(p.data_movimento || "").slice(0, 10),
        hora_movimento: String(p.hora_movimento || ""),
        titulo: String(p.titulo || ""),
        descricao: String(p.descricao || ""),
        contato_id: String(p.contato_id || ""),
        contato_nome: String(p.contato_nome || ""),
        empresa_nome: String(p.empresa_nome || ""),
        oportunidade_id: String(p.oportunidade_id || ""),
        oportunidade_nome: String(p.oportunidade_nome || ""),
        anexos: parseMovimentoAnexos(p.anexos),
        criado_por: String(p.criado_por || ""),
        created_at: String(p.created_at || row.created_at || new Date().toISOString()),
        updated_at: p.updated_at ? String(p.updated_at) : undefined,
      });
    } catch {
      // ignore
    }
  }

  items.sort((a, b) => {
    const cmp = b.data_movimento.localeCompare(a.data_movimento);
    if (cmp !== 0) return cmp;
    return b.created_at.localeCompare(a.created_at);
  });

  return { nativeTable: false, items };
}

function requireCrmAdmin(req: NextRequest) {
  const token = req.cookies.get(CRM_SESSION_COOKIE)?.value;
  const check = verifyCrmToken(token);
  if (!check.valid || !check.payload?.user) {
    return null;
  }
  return check.payload.user;
}

export async function GET(req: NextRequest) {
  const adminUser = requireCrmAdmin(req);
  if (!adminUser) {
    return NextResponse.json(
      { error: "Sessão CRM não autenticada." },
      { status: 401 }
    );
  }

  try {
    const [contatosRes, oportunidadesRes, empresasRes, movimentosRes] = await Promise.all([
      readContatos(),
      readOportunidades(),
      readEmpresasCrm(),
      readMovimentos(),
    ]);

    const syncedContatos = await syncCampanhaLeadsIntoCrm(
      contatosRes.items,
      contatosRes.nativeTable
    );

    const empresasSet = new Set<string>();
    for (const empObj of empresasRes.items) {
      const label = (empObj.nome_fantasia || empObj.razao_social || "").trim();
      if (label) empresasSet.add(label);
    }
    for (const c of syncedContatos) {
      const emp = c.empresa.trim();
      if (emp && emp.toLowerCase() !== "campanhadiagnostico") {
        empresasSet.add(emp);
      }
    }
    const empresasCadastradas = Array.from(empresasSet).sort((a, b) =>
      a.localeCompare(b, "pt-BR")
    );

    const maxNum = oportunidadesRes.items.reduce(
      (acc, op) => Math.max(acc, Number(op.numero) || 0),
      0
    );

    return NextResponse.json({
      success: true,
      nativeTablesReady:
        contatosRes.nativeTable &&
        oportunidadesRes.nativeTable &&
        empresasRes.nativeTable,
      contatosTableReady: contatosRes.nativeTable,
      oportunidadesTableReady: oportunidadesRes.nativeTable,
      empresasTableReady: empresasRes.nativeTable,
      movimentosTableReady: movimentosRes.nativeTable,
      contatos: syncedContatos,
      oportunidades: oportunidadesRes.items,
      empresas: empresasRes.items,
      movimentos: movimentosRes.items,
      empresasCadastradas,
      proximoNumeroOportunidade: maxNum + 1,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erro ao carregar dados do CRM.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const adminUser = requireCrmAdmin(req);
  if (!adminUser) {
    return NextResponse.json(
      { error: "Sessão CRM não autenticada." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const entity = String(body.entity || "contato").toLowerCase();
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    if (entity === "contato") {
      const id = body.id;
      const nome = String(body.nome || "").trim();
      const sobrenome = String(body.sobrenome || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const celular = String(body.celular || "").trim();
      const cargo_funcao = String(body.cargo_funcao || "").trim();
      const empresa = String(body.empresa || "").trim();
      const linkedin = String(body.linkedin || "").trim();
      const foto_url = String(body.foto_url || "").trim();
      const origem_contato =
        String(body.origem_contato || "Cadastro Geral").trim() ||
        "Cadastro Geral";

      if (!nome) {
        return NextResponse.json(
          { success: false, error: "O campo Nome é obrigatório." },
          { status: 400 }
        );
      }

      const payload = {
        nome,
        sobrenome,
        email,
        celular,
        cargo_funcao,
        empresa,
        linkedin,
        foto_url,
        origem_contato,
        updated_at: nowIso,
      };

      const isFallbackId = String(id || "").startsWith("fb_");

      if (id && !isFallbackId) {
        let { data, error } = await supabase
          .from("contatos")
          .update(payload)
          .eq("id", id)
          .select("*")
          .single();

        // Se as novas colunas linkedin/foto_url ainda não existirem na tabela, tenta sem elas
        if (error && String(error.message || "").toLowerCase().includes("column")) {
          const { linkedin: _l, foto_url: _f, ...legacyPayload } = payload;
          const retry = await supabase
            .from("contatos")
            .update(legacyPayload)
            .eq("id", id)
            .select("*")
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (!error && data) {
          return NextResponse.json({ success: true, contato: data });
        }
        if (error && !isMissingTableError(error)) {
          return NextResponse.json(
            { success: false, error: error.message },
            { status: 400 }
          );
        }
      } else if (!id) {
        let { data, error } = await supabase
          .from("contatos")
          .insert({ ...payload, created_at: nowIso })
          .select("*")
          .single();

        if (error && String(error.message || "").toLowerCase().includes("column")) {
          const { linkedin: _l, foto_url: _f, ...legacyPayload } = payload;
          const retry = await supabase
            .from("contatos")
            .insert({ ...legacyPayload, created_at: nowIso })
            .select("*")
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (!error && data) {
          return NextResponse.json({ success: true, contato: data });
        }
        if (error && !isMissingTableError(error)) {
          return NextResponse.json(
            { success: false, error: error.message },
            { status: 400 }
          );
        }
      }

      // Contingência em public.cadastros
      const fbTenant = await resolveFallbackTenantId();
      if (isFallbackId) {
        const rawId = Number(String(id).replace("fb_", ""));
        const { data: existing } = await supabase
          .from("cadastros")
          .select("descricao, created_at")
          .eq("id", rawId)
          .maybeSingle();
        let oldCreated = nowIso;
        try {
          oldCreated =
            JSON.parse(String(existing?.descricao || "{}")).created_at ||
            existing?.created_at ||
            nowIso;
        } catch {
          // ignore
        }
        const descJson = { ...payload, created_at: oldCreated };
        await supabase
          .from("cadastros")
          .update({ descricao: JSON.stringify(descJson) })
          .eq("id", rawId);
        return NextResponse.json({
          success: true,
          contato: { id, ...descJson },
        });
      }

      const descJson = { ...payload, created_at: nowIso };
      const { data: fbCreated, error: fbErr } = await supabase
        .from("cadastros")
        .insert({
          tenant_id: fbTenant,
          nome: FALLBACK_CONTATO_TAG,
          descricao: JSON.stringify(descJson),
        })
        .select("id")
        .single();

      if (fbErr) {
        return NextResponse.json(
          { success: false, error: fbErr.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        contato: { id: `fb_${fbCreated.id}`, ...descJson },
      });
    }

    if (entity === "contatos_lote") {
      const lista = Array.isArray(body.contatos) ? body.contatos : [];
      if (lista.length === 0) {
        return NextResponse.json(
          { success: false, error: "Nenhum contato encontrado para importação." },
          { status: 400 }
        );
      }

      const existingRes = await readContatos();
      const existingEmails = new Set(
        existingRes.items
          .map((c) => c.email.trim().toLowerCase())
          .filter(Boolean)
      );

      let importados = 0;
      let ignoradosDuplicados = 0;
      let invalidos = 0;
      const fbTenant = existingRes.nativeTable
        ? ""
        : await resolveFallbackTenantId();

      for (const raw of lista) {
        const nome = String(raw?.nome || "").trim();
        if (!nome) {
          invalidos++;
          continue;
        }
        const email = String(raw?.email || "").trim().toLowerCase();
        if (email && existingEmails.has(email)) {
          ignoradosDuplicados++;
          continue;
        }
        if (email) existingEmails.add(email);

        const rowPayload = {
          nome,
          sobrenome: String(raw?.sobrenome || "").trim(),
          email,
          celular: String(raw?.celular || "").trim(),
          cargo_funcao: String(raw?.cargo_funcao || "").trim(),
          empresa: String(raw?.empresa || "").trim(),
          linkedin: String(raw?.linkedin || "").trim(),
          foto_url: String(raw?.foto_url || "").trim(),
          origem_contato:
            String(raw?.origem_contato || "Importação Excel").trim() ||
            "Importação Excel",
          created_at: nowIso,
          updated_at: nowIso,
        };

        if (existingRes.nativeTable) {
          let { error } = await supabase.from("contatos").insert(rowPayload);
          if (error && String(error.message || "").toLowerCase().includes("column")) {
            const { linkedin: _l, foto_url: _f, ...legacyRow } = rowPayload;
            const retry = await supabase.from("contatos").insert(legacyRow);
            error = retry.error;
          }
          if (!error) importados++;
        } else {
          const { error } = await supabase.from("cadastros").insert({
            tenant_id: fbTenant,
            nome: FALLBACK_CONTATO_TAG,
            descricao: JSON.stringify(rowPayload),
          });
          if (!error) importados++;
        }
      }

      return NextResponse.json({
        success: true,
        importados,
        ignoradosDuplicados,
        invalidos,
      });
    }

    if (entity === "oportunidade") {
      const id = body.id;
      const empresa = String(body.empresa || "").trim();
      const nome_oportunidade = String(body.nome_oportunidade || "").trim();
      const rawStatus = String(body.status_atual || "Nutrição").trim();
      const status_atual: OportunidadeStatus = STATUS_VALIDOS.includes(
        rawStatus as OportunidadeStatus
      )
        ? (rawStatus as OportunidadeStatus)
        : "Nutrição";

      const rawFech = String(body.status_fechamento || "Em andamento").trim();
      const status_fechamento: FechamentoResultado = FECHAMENTO_VALIDOS.includes(
        rawFech as FechamentoResultado
      )
        ? (rawFech as FechamentoResultado)
        : "Em andamento";

      const valor_consultoria = parseMoney(body.valor_consultoria);
      const valor_mensal = parseMoney(body.valor_mensal);

      if (!empresa) {
        return NextResponse.json(
          {
            success: false,
            error: "Selecione uma empresa cadastrada para a oportunidade.",
          },
          { status: 400 }
        );
      }
      if (!nome_oportunidade) {
        return NextResponse.json(
          {
            success: false,
            error: "Informe o nome da oportunidade.",
          },
          { status: 400 }
        );
      }

      const currentOps = await readOportunidades();
      const nextNumero =
        currentOps.items.reduce(
          (acc, op) => Math.max(acc, Number(op.numero) || 0),
          0
        ) + 1;

      const isFallbackId = String(id || "").startsWith("fb_");

      if (id && !isFallbackId && currentOps.nativeTable) {
        const updatePayload = {
          empresa,
          nome_oportunidade,
          status_atual,
          status_fechamento,
          valor_consultoria,
          valor_mensal,
          updated_at: nowIso,
        };
        const { data, error } = await supabase
          .from("oportunidades")
          .update(updatePayload)
          .eq("id", id)
          .select("*")
          .single();

        if (error) {
          return NextResponse.json(
            { success: false, error: error.message },
            { status: 400 }
          );
        }
        return NextResponse.json({ success: true, oportunidade: data });
      }

      if (!id && currentOps.nativeTable) {
        const insertPayload = {
          numero: nextNumero,
          empresa,
          nome_oportunidade,
          status_atual,
          status_fechamento,
          valor_consultoria,
          valor_mensal,
          created_at: nowIso,
          updated_at: nowIso,
        };
        const { data, error } = await supabase
          .from("oportunidades")
          .insert(insertPayload)
          .select("*")
          .single();

        if (error) {
          return NextResponse.json(
            { success: false, error: error.message },
            { status: 400 }
          );
        }
        return NextResponse.json({ success: true, oportunidade: data });
      }

      // Contingência em public.cadastros
      const fbTenant = await resolveFallbackTenantId();
      if (isFallbackId) {
        const rawId = Number(String(id).replace("fb_", ""));
        const existingOp = currentOps.items.find((o) => String(o.id) === String(id));
        const descJson = {
          numero: existingOp?.numero || nextNumero,
          empresa,
          nome_oportunidade,
          status_atual,
          status_fechamento,
          valor_consultoria,
          valor_mensal,
          created_at: existingOp?.created_at || nowIso,
          updated_at: nowIso,
        };
        await supabase
          .from("cadastros")
          .update({ descricao: JSON.stringify(descJson) })
          .eq("id", rawId);
        return NextResponse.json({
          success: true,
          oportunidade: { id, ...descJson },
        });
      }

      const descJson = {
        numero: nextNumero,
        empresa,
        nome_oportunidade,
        status_atual,
        status_fechamento,
        valor_consultoria,
        valor_mensal,
        created_at: nowIso,
        updated_at: nowIso,
      };
      const { data: fbCreated, error: fbErr } = await supabase
        .from("cadastros")
        .insert({
          tenant_id: fbTenant,
          nome: FALLBACK_OPORTUNIDADE_TAG,
          descricao: JSON.stringify(descJson),
        })
        .select("id")
        .single();

      if (fbErr) {
        return NextResponse.json(
          { success: false, error: fbErr.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        oportunidade: { id: `fb_${fbCreated.id}`, ...descJson },
      });
    }

    if (entity === "empresa") {
      const id = body.id;
      const cnpj = String(body.cnpj || "").trim();
      const razao_social = String(body.razao_social || "").trim();
      const nome_fantasia = String(body.nome_fantasia || "").trim();
      const situacao_cadastral = String(body.situacao_cadastral || "").trim();
      const porte = String(body.porte || "").trim();
      const atividade_principal = String(body.atividade_principal || "").trim();
      const cnae = String(body.cnae || "").trim();
      const site = String(body.site || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const telefone = String(body.telefone || "").trim();
      const logradouro = String(body.logradouro || "").trim();
      const numero = String(body.numero || "").trim();
      const complemento = String(body.complemento || "").trim();
      const bairro = String(body.bairro || "").trim();
      const municipio = String(body.municipio || "").trim();
      const uf = String(body.uf || "").trim().toUpperCase();
      const cep = String(body.cep || "").trim();
      const data_abertura = String(body.data_abertura || "").trim();
      const capital_social = parseMoney(body.capital_social);
      const num_colaboradores = parseOptionalInt(body.num_colaboradores);
      const faixa_colaboradores = String(body.faixa_colaboradores || "").trim();
      const faturamento_anual = parseMoney(body.faturamento_anual);
      const contatos_ids = normalizeContatosIds(body.contatos_ids);

      if (!razao_social && !nome_fantasia) {
        return NextResponse.json(
          {
            success: false,
            error: "Informe a Razão Social ou Nome Fantasia da empresa.",
          },
          { status: 400 }
        );
      }

      const payload = {
        cnpj,
        razao_social: razao_social || nome_fantasia,
        nome_fantasia,
        situacao_cadastral,
        porte,
        atividade_principal,
        cnae,
        site,
        email,
        telefone,
        logradouro,
        numero,
        complemento,
        bairro,
        municipio,
        uf,
        cep,
        data_abertura,
        capital_social,
        num_colaboradores,
        faixa_colaboradores,
        faturamento_anual,
        contatos_ids,
        updated_at: nowIso,
      };

      const tableName = await resolveEmpresasCrmTableName();
      const isFallbackId = String(id || "").startsWith("fb_");

      if (tableName && id && !isFallbackId) {
        let { data, error } = await supabase
          .from(tableName)
          .update(payload)
          .eq("id", id)
          .select("*")
          .single();
        if (error && String(error.message || "").toLowerCase().includes("column")) {
          const {
            cnae: _c,
            site: _s,
            num_colaboradores: _nc,
            faixa_colaboradores: _fc,
            faturamento_anual: _fa,
            ...legacyPayload
          } = payload;
          const retry = await supabase
            .from(tableName)
            .update(legacyPayload)
            .eq("id", id)
            .select("*")
            .single();
          data = retry.data;
          error = retry.error;
        }
        if (error) {
          return NextResponse.json(
            { success: false, error: error.message },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          empresa: mapEmpresaRow(data as Record<string, unknown>),
        });
      }

      if (tableName && !id) {
        let { data, error } = await supabase
          .from(tableName)
          .insert({ ...payload, created_at: nowIso })
          .select("*")
          .single();
        if (error && String(error.message || "").toLowerCase().includes("column")) {
          const {
            cnae: _c,
            site: _s,
            num_colaboradores: _nc,
            faixa_colaboradores: _fc,
            faturamento_anual: _fa,
            ...legacyPayload
          } = payload;
          const retry = await supabase
            .from(tableName)
            .insert({ ...legacyPayload, created_at: nowIso })
            .select("*")
            .single();
          data = retry.data;
          error = retry.error;
        }
        if (error) {
          return NextResponse.json(
            { success: false, error: error.message },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          empresa: mapEmpresaRow(data as Record<string, unknown>),
        });
      }

      // Contingência em public.cadastros
      const fbTenant = await resolveFallbackTenantId();
      if (isFallbackId) {
        const rawId = Number(String(id).replace("fb_", ""));
        const { data: existing } = await supabase
          .from("cadastros")
          .select("descricao, created_at")
          .eq("id", rawId)
          .maybeSingle();
        let oldCreated = nowIso;
        try {
          oldCreated =
            JSON.parse(String(existing?.descricao || "{}")).created_at ||
            existing?.created_at ||
            nowIso;
        } catch {
          // ignore
        }
        const descJson = { ...payload, created_at: oldCreated };
        await supabase
          .from("cadastros")
          .update({ descricao: JSON.stringify(descJson) })
          .eq("id", rawId);
        return NextResponse.json({
          success: true,
          empresa: mapEmpresaRow(descJson, String(id)),
        });
      }

      const descJson = { ...payload, created_at: nowIso };
      const { data: fbCreated, error: fbErr } = await supabase
        .from("cadastros")
        .insert({
          tenant_id: fbTenant,
          nome: FALLBACK_EMPRESA_TAG,
          descricao: JSON.stringify(descJson),
        })
        .select("id")
        .single();

      if (fbErr) {
        return NextResponse.json(
          { success: false, error: fbErr.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        empresa: mapEmpresaRow(descJson, `fb_${fbCreated.id}`),
      });
    }

    if (entity === "empresas_lote") {
      const lista = Array.isArray(body.empresas) ? body.empresas : [];
      if (lista.length === 0) {
        return NextResponse.json(
          { success: false, error: "Nenhuma empresa encontrada para importação." },
          { status: 400 }
        );
      }

      const existingRes = await readEmpresasCrm();
      const existingCnpjs = new Set(
        existingRes.items
          .map((e) => e.cnpj.replace(/\D/g, ""))
          .filter(Boolean)
      );
      const existingNames = new Set(
        existingRes.items
          .map((e) => (e.razao_social || e.nome_fantasia).trim().toLowerCase())
          .filter(Boolean)
      );

      const toInsert: Record<string, unknown>[] = [];
      let ignoradasDuplicadas = 0;
      let invalidas = 0;

      for (const raw of lista) {
        const razao_social = String(raw?.razao_social || raw?.nome_fantasia || "").trim();
        const nome_fantasia = String(raw?.nome_fantasia || "").trim();
        if (!razao_social || razao_social === "#ERROR!") {
          if (!nome_fantasia) {
            invalidas++;
            continue;
          }
        }
        const finalRazao =
          razao_social && razao_social !== "#ERROR!" ? razao_social : nome_fantasia;
        const cnpj = String(raw?.cnpj || "").trim();
        const cnpjDigits = cnpj.replace(/\D/g, "");
        const nameKey = finalRazao.toLowerCase();

        if (cnpjDigits && existingCnpjs.has(cnpjDigits)) {
          ignoradasDuplicadas++;
          continue;
        }
        if (!cnpjDigits && existingNames.has(nameKey)) {
          ignoradasDuplicadas++;
          continue;
        }
        if (cnpjDigits) existingCnpjs.add(cnpjDigits);
        existingNames.add(nameKey);

        toInsert.push({
          cnpj,
          razao_social: finalRazao,
          nome_fantasia: nome_fantasia || finalRazao,
          situacao_cadastral: String(raw?.situacao_cadastral || "").trim(),
          porte: String(raw?.porte || "").trim(),
          atividade_principal: String(raw?.atividade_principal || "").trim(),
          cnae: String(raw?.cnae || "").trim(),
          site: String(raw?.site || "").trim(),
          email: String(raw?.email || "").trim().toLowerCase(),
          telefone: String(raw?.telefone || "").trim(),
          logradouro: String(raw?.logradouro || "").trim(),
          numero: String(raw?.numero || "").trim(),
          complemento: String(raw?.complemento || "").trim(),
          bairro: String(raw?.bairro || "").trim(),
          municipio: String(raw?.municipio || "").trim(),
          uf: String(raw?.uf || "").trim().toUpperCase(),
          cep: String(raw?.cep || "").trim(),
          data_abertura: String(raw?.data_abertura || "").trim(),
          capital_social: parseMoney(raw?.capital_social),
          num_colaboradores: parseOptionalInt(raw?.num_colaboradores),
          faixa_colaboradores: String(raw?.faixa_colaboradores || "").trim(),
          faturamento_anual: parseMoney(raw?.faturamento_anual),
          contatos_ids: [],
          created_at: nowIso,
          updated_at: nowIso,
        });
      }

      let importadas = 0;
      const chunkSize = 200;

      if (existingRes.tableName) {
        for (let i = 0; i < toInsert.length; i += chunkSize) {
          const chunk = toInsert.slice(i, i + chunkSize);
          let { error } = await supabase.from(existingRes.tableName).insert(chunk);
          if (error && String(error.message || "").toLowerCase().includes("column")) {
            const legacyChunk = chunk.map((r) => {
              const {
                cnae: _c,
                site: _s,
                num_colaboradores: _nc,
                faixa_colaboradores: _fc,
                faturamento_anual: _fa,
                ...rest
              } = r;
              return rest;
            });
            const retry = await supabase
              .from(existingRes.tableName)
              .insert(legacyChunk);
            error = retry.error;
          }
          if (!error) importadas += chunk.length;
        }
      } else {
        const fbTenant = await resolveFallbackTenantId();
        for (let i = 0; i < toInsert.length; i += chunkSize) {
          const chunk = toInsert.slice(i, i + chunkSize).map((r) => ({
            tenant_id: fbTenant,
            nome: FALLBACK_EMPRESA_TAG,
            descricao: JSON.stringify(r),
          }));
          const { error } = await supabase.from("cadastros").insert(chunk);
          if (!error) importadas += chunk.length;
        }
      }

      return NextResponse.json({
        success: true,
        importadas,
        ignoradasDuplicadas,
        invalidas,
      });
    }

    if (entity === "associar_contatos") {
      const empresaId = body.empresa_id;
      const contatoIds = normalizeContatosIds(body.contato_ids);
      const empresaNome = String(body.empresa_nome || "").trim();

      if (!empresaId) {
        return NextResponse.json(
          { success: false, error: "ID da empresa obrigatório." },
          { status: 400 }
        );
      }

      const tableName = await resolveEmpresasCrmTableName();
      const isFallbackEmp = String(empresaId).startsWith("fb_");

      if (tableName && !isFallbackEmp) {
        const { error } = await supabase
          .from(tableName)
          .update({ contatos_ids: contatoIds, updated_at: nowIso })
          .eq("id", empresaId);
        if (error) {
          return NextResponse.json(
            { success: false, error: error.message },
            { status: 400 }
          );
        }
      } else if (isFallbackEmp) {
        const rawId = Number(String(empresaId).replace("fb_", ""));
        const { data: existing } = await supabase
          .from("cadastros")
          .select("descricao")
          .eq("id", rawId)
          .maybeSingle();
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(String(existing?.descricao || "{}"));
        } catch {
          parsed = {};
        }
        parsed.contatos_ids = contatoIds;
        parsed.updated_at = nowIso;
        await supabase
          .from("cadastros")
          .update({ descricao: JSON.stringify(parsed) })
          .eq("id", rawId);
      }

      // Atualiza também o campo `empresa` dos contatos associados para manter tudo sincronizado
      if (empresaNome && contatoIds.length > 0) {
        for (const cid of contatoIds) {
          if (cid.startsWith("fb_")) {
            const rawCid = Number(cid.replace("fb_", ""));
            const { data: ex } = await supabase
              .from("cadastros")
              .select("descricao")
              .eq("id", rawCid)
              .maybeSingle();
            if (ex?.descricao) {
              try {
                const p = JSON.parse(String(ex.descricao));
                p.empresa = empresaNome;
                p.updated_at = nowIso;
                await supabase
                  .from("cadastros")
                  .update({ descricao: JSON.stringify(p) })
                  .eq("id", rawCid);
              } catch {
                // ignore
              }
            }
          } else {
            await supabase
              .from("contatos")
              .update({ empresa: empresaNome, updated_at: nowIso })
              .eq("id", cid);
          }
        }
      }

      return NextResponse.json({
        success: true,
        empresa_id: empresaId,
        contatos_ids: contatoIds,
      });
    }

    if (entity === "merge") {
      const target = String(body.target || "").toLowerCase();
      const masterId = body.master_id;
      const duplicateIds: (string | number)[] = Array.isArray(body.duplicate_ids)
        ? body.duplicate_ids.filter(
            (id: unknown) =>
              id !== null &&
              id !== undefined &&
              String(id).trim() !== "" &&
              String(id) !== String(masterId)
          )
        : [];
      const mergedData =
        body.merged_data && typeof body.merged_data === "object"
          ? (body.merged_data as Record<string, unknown>)
          : {};

      if (!masterId || duplicateIds.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Informe o registro principal (master_id) e ao menos um registro duplicado para mesclar.",
          },
          { status: 400 }
        );
      }

      if (target === "empresa") {
        const tableName = await resolveEmpresasCrmTableName();
        if (!tableName) {
          return NextResponse.json(
            { success: false, error: "Tabela empresas_CRM não encontrada." },
            { status: 400 }
          );
        }

        const contatosUnificados = normalizeContatosIds(mergedData.contatos_ids);
        const updatePayload: Record<string, unknown> = {
          cnpj: String(mergedData.cnpj ?? "").trim(),
          razao_social: String(mergedData.razao_social ?? "").trim(),
          nome_fantasia: String(mergedData.nome_fantasia ?? "").trim(),
          situacao_cadastral: String(mergedData.situacao_cadastral ?? "").trim(),
          porte: String(mergedData.porte ?? "").trim(),
          atividade_principal: String(mergedData.atividade_principal ?? "").trim(),
          cnae: String(mergedData.cnae ?? "").trim(),
          site: String(mergedData.site ?? "").trim(),
          email: String(mergedData.email ?? "").trim().toLowerCase(),
          telefone: String(mergedData.telefone ?? "").trim(),
          logradouro: String(mergedData.logradouro ?? "").trim(),
          numero: String(mergedData.numero ?? "").trim(),
          complemento: String(mergedData.complemento ?? "").trim(),
          bairro: String(mergedData.bairro ?? "").trim(),
          municipio: String(mergedData.municipio ?? "").trim(),
          uf: String(mergedData.uf ?? "").trim().toUpperCase(),
          cep: String(mergedData.cep ?? "").trim(),
          data_abertura: String(mergedData.data_abertura ?? "").trim(),
          capital_social: parseMoney(mergedData.capital_social),
          num_colaboradores:
            mergedData.num_colaboradores !== null &&
            mergedData.num_colaboradores !== undefined &&
            String(mergedData.num_colaboradores).trim() !== ""
              ? Number(mergedData.num_colaboradores) || null
              : null,
          faixa_colaboradores: String(mergedData.faixa_colaboradores ?? "").trim(),
          faturamento_anual: parseMoney(mergedData.faturamento_anual),
          contatos_ids: contatosUnificados,
          updated_at: nowIso,
        };

        const { error: updErr } = await supabase
          .from(tableName)
          .update(updatePayload)
          .eq("id", masterId);
        if (updErr) {
          return NextResponse.json(
            { success: false, error: updErr.message },
            { status: 400 }
          );
        }

        const { error: delErr } = await supabase
          .from(tableName)
          .delete()
          .in("id", duplicateIds);
        if (delErr) {
          return NextResponse.json(
            { success: false, error: delErr.message },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          target: "empresa",
          master_id: masterId,
          removed_count: duplicateIds.length,
        });
      }

      if (target === "contato") {
        const updatePayload: Record<string, unknown> = {
          nome: String(mergedData.nome ?? "").trim() || "Contato",
          sobrenome: String(mergedData.sobrenome ?? "").trim(),
          email: String(mergedData.email ?? "").trim().toLowerCase(),
          celular: String(mergedData.celular ?? "").trim(),
          cargo_funcao: String(mergedData.cargo_funcao ?? "").trim(),
          empresa: String(mergedData.empresa ?? "").trim(),
          linkedin: String(mergedData.linkedin ?? "").trim(),
          foto_url: String(mergedData.foto_url ?? "").trim(),
          origem_contato:
            String(mergedData.origem_contato ?? "").trim() || "Cadastro Geral",
          updated_at: nowIso,
        };

        const { error: updErr } = await supabase
          .from("contatos")
          .update(updatePayload)
          .eq("id", masterId);
        if (updErr) {
          return NextResponse.json(
            { success: false, error: updErr.message },
            { status: 400 }
          );
        }

        // Reapontar referências em empresas_CRM.contatos_ids dos duplicados para o masterId
        try {
          const tableName = await resolveEmpresasCrmTableName();
          if (tableName) {
            const dupSet = new Set(duplicateIds.map((x) => String(x)));
            const masterStr = String(masterId);
            const { data: empsWithContacts } = await supabase
              .from(tableName)
              .select("id, contatos_ids")
              .neq("contatos_ids", "[]");

            for (const emp of empsWithContacts || []) {
              const ids = normalizeContatosIds(emp.contatos_ids);
              const hasDup = ids.some((cid) => dupSet.has(cid));
              if (!hasDup) continue;
              const nextIds = Array.from(
                new Set(ids.map((cid) => (dupSet.has(cid) ? masterStr : cid)))
              );
              await supabase
                .from(tableName)
                .update({ contatos_ids: nextIds, updated_at: nowIso })
                .eq("id", emp.id);
            }
          }
        } catch {
          // ignore non-critical sync errors
        }

        const { error: delErr } = await supabase
          .from("contatos")
          .delete()
          .in("id", duplicateIds);
        if (delErr) {
          return NextResponse.json(
            { success: false, error: delErr.message },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          target: "contato",
          master_id: masterId,
          removed_count: duplicateIds.length,
        });
      }

      if (target === "oportunidade") {
        const st = STATUS_VALIDOS.includes(
          String(mergedData.status_atual) as OportunidadeStatus
        )
          ? String(mergedData.status_atual)
          : "Nutrição";
        const fech = FECHAMENTO_VALIDOS.includes(
          String(mergedData.status_fechamento) as FechamentoResultado
        )
          ? String(mergedData.status_fechamento)
          : "Em andamento";

        const updatePayload: Record<string, unknown> = {
          empresa: String(mergedData.empresa ?? "").trim(),
          nome_oportunidade: String(mergedData.nome_oportunidade ?? "").trim(),
          status_atual: st,
          status_fechamento: fech,
          valor_consultoria: parseMoney(mergedData.valor_consultoria),
          valor_mensal: parseMoney(mergedData.valor_mensal),
          updated_at: nowIso,
        };

        const { error: updErr } = await supabase
          .from("oportunidades")
          .update(updatePayload)
          .eq("id", masterId);
        if (updErr) {
          return NextResponse.json(
            { success: false, error: updErr.message },
            { status: 400 }
          );
        }

        const { error: delErr } = await supabase
          .from("oportunidades")
          .delete()
          .in("id", duplicateIds);
        if (delErr) {
          return NextResponse.json(
            { success: false, error: delErr.message },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          target: "oportunidade",
          master_id: masterId,
          removed_count: duplicateIds.length,
        });
      }

      return NextResponse.json(
        { success: false, error: "Tipo de merge inválido." },
        { status: 400 }
      );
    }

    if (entity === "movimento") {
      const id = body.id ? String(body.id).trim() : "";
      const rawTipo = String(body.tipo || "").trim().toLowerCase() as CrmMovimentoTipo;
      const tipo: CrmMovimentoTipo = MOVIMENTO_TIPOS_VALIDOS.includes(rawTipo)
        ? rawTipo
        : "anotacao";
      const data_movimento = String(body.data_movimento || "").trim().slice(0, 10);
      const hora_movimento = String(body.hora_movimento || "").trim().slice(0, 5);
      const titulo = String(body.titulo || "").trim();
      const descricao = String(body.descricao || "").trim();
      const contato_id = String(body.contato_id || "").trim();
      const contato_nome = String(body.contato_nome || "").trim();
      const empresa_nome = String(body.empresa_nome || "").trim();
      const oportunidade_id = String(body.oportunidade_id || "").trim();
      const oportunidade_nome = String(body.oportunidade_nome || "").trim();
      const anexos = tipo === "anotacao" ? parseMovimentoAnexos(body.anexos) : [];
      const criado_por = String(
        body.criado_por || adminUser.nome_completo || adminUser.usuario || "CRM"
      ).trim();

      if (!/^\d{4}-\d{2}-\d{2}$/.test(data_movimento)) {
        return NextResponse.json(
          { success: false, error: "Informe uma data válida para o movimento." },
          { status: 400 }
        );
      }

      if (!contato_id) {
        return NextResponse.json(
          {
            success: false,
            error: "Cada movimento deve ser associado a pelo menos um contato.",
          },
          { status: 400 }
        );
      }

      const defaultTitle =
        tipo === "ligacao"
          ? `Ligação — ${contato_nome || "Contato"}`
          : tipo === "email"
          ? `E-mail — ${contato_nome || "Contato"}`
          : `Anotação — ${contato_nome || "Contato"}`;

      const payload = {
        tipo,
        data_movimento,
        hora_movimento,
        titulo: titulo || defaultTitle,
        descricao,
        contato_id,
        contato_nome,
        empresa_nome,
        oportunidade_id,
        oportunidade_nome,
        anexos,
        criado_por,
        updated_at: nowIso,
      };

      if (id) {
        if (id.startsWith("fb_")) {
          const rawId = Number(id.replace("fb_", ""));
          const { data: existingFb } = await supabase
            .from("cadastros")
            .select("descricao, created_at")
            .eq("id", rawId)
            .maybeSingle();
          let prevCreated = nowIso;
          try {
            const prev = JSON.parse(String(existingFb?.descricao || "{}"));
            if (prev.created_at) prevCreated = String(prev.created_at);
          } catch {
            // ignore
          }
          const fullPayload = { ...payload, created_at: prevCreated };
          const { error: updErr } = await supabase
            .from("cadastros")
            .update({ descricao: JSON.stringify(fullPayload) })
            .eq("id", rawId);
          if (updErr) {
            return NextResponse.json(
              { success: false, error: updErr.message },
              { status: 400 }
            );
          }
          return NextResponse.json({
            success: true,
            item: { id, ...fullPayload },
          });
        }

        const { data: updated, error: updErr } = await supabase
          .from("crm_movimentos")
          .update(payload)
          .eq("id", id)
          .select("*")
          .single();

        if (updErr) {
          return NextResponse.json(
            { success: false, error: updErr.message },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          item: {
            ...updated,
            anexos: parseMovimentoAnexos(updated.anexos),
          },
        });
      }

      // Criar novo movimento
      const { data: inserted, error: insErr } = await supabase
        .from("crm_movimentos")
        .insert({ ...payload, created_at: nowIso })
        .select("*")
        .single();

      if (!insErr && inserted) {
        return NextResponse.json({
          success: true,
          item: {
            ...inserted,
            anexos: parseMovimentoAnexos(inserted.anexos),
          },
        });
      }

      if (insErr && !isMissingTableError(insErr)) {
        return NextResponse.json(
          { success: false, error: insErr.message },
          { status: 400 }
        );
      }

      // Fallback transparente em public.cadastros
      const tenantId = await resolveFallbackTenantId();
      const fullPayload = { ...payload, created_at: nowIso };
      const { data: fbIns, error: fbErr } = await supabase
        .from("cadastros")
        .insert({
          tenant_id: tenantId,
          nome: FALLBACK_MOVIMENTO_TAG,
          descricao: JSON.stringify(fullPayload),
        })
        .select("id")
        .single();

      if (fbErr || !fbIns) {
        return NextResponse.json(
          {
            success: false,
            error: fbErr?.message || "Erro ao registrar movimento.",
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        item: {
          id: `fb_${fbIns.id}`,
          ...fullPayload,
        },
      });
    }

    return NextResponse.json(
      { success: false, error: "Entidade inválida." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Erro ao salvar no CRM.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const adminUser = requireCrmAdmin(req);
  if (!adminUser) {
    return NextResponse.json(
      { error: "Sessão CRM não autenticada." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const entity = String(searchParams.get("entity") || "contato").toLowerCase();
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: "ID obrigatório para exclusão." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    if (id.startsWith("fb_")) {
      const rawId = Number(id.replace("fb_", ""));
      await supabase.from("cadastros").delete().eq("id", rawId);
      return NextResponse.json({ success: true });
    }

    if (entity === "empresa") {
      const tableName = await resolveEmpresasCrmTableName();
      if (!tableName) {
        return NextResponse.json(
          { success: false, error: "Tabela empresas_CRM não encontrada." },
          { status: 400 }
        );
      }
      const { error } = await supabase.from(tableName).delete().eq("id", id);
      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        );
      }
      return NextResponse.json({ success: true });
    }

    if (entity === "movimento") {
      const { error } = await supabase.from("crm_movimentos").delete().eq("id", id);
      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        );
      }
      return NextResponse.json({ success: true });
    }

    const table = entity === "oportunidade" ? "oportunidades" : "contatos";
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Erro ao excluir registro.",
      },
      { status: 500 }
    );
  }
}
