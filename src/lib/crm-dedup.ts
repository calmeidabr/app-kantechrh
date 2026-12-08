import { extractDigits, normalizeText } from "@/lib/crm-search";
import type { CrmEmpresaItem } from "@/components/crm/crm-empresas-section";

export interface DedupContato {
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

export interface DedupOportunidade {
  id: number | string;
  numero: number;
  empresa: string;
  nome_oportunidade: string;
  status_atual: string;
  status_fechamento: string;
  valor_consultoria: number;
  valor_mensal: number;
  created_at: string;
  updated_at?: string;
}

export type EmpresaDupReason =
  | "cnpj_exato"
  | "nome_razao"
  | "raiz_cnpj"
  | "email_telefone";

export type ContatoDupReason = "email" | "celular" | "nome" | "linkedin";

export type OportunidadeDupReason = "empresa_nome" | "empresa";

export interface DuplicateGroup<T, R extends string> {
  key: string;
  reason: R;
  reasonLabel: string;
  matchValue: string;
  items: T[];
  suggestedMasterId: string;
}

/** Normaliza nome de empresa removendo pontuação e sufixos jurídicos comuns */
export function normalizeCompanyName(raw: string): string {
  const base = normalizeText(raw)
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(
      /\b(ltda|limitada|s\s*a|sa|eireli|me|epp|sociedade\s+anonima|cia|companhia|em\s+recuperacao\s+judicial|comercio|industria)\b/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
  return base.length >= 3 ? base : "";
}

function isPlausiblePhone(digits: string): boolean {
  if (digits.length < 8) return false;
  // Ignorar telefones claramente falsos (ex: 552100000000, 552199999999)
  const tail = digits.slice(-8);
  if (/^(\d)\1{6,}$/.test(tail)) return false;
  return true;
}

export function empresaCompletenessScore(e: CrmEmpresaItem): number {
  let score = 0;
  const textFields = [
    e.cnpj,
    e.razao_social,
    e.nome_fantasia,
    e.situacao_cadastral,
    e.porte,
    e.atividade_principal,
    e.cnae,
    e.site,
    e.email,
    e.telefone,
    e.logradouro,
    e.numero,
    e.bairro,
    e.municipio,
    e.uf,
    e.cep,
    e.data_abertura,
    e.faixa_colaboradores,
  ];
  for (const v of textFields) {
    if (v && String(v).trim()) score += 1;
  }
  if (e.capital_social && Number(e.capital_social) > 0) score += 1;
  if (e.num_colaboradores && Number(e.num_colaboradores) > 0) score += 1;
  if (e.faturamento_anual && Number(e.faturamento_anual) > 0) score += 1;
  if (Array.isArray(e.contatos_ids) && e.contatos_ids.length > 0) {
    score += 2 + e.contatos_ids.length;
  }
  return score;
}

export function contatoCompletenessScore(c: DedupContato): number {
  let score = 0;
  const fields = [
    c.nome,
    c.sobrenome,
    c.email,
    c.celular,
    c.cargo_funcao,
    c.empresa,
    c.linkedin,
    c.foto_url,
    c.origem_contato,
  ];
  for (const v of fields) {
    if (v && String(v).trim()) score += 1;
  }
  return score;
}

export function oportunidadeCompletenessScore(op: DedupOportunidade): number {
  let score = 0;
  if (op.empresa?.trim()) score += 1;
  if (op.nome_oportunidade?.trim()) score += 1;
  if (op.status_atual?.trim()) score += 1;
  if (op.valor_consultoria > 0) score += 2;
  if (op.valor_mensal > 0) score += 2;
  if (op.status_fechamento === "Ganho") score += 3;
  return score;
}

function dedupeById<T extends { id: number | string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of items) {
    const key = String(item.id);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

export function findDuplicateEmpresas(
  rawEmpresas: CrmEmpresaItem[]
): DuplicateGroup<CrmEmpresaItem, EmpresaDupReason>[] {
  const empresas = dedupeById(rawEmpresas);
  const groups: DuplicateGroup<CrmEmpresaItem, EmpresaDupReason>[] = [];
  const seenClusterSignature = new Set<string>();

  const pushBucket = (
    bucketMap: Map<string, { label: string; items: CrmEmpresaItem[] }>,
    reason: EmpresaDupReason,
    reasonLabel: string
  ) => {
    for (const [k, entry] of bucketMap.entries()) {
      if (entry.items.length < 2) continue;
      // Ordenar por completude (mais completo primeiro)
      const sorted = [...entry.items].sort(
        (a, b) => empresaCompletenessScore(b) - empresaCompletenessScore(a)
      );
      const sig = `${reason}:${sorted.map((x) => String(x.id)).sort().join(",")}`;
      const pairSig = sorted.map((x) => String(x.id)).sort().join(",");
      if (seenClusterSignature.has(pairSig)) continue;
      seenClusterSignature.add(pairSig);

      groups.push({
        key: sig,
        reason,
        reasonLabel,
        matchValue: entry.label || k,
        items: sorted,
        suggestedMasterId: String(sorted[0].id),
      });
    }
  };

  // 1. CNPJ idêntico (prioridade máxima)
  const byCnpj = new Map<string, { label: string; items: CrmEmpresaItem[] }>();
  for (const e of empresas) {
    const d = extractDigits(e.cnpj);
    if (d.length >= 11) {
      const cur = byCnpj.get(d);
      if (cur) cur.items.push(e);
      else byCnpj.set(d, { label: e.cnpj || d, items: [e] });
    }
  }
  pushBucket(byCnpj, "cnpj_exato", "CNPJ idêntico");

  // 2. Razão Social ou Nome Fantasia idêntico (normalizado)
  const byName = new Map<string, { label: string; items: CrmEmpresaItem[] }>();
  for (const e of empresas) {
    const kRazao = normalizeCompanyName(e.razao_social);
    const kFantasia = normalizeCompanyName(e.nome_fantasia);
    const key = kRazao || kFantasia;
    if (key) {
      const cur = byName.get(key);
      if (cur) cur.items.push(e);
      else
        byName.set(key, {
          label: e.nome_fantasia || e.razao_social,
          items: [e],
        });
    }
  }
  pushBucket(byName, "nome_razao", "Nome / Razão Social igual");

  // 3. Mesma Raiz de CNPJ (8 primeiros dígitos — Matriz e Filiais)
  const byRoot = new Map<string, { label: string; items: CrmEmpresaItem[] }>();
  for (const e of empresas) {
    const d = extractDigits(e.cnpj);
    if (d.length === 14) {
      const root = d.slice(0, 8);
      const cur = byRoot.get(root);
      if (cur) cur.items.push(e);
      else
        byRoot.set(root, {
          label: `${root.slice(0, 2)}.${root.slice(2, 5)}.${root.slice(5, 8)}/xxxx-xx`,
          items: [e],
        });
    }
  }
  pushBucket(byRoot, "raiz_cnpj", "Mesma Raiz CNPJ (Matriz/Filiais)");

  // 4. Mesmo E-mail ou Telefone
  const byEmail = new Map<string, { label: string; items: CrmEmpresaItem[] }>();
  const byPhone = new Map<string, { label: string; items: CrmEmpresaItem[] }>();
  for (const e of empresas) {
    const mail = normalizeText(e.email).split(";")[0]?.trim() || "";
    if (mail && mail.includes("@") && !mail.includes("naotem")) {
      const cur = byEmail.get(mail);
      if (cur) cur.items.push(e);
      else byEmail.set(mail, { label: mail, items: [e] });
    }
    const phone = extractDigits(e.telefone);
    if (isPlausiblePhone(phone)) {
      const keyPhone = phone.slice(-10);
      const cur = byPhone.get(keyPhone);
      if (cur) cur.items.push(e);
      else byPhone.set(keyPhone, { label: e.telefone, items: [e] });
    }
  }
  pushBucket(byEmail, "email_telefone", "Mesmo E-mail");
  pushBucket(byPhone, "email_telefone", "Mesmo Telefone");

  return groups;
}

export function findDuplicateContatos(
  rawContatos: DedupContato[]
): DuplicateGroup<DedupContato, ContatoDupReason>[] {
  const contatos = dedupeById(rawContatos);
  const groups: DuplicateGroup<DedupContato, ContatoDupReason>[] = [];
  const seen = new Set<string>();

  const pushBucket = (
    bucketMap: Map<string, { label: string; items: DedupContato[] }>,
    reason: ContatoDupReason,
    reasonLabel: string
  ) => {
    for (const [k, entry] of bucketMap.entries()) {
      if (entry.items.length < 2) continue;
      const sorted = [...entry.items].sort(
        (a, b) => contatoCompletenessScore(b) - contatoCompletenessScore(a)
      );
      const pairSig = sorted.map((x) => String(x.id)).sort().join(",");
      if (seen.has(pairSig)) continue;
      seen.add(pairSig);

      groups.push({
        key: `${reason}:${pairSig}`,
        reason,
        reasonLabel,
        matchValue: entry.label || k,
        items: sorted,
        suggestedMasterId: String(sorted[0].id),
      });
    }
  };

  const byEmail = new Map<string, { label: string; items: DedupContato[] }>();
  const byPhone = new Map<string, { label: string; items: DedupContato[] }>();
  const byName = new Map<string, { label: string; items: DedupContato[] }>();
  const byLinkedin = new Map<string, { label: string; items: DedupContato[] }>();

  for (const c of contatos) {
    const mail = normalizeText(c.email);
    if (mail && mail.includes("@")) {
      const cur = byEmail.get(mail);
      if (cur) cur.items.push(c);
      else byEmail.set(mail, { label: c.email, items: [c] });
    }

    const phone = extractDigits(c.celular);
    if (isPlausiblePhone(phone)) {
      const keyPhone = phone.slice(-9);
      const cur = byPhone.get(keyPhone);
      if (cur) cur.items.push(c);
      else byPhone.set(keyPhone, { label: c.celular, items: [c] });
    }

    const fullName = normalizeText(`${c.nome} ${c.sobrenome}`);
    if (fullName.length >= 4) {
      const cur = byName.get(fullName);
      if (cur) cur.items.push(c);
      else
        byName.set(fullName, {
          label: `${c.nome} ${c.sobrenome}`.trim(),
          items: [c],
        });
    }

    const ln = normalizeText(c.linkedin)
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/+$/, "");
    if (ln.length >= 8) {
      const cur = byLinkedin.get(ln);
      if (cur) cur.items.push(c);
      else byLinkedin.set(ln, { label: c.linkedin, items: [c] });
    }
  }

  pushBucket(byEmail, "email", "Mesmo E-mail");
  pushBucket(byPhone, "celular", "Mesmo Celular");
  pushBucket(byName, "nome", "Mesmo Nome Completo");
  pushBucket(byLinkedin, "linkedin", "Mesmo LinkedIn");

  return groups;
}

export function findDuplicateOportunidades(
  rawOportunidades: DedupOportunidade[]
): DuplicateGroup<DedupOportunidade, OportunidadeDupReason>[] {
  const oportunidades = dedupeById(rawOportunidades);
  const groups: DuplicateGroup<DedupOportunidade, OportunidadeDupReason>[] = [];
  const seen = new Set<string>();

  const pushBucket = (
    bucketMap: Map<string, { label: string; items: DedupOportunidade[] }>,
    reason: OportunidadeDupReason,
    reasonLabel: string
  ) => {
    for (const [k, entry] of bucketMap.entries()) {
      if (entry.items.length < 2) continue;
      const sorted = [...entry.items].sort(
        (a, b) =>
          oportunidadeCompletenessScore(b) - oportunidadeCompletenessScore(a)
      );
      const pairSig = sorted.map((x) => String(x.id)).sort().join(",");
      if (seen.has(pairSig)) continue;
      seen.add(pairSig);

      groups.push({
        key: `${reason}:${pairSig}`,
        reason,
        reasonLabel,
        matchValue: entry.label || k,
        items: sorted,
        suggestedMasterId: String(sorted[0].id),
      });
    }
  };

  const byEmpName = new Map<
    string,
    { label: string; items: DedupOportunidade[] }
  >();
  const byEmp = new Map<string, { label: string; items: DedupOportunidade[] }>();

  for (const op of oportunidades) {
    const empNorm = normalizeText(op.empresa);
    const opNorm = normalizeText(op.nome_oportunidade);
    if (empNorm && opNorm) {
      const key = `${empNorm}::${opNorm}`;
      const cur = byEmpName.get(key);
      if (cur) cur.items.push(op);
      else
        byEmpName.set(key, {
          label: `${op.empresa} — ${op.nome_oportunidade}`,
          items: [op],
        });
    }
    if (empNorm) {
      const cur = byEmp.get(empNorm);
      if (cur) cur.items.push(op);
      else byEmp.set(empNorm, { label: op.empresa, items: [op] });
    }
  }

  pushBucket(byEmpName, "empresa_nome", "Empresa + Oportunidade iguais");
  pushBucket(byEmp, "empresa", "Mesma Empresa");

  return groups;
}

/** Constrói um payload consolidado de Empresa mantendo o Master e preenchendo lacunas com os duplicados */
export function buildAutoMergedEmpresa(
  master: CrmEmpresaItem,
  allItems: CrmEmpresaItem[]
): Record<string, unknown> {
  const ordered = [
    master,
    ...allItems.filter((x) => String(x.id) !== String(master.id)),
  ];

  const pickStr = (getter: (e: CrmEmpresaItem) => string | undefined): string => {
    for (const item of ordered) {
      const val = String(getter(item) || "").trim();
      if (val) return val;
    }
    return "";
  };

  const pickNum = (
    getter: (e: CrmEmpresaItem) => number | null | undefined
  ): number => {
    for (const item of ordered) {
      const n = Number(getter(item) || 0);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return 0;
  };

  const pickOptionalInt = (
    getter: (e: CrmEmpresaItem) => number | null | undefined
  ): number | null => {
    for (const item of ordered) {
      const v = getter(item);
      if (v !== null && v !== undefined && Number(v) > 0) return Number(v);
    }
    return null;
  };

  const allContatosIds = Array.from(
    new Set(
      ordered.flatMap((item) =>
        Array.isArray(item.contatos_ids)
          ? item.contatos_ids.map((id) => String(id).trim()).filter(Boolean)
          : []
      )
    )
  );

  return {
    cnpj: pickStr((e) => e.cnpj),
    razao_social: pickStr((e) => e.razao_social),
    nome_fantasia: pickStr((e) => e.nome_fantasia),
    situacao_cadastral: pickStr((e) => e.situacao_cadastral),
    porte: pickStr((e) => e.porte),
    atividade_principal: pickStr((e) => e.atividade_principal),
    cnae: pickStr((e) => e.cnae),
    site: pickStr((e) => e.site),
    email: pickStr((e) => e.email),
    telefone: pickStr((e) => e.telefone),
    logradouro: pickStr((e) => e.logradouro),
    numero: pickStr((e) => e.numero),
    complemento: pickStr((e) => e.complemento),
    bairro: pickStr((e) => e.bairro),
    municipio: pickStr((e) => e.municipio),
    uf: pickStr((e) => e.uf),
    cep: pickStr((e) => e.cep),
    data_abertura: pickStr((e) => e.data_abertura),
    capital_social: pickNum((e) => e.capital_social),
    num_colaboradores: pickOptionalInt((e) => e.num_colaboradores),
    faixa_colaboradores: pickStr((e) => e.faixa_colaboradores),
    faturamento_anual: pickNum((e) => e.faturamento_anual),
    contatos_ids: allContatosIds,
  };
}

export function buildAutoMergedContato(
  master: DedupContato,
  allItems: DedupContato[]
): Record<string, unknown> {
  const ordered = [
    master,
    ...allItems.filter((x) => String(x.id) !== String(master.id)),
  ];
  const pickStr = (getter: (c: DedupContato) => string | undefined): string => {
    for (const item of ordered) {
      const val = String(getter(item) || "").trim();
      if (val) return val;
    }
    return "";
  };

  return {
    nome: pickStr((c) => c.nome),
    sobrenome: pickStr((c) => c.sobrenome),
    email: pickStr((c) => c.email),
    celular: pickStr((c) => c.celular),
    cargo_funcao: pickStr((c) => c.cargo_funcao),
    empresa: pickStr((c) => c.empresa),
    linkedin: pickStr((c) => c.linkedin),
    foto_url: pickStr((c) => c.foto_url),
    origem_contato: pickStr((c) => c.origem_contato) || "Cadastro Geral",
  };
}

export function buildAutoMergedOportunidade(
  master: DedupOportunidade,
  allItems: DedupOportunidade[]
): Record<string, unknown> {
  const ordered = [
    master,
    ...allItems.filter((x) => String(x.id) !== String(master.id)),
  ];
  const pickStr = (
    getter: (o: DedupOportunidade) => string | undefined
  ): string => {
    for (const item of ordered) {
      const val = String(getter(item) || "").trim();
      if (val) return val;
    }
    return "";
  };
  const pickNum = (getter: (o: DedupOportunidade) => number): number => {
    for (const item of ordered) {
      const n = Number(getter(item) || 0);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return 0;
  };

  return {
    empresa: pickStr((o) => o.empresa),
    nome_oportunidade: pickStr((o) => o.nome_oportunidade),
    status_atual: master.status_atual || "Nutrição",
    status_fechamento: master.status_fechamento || "Em andamento",
    valor_consultoria: pickNum((o) => o.valor_consultoria),
    valor_mensal: pickNum((o) => o.valor_mensal),
  };
}
