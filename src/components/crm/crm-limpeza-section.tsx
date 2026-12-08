"use client";

import React, { useMemo, useState, useDeferredValue } from "react";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  GitMerge,
  Loader2,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CrmSessionSearchBar } from "@/components/crm/crm-smart-search";
import type { CrmEmpresaItem } from "@/components/crm/crm-empresas-section";
import {
  buildAutoMergedContato,
  buildAutoMergedEmpresa,
  buildAutoMergedOportunidade,
  contatoCompletenessScore,
  empresaCompletenessScore,
  findDuplicateContatos,
  findDuplicateEmpresas,
  findDuplicateOportunidades,
  oportunidadeCompletenessScore,
  type ContatoDupReason,
  type DedupContato,
  type DedupOportunidade,
  type DuplicateGroup,
  type EmpresaDupReason,
  type OportunidadeDupReason,
} from "@/lib/crm-dedup";
import { buildSearchIndex, runSmartSearch } from "@/lib/crm-search";

type CleanupTab = "empresas" | "contatos" | "oportunidades";

interface MergeModalState {
  target: "empresa" | "contato" | "oportunidade";
  groupKey: string;
  reasonLabel: string;
  items: Array<Record<string, unknown>>;
  masterId: string;
  draft: Record<string, unknown>;
}

const EMPRESA_FIELDS: Array<{ key: string; label: string; isMoney?: boolean }> = [
  { key: "cnpj", label: "CNPJ" },
  { key: "razao_social", label: "Razão Social" },
  { key: "nome_fantasia", label: "Nome Fantasia" },
  { key: "situacao_cadastral", label: "Situação Cadastral" },
  { key: "porte", label: "Porte" },
  { key: "cnae", label: "CNAE" },
  { key: "atividade_principal", label: "Atividade Principal" },
  { key: "site", label: "Site" },
  { key: "email", label: "E-mail" },
  { key: "telefone", label: "Telefone" },
  { key: "logradouro", label: "Logradouro" },
  { key: "numero", label: "Número" },
  { key: "complemento", label: "Complemento" },
  { key: "bairro", label: "Bairro" },
  { key: "municipio", label: "Município" },
  { key: "uf", label: "UF" },
  { key: "cep", label: "CEP" },
  { key: "data_abertura", label: "Data de Abertura" },
  { key: "num_colaboradores", label: "Num. Colaboradores" },
  { key: "faixa_colaboradores", label: "Faixa Colaboradores" },
  { key: "faturamento_anual", label: "Faturamento Anual", isMoney: true },
  { key: "capital_social", label: "Capital Social", isMoney: true },
];

const CONTATO_FIELDS: Array<{ key: string; label: string }> = [
  { key: "nome", label: "Nome" },
  { key: "sobrenome", label: "Sobrenome" },
  { key: "email", label: "E-mail" },
  { key: "celular", label: "Celular" },
  { key: "cargo_funcao", label: "Cargo / Função" },
  { key: "empresa", label: "Empresa" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "origem_contato", label: "Origem do Contato" },
];

const OPORTUNIDADE_FIELDS: Array<{
  key: string;
  label: string;
  isMoney?: boolean;
}> = [
  { key: "empresa", label: "Empresa" },
  { key: "nome_oportunidade", label: "Nome da Oportunidade" },
  { key: "status_atual", label: "Status Atual" },
  { key: "status_fechamento", label: "Fechamento" },
  { key: "valor_consultoria", label: "Valor Consultoria", isMoney: true },
  { key: "valor_mensal", label: "Valor Mensal", isMoney: true },
];

function formatBRL(val: unknown): string {
  const n = Number(val) || 0;
  if (n <= 0) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(n);
}

function formatFieldDisplay(val: unknown, isMoney?: boolean): string {
  if (val === null || val === undefined) return "—";
  if (isMoney) return formatBRL(val);
  const s = String(val).trim();
  return s || "—";
}

function getReasonBadgeClass(reason: string): string {
  switch (reason) {
    case "cnpj_exato":
    case "email":
    case "empresa_nome":
      return "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300";
    case "nome_razao":
    case "celular":
    case "nome":
      return "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    case "raiz_cnpj":
      return "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300";
    default:
      return "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300";
  }
}

export interface CrmMergeAppliedEvent {
  target: "empresa" | "contato" | "oportunidade";
  masterId: string | number;
  duplicateIds: Array<string | number>;
  mergedData: Record<string, unknown>;
}

export function CrmLimpezaSection({
  empresas,
  contatos,
  oportunidades,
  onReload,
  onMerged,
  onFeedback,
  onError,
}: {
  empresas: CrmEmpresaItem[];
  contatos: DedupContato[];
  oportunidades: DedupOportunidade[];
  onReload: () => Promise<void>;
  onMerged?: (event: CrmMergeAppliedEvent) => void;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<CleanupTab>("empresas");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);

  const [empresaFilter, setEmpresaFilter] = useState<"todos" | EmpresaDupReason>(
    "todos"
  );
  const [contatoFilter, setContatoFilter] = useState<"todos" | ContatoDupReason>(
    "todos"
  );
  const [opFilter, setOpFilter] = useState<"todos" | OportunidadeDupReason>(
    "todos"
  );
  const [visibleCount, setVisibleCount] = useState(20);
  const [mergingKey, setMergingKey] = useState<string | null>(null);
  const [mergedGroupKeys, setMergedGroupKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [lastMergeConfirmation, setLastMergeConfirmation] = useState<{
    title: string;
    detail: string;
    totalMergedInSession: number;
  } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [mergeModal, setMergeModal] = useState<MergeModalState | null>(null);
  const [savingModal, setSavingModal] = useState(false);

  // Detecção de duplicados em todas as entidades (excluindo grupos já mesclados)
  const dupEmpresas = useMemo(
    () =>
      findDuplicateEmpresas(empresas).filter(
        (g) => !mergedGroupKeys.has(g.key)
      ),
    [empresas, mergedGroupKeys]
  );
  const dupContatos = useMemo(
    () =>
      findDuplicateContatos(contatos).filter(
        (g) => !mergedGroupKeys.has(g.key)
      ),
    [contatos, mergedGroupKeys]
  );
  const dupOportunidades = useMemo(
    () =>
      findDuplicateOportunidades(oportunidades).filter(
        (g) => !mergedGroupKeys.has(g.key)
      ),
    [oportunidades, mergedGroupKeys]
  );

  const excessEmpresas = useMemo(
    () => dupEmpresas.reduce((acc, g) => acc + (g.items.length - 1), 0),
    [dupEmpresas]
  );
  const excessContatos = useMemo(
    () => dupContatos.reduce((acc, g) => acc + (g.items.length - 1), 0),
    [dupContatos]
  );
  const excessOportunidades = useMemo(
    () => dupOportunidades.reduce((acc, g) => acc + (g.items.length - 1), 0),
    [dupOportunidades]
  );

  // Índices de busca inteligente para filtrar os grupos de duplicados
  const dupEmpresasIndex = useMemo(
    () =>
      buildSearchIndex(dupEmpresas, (g) => ({
        primary: g.matchValue,
        fields: [
          { label: "Critério", value: g.reasonLabel },
          { label: "Chave", value: g.matchValue },
          ...g.items.flatMap((e) => [
            { label: "CNPJ", value: e.cnpj },
            { label: "Razão Social", value: e.razao_social },
            { label: "Nome Fantasia", value: e.nome_fantasia },
            { label: "Município", value: `${e.municipio} ${e.uf}` },
            { label: "E-mail", value: e.email },
            { label: "Telefone", value: e.telefone },
            { label: "CNAE", value: e.cnae },
          ]),
        ],
      })),
    [dupEmpresas]
  );

  const dupContatosIndex = useMemo(
    () =>
      buildSearchIndex(dupContatos, (g) => ({
        primary: g.matchValue,
        fields: [
          { label: "Critério", value: g.reasonLabel },
          { label: "Chave", value: g.matchValue },
          ...g.items.flatMap((c) => [
            { label: "Nome", value: `${c.nome} ${c.sobrenome}` },
            { label: "E-mail", value: c.email },
            { label: "Celular", value: c.celular },
            { label: "Empresa", value: c.empresa },
            { label: "Cargo", value: c.cargo_funcao },
          ]),
        ],
      })),
    [dupContatos]
  );

  const dupOportunidadesIndex = useMemo(
    () =>
      buildSearchIndex(dupOportunidades, (g) => ({
        primary: g.matchValue,
        fields: [
          { label: "Critério", value: g.reasonLabel },
          { label: "Chave", value: g.matchValue },
          ...g.items.flatMap((o) => [
            { label: "Empresa", value: o.empresa },
            { label: "Oportunidade", value: o.nome_oportunidade },
            { label: "Status", value: o.status_atual },
            { label: "Número", value: o.numero },
          ]),
        ],
      })),
    [dupOportunidades]
  );

  const filteredEmpresasGroups = useMemo(() => {
    const base = deferredSearch.trim()
      ? runSmartSearch(dupEmpresasIndex, deferredSearch).map((m) => m.item)
      : dupEmpresas;
    if (empresaFilter === "todos") return base;
    return base.filter((g) => g.reason === empresaFilter);
  }, [dupEmpresas, dupEmpresasIndex, deferredSearch, empresaFilter]);

  const filteredContatosGroups = useMemo(() => {
    const base = deferredSearch.trim()
      ? runSmartSearch(dupContatosIndex, deferredSearch).map((m) => m.item)
      : dupContatos;
    if (contatoFilter === "todos") return base;
    return base.filter((g) => g.reason === contatoFilter);
  }, [dupContatos, dupContatosIndex, deferredSearch, contatoFilter]);

  const filteredOpGroups = useMemo(() => {
    const base = deferredSearch.trim()
      ? runSmartSearch(dupOportunidadesIndex, deferredSearch).map((m) => m.item)
      : dupOportunidades;
    if (opFilter === "todos") return base;
    return base.filter((g) => g.reason === opFilter);
  }, [dupOportunidades, dupOportunidadesIndex, deferredSearch, opFilter]);

  const executeMerge = async (params: {
    target: "empresa" | "contato" | "oportunidade";
    masterId: string | number;
    duplicateIds: Array<string | number>;
    mergedData: Record<string, unknown>;
    groupKey: string;
    label?: string;
  }) => {
    setMergingKey(params.groupKey);
    setLocalError(null);
    const cleanDupIds = params.duplicateIds.filter(
      (id) => String(id) !== String(params.masterId)
    );
    if (cleanDupIds.length === 0) {
      setMergingKey(null);
      const msg =
        "Os registros deste grupo possuem o mesmo ID interno. Clique em 'Reescanear Base' para atualizar.";
      setLocalError(msg);
      onError(msg);
      return false;
    }
    try {
      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          entity: "merge",
          target: params.target,
          master_id: params.masterId,
          duplicate_ids: cleanDupIds,
          merged_data: params.mergedData,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        const msg = json?.error || "Não foi possível realizar o merge.";
        setLocalError(msg);
        onError(msg);
        return false;
      }

      // Retira imediatamente o grupo da lista de duplicados
      setMergedGroupKeys((prev) => {
        const next = new Set(prev);
        next.add(params.groupKey);
        return next;
      });

      const entityLabel =
        params.target === "empresa"
          ? "empresa(s)"
          : params.target === "contato"
          ? "contato(s)"
          : "oportunidade(s)";
      const title = params.label
        ? `Merge concluído: ${params.label}`
        : "Merge concluído com sucesso!";
      const detail = `${cleanDupIds.length} ${entityLabel} duplicado(s) unificado(s) no registro principal (ID ${params.masterId}) e removido(s) da lista.`;

      setLastMergeConfirmation((prev) => ({
        title,
        detail,
        totalMergedInSession: (prev?.totalMergedInSession || 0) + 1,
      }));

      onFeedback(`${title} — ${detail}`);

      // Atualiza estado local imediatamente (sem esperar reload lento) ou recarrega caso não haja callback
      if (onMerged) {
        onMerged({
          target: params.target,
          masterId: params.masterId,
          duplicateIds: cleanDupIds,
          mergedData: params.mergedData,
        });
      } else {
        await onReload();
      }
      return true;
    } catch {
      onError("Falha de comunicação ao executar o merge dos registros.");
      return false;
    } finally {
      setMergingKey(null);
    }
  };

  // Abrir Modal de Merge Campo a Campo
  const openEmpresaMergeModal = (
    group: DuplicateGroup<CrmEmpresaItem, EmpresaDupReason>
  ) => {
    const master = group.items[0];
    const draft = buildAutoMergedEmpresa(master, group.items);
    setMergeModal({
      target: "empresa",
      groupKey: group.key,
      reasonLabel: group.reasonLabel,
      items: group.items as unknown as Array<Record<string, unknown>>,
      masterId: String(master.id),
      draft,
    });
  };

  const openContatoMergeModal = (
    group: DuplicateGroup<DedupContato, ContatoDupReason>
  ) => {
    const master = group.items[0];
    const draft = buildAutoMergedContato(master, group.items);
    setMergeModal({
      target: "contato",
      groupKey: group.key,
      reasonLabel: group.reasonLabel,
      items: group.items as unknown as Array<Record<string, unknown>>,
      masterId: String(master.id),
      draft,
    });
  };

  const openOportunidadeMergeModal = (
    group: DuplicateGroup<DedupOportunidade, OportunidadeDupReason>
  ) => {
    const master = group.items[0];
    const draft = buildAutoMergedOportunidade(master, group.items);
    setMergeModal({
      target: "oportunidade",
      groupKey: group.key,
      reasonLabel: group.reasonLabel,
      items: group.items as unknown as Array<Record<string, unknown>>,
      masterId: String(master.id),
      draft,
    });
  };

  const handleQuickMergeEmpresa = async (
    group: DuplicateGroup<CrmEmpresaItem, EmpresaDupReason>
  ) => {
    const master = group.items[0];
    const dupIds = group.items.slice(1).map((x) => x.id);
    const ok = window.confirm(
      `Mesclar ${group.items.length} empresas mantendo "${master.nome_fantasia || master.razao_social}" como principal?\n\nCampos vazios serão preenchidos automaticamente com os dados dos duplicados e os contatos associados serão unificados.`
    );
    if (!ok) return;
    const mergedData = buildAutoMergedEmpresa(master, group.items);
    await executeMerge({
      target: "empresa",
      masterId: master.id,
      duplicateIds: dupIds,
      mergedData,
      groupKey: group.key,
      label: master.nome_fantasia || master.razao_social,
    });
  };

  const handleQuickMergeContato = async (
    group: DuplicateGroup<DedupContato, ContatoDupReason>
  ) => {
    const master = group.items[0];
    const dupIds = group.items.slice(1).map((x) => x.id);
    const ok = window.confirm(
      `Mesclar ${group.items.length} contatos mantendo "${master.nome} ${master.sobrenome}" como principal?\n\nCampos vazios serão preenchidos com os dados dos duplicados e vínculos com empresas serão reapontados.`
    );
    if (!ok) return;
    const mergedData = buildAutoMergedContato(master, group.items);
    await executeMerge({
      target: "contato",
      masterId: master.id,
      duplicateIds: dupIds,
      mergedData,
      groupKey: group.key,
      label: `${master.nome} ${master.sobrenome}`.trim(),
    });
  };

  const handleQuickMergeOportunidade = async (
    group: DuplicateGroup<DedupOportunidade, OportunidadeDupReason>
  ) => {
    const master = group.items[0];
    const dupIds = group.items.slice(1).map((x) => x.id);
    const ok = window.confirm(
      `Mesclar ${group.items.length} oportunidades mantendo "${master.nome_oportunidade}" (${master.empresa}) como principal?`
    );
    if (!ok) return;
    const mergedData = buildAutoMergedOportunidade(master, group.items);
    await executeMerge({
      target: "oportunidade",
      masterId: master.id,
      duplicateIds: dupIds,
      mergedData,
      groupKey: group.key,
      label: `${master.nome_oportunidade} (${master.empresa})`,
    });
  };

  const handleSwitchModalMaster = (newMasterId: string) => {
    if (!mergeModal) return;
    const found = mergeModal.items.find((x) => String(x.id) === newMasterId);
    if (!found) return;
    let nextDraft: Record<string, unknown>;
    if (mergeModal.target === "empresa") {
      nextDraft = buildAutoMergedEmpresa(
        found as unknown as CrmEmpresaItem,
        mergeModal.items as unknown as CrmEmpresaItem[]
      );
    } else if (mergeModal.target === "contato") {
      nextDraft = buildAutoMergedContato(
        found as unknown as DedupContato,
        mergeModal.items as unknown as DedupContato[]
      );
    } else {
      nextDraft = buildAutoMergedOportunidade(
        found as unknown as DedupOportunidade,
        mergeModal.items as unknown as DedupOportunidade[]
      );
    }
    setMergeModal({ ...mergeModal, masterId: newMasterId, draft: nextDraft });
  };

  const handleConfirmModalMerge = async () => {
    if (!mergeModal) return;
    setSavingModal(true);
    const duplicateIds = mergeModal.items
      .map((x) => x.id as string | number)
      .filter((id) => String(id) !== mergeModal.masterId);
    const masterObj = mergeModal.items.find(
      (x) => String(x.id) === mergeModal.masterId
    );
    const masterId = (masterObj?.id ?? mergeModal.masterId) as string | number;
    const label =
      mergeModal.target === "empresa"
        ? String(
            mergeModal.draft.nome_fantasia ||
              mergeModal.draft.razao_social ||
              ""
          )
        : mergeModal.target === "contato"
        ? `${String(mergeModal.draft.nome || "")} ${String(
            mergeModal.draft.sobrenome || ""
          )}`.trim()
        : String(mergeModal.draft.nome_oportunidade || "");
    const ok = await executeMerge({
      target: mergeModal.target,
      masterId,
      duplicateIds,
      mergedData: mergeModal.draft,
      groupKey: mergeModal.groupKey,
      label,
    });
    setSavingModal(false);
    if (ok) setMergeModal(null);
  };

  const currentGroupsCount =
    subTab === "empresas"
      ? filteredEmpresasGroups.length
      : subTab === "contatos"
      ? filteredContatosGroups.length
      : filteredOpGroups.length;

  const totalGroupsForSubTab =
    subTab === "empresas"
      ? dupEmpresas.length
      : subTab === "contatos"
      ? dupContatos.length
      : dupOportunidades.length;

  return (
    <div className="space-y-5">
      {/* KPIs de Qualidade e Higienização */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Duplicados • Empresas
            </span>
            <Building2 className="h-4 w-4 text-[#18345B] dark:text-blue-400" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold">
            {dupEmpresas.length}
          </div>
          <p className="text-[11px] text-slate-500">
            {excessEmpresas} registro(s) excedente(s) em {empresas.length} empresas
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Duplicados • Contatos
            </span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold">
            {dupContatos.length}
          </div>
          <p className="text-[11px] text-slate-500">
            {excessContatos} registro(s) excedente(s) em {contatos.length} contatos
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Duplicados • Oportunidades
            </span>
            <Briefcase className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold">
            {dupOportunidades.length}
          </div>
          <p className="text-[11px] text-slate-500">
            {excessOportunidades} registro(s) excedente(s) em{" "}
            {oportunidades.length} oportunidades
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Merge Inteligente
            </span>
            <Sparkles className="h-4 w-4 text-[#ea580c]" />
          </div>
          <div className="mt-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-400">
            Preserva Vínculos &amp; Dados
          </div>
          <p className="text-[11px] text-slate-500">
            Une campos preenchidos e contatos associados
          </p>
        </Card>
      </div>

      {/* Painel Principal de Busca e Merge de Duplicados */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardHeader className="pb-3 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <GitMerge className="h-4 w-4 text-[#18345B] dark:text-blue-400" />
                Limpeza de Dados &amp; Merge de Duplicados
              </CardTitle>
              <CardDescription className="text-xs">
                Identifique registros duplicados por CNPJ, nome, e-mail ou telefone e faça o merge escolhendo o registro principal e os melhores campos.
              </CardDescription>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                setMergedGroupKeys(new Set());
                await onReload();
              }}
              className="h-8 text-xs font-semibold shrink-0"
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Reescanear Base
            </Button>
          </div>

          {localError && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-rose-900 dark:text-rose-100">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="text-xs font-semibold">{localError}</span>
              </div>
              <button
                type="button"
                onClick={() => setLocalError(null)}
                className="rounded p-0.5 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                aria-label="Fechar erro"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {lastMergeConfirmation && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-emerald-900 dark:text-emerald-100">
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold">
                      {lastMergeConfirmation.title}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-emerald-500/40 bg-emerald-500/15 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                    >
                      {lastMergeConfirmation.totalMergedInSession}{" "}
                      {lastMergeConfirmation.totalMergedInSession === 1
                        ? "merge realizado"
                        : "merges realizados"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    {lastMergeConfirmation.detail}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLastMergeConfirmation(null)}
                className="rounded p-0.5 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                aria-label="Fechar confirmação"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Abas de Entidade */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
            {(
              [
                {
                  id: "empresas",
                  label: "Empresas",
                  count: dupEmpresas.length,
                  icon: <Building2 className="h-3.5 w-3.5" />,
                },
                {
                  id: "contatos",
                  label: "Contatos",
                  count: dupContatos.length,
                  icon: <Users className="h-3.5 w-3.5" />,
                },
                {
                  id: "oportunidades",
                  label: "Oportunidades",
                  count: dupOportunidades.length,
                  icon: <Briefcase className="h-3.5 w-3.5" />,
                },
              ] as const
            ).map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSubTab(t.id);
                    setVisibleCount(20);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#18345B] text-white shadow-xs"
                      : "bg-slate-100/80 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.2 text-[10px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : t.count > 0
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Busca Inteligente + Filtros de Critério */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <CrmSessionSearchBar
              value={search}
              onChange={(next) => {
                setSearch(next);
                setVisibleCount(20);
              }}
              placeholder="Buscar duplicados por qualquer trecho (nome, CNPJ, e-mail, telefone, cidade...)"
              totalCount={totalGroupsForSubTab}
              filteredCount={currentGroupsCount}
              className="w-full lg:max-w-lg"
            />

            <div className="flex flex-wrap items-center gap-1.5">
              {subTab === "empresas" &&
                (
                  [
                    { id: "todos", label: "Todos" },
                    { id: "cnpj_exato", label: "CNPJ idêntico" },
                    { id: "nome_razao", label: "Nome / Razão Social" },
                    { id: "raiz_cnpj", label: "Raiz CNPJ (Filiais)" },
                    { id: "email_telefone", label: "E-mail / Telefone" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setEmpresaFilter(f.id);
                      setVisibleCount(20);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                      empresaFilter === f.id
                        ? "border-[#18345B] bg-[#18345B]/10 text-[#18345B] dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-200"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

              {subTab === "contatos" &&
                (
                  [
                    { id: "todos", label: "Todos" },
                    { id: "email", label: "E-mail" },
                    { id: "celular", label: "Celular" },
                    { id: "nome", label: "Nome Completo" },
                    { id: "linkedin", label: "LinkedIn" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setContatoFilter(f.id);
                      setVisibleCount(20);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                      contatoFilter === f.id
                        ? "border-[#18345B] bg-[#18345B]/10 text-[#18345B] dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-200"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

              {subTab === "oportunidades" &&
                (
                  [
                    { id: "todos", label: "Todos" },
                    { id: "empresa_nome", label: "Empresa + Nome" },
                    { id: "empresa", label: "Mesma Empresa" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setOpFilter(f.id);
                      setVisibleCount(20);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                      opFilter === f.id
                        ? "border-[#18345B] bg-[#18345B]/10 text-[#18345B] dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-200"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {currentGroupsCount === 0 ? (
            <div className="rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5 p-10 text-center space-y-2">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {search.trim()
                  ? `Nenhum grupo de duplicados encontrado para "${search}"`
                  : "Base higienizada! Nenhum registro duplicado encontrado neste filtro."}
              </div>
              <p className="text-xs text-slate-500">
                {search.trim()
                  ? "Tente limpar a busca ou alternar o critério de detecção acima."
                  : "Todos os registros desta sessão estão únicos segundo os critérios selecionados."}
              </p>
            </div>
          ) : (
            <>
              {/* LISTAGEM DE DUPLICADOS: EMPRESAS */}
              {subTab === "empresas" && (
                <div className="space-y-3">
                  {filteredEmpresasGroups.slice(0, visibleCount).map((group) => {
                    const isMerging = mergingKey === group.key;
                    return (
                      <div
                        key={group.key}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold ${getReasonBadgeClass(
                                group.reason
                              )}`}
                            >
                              {group.reasonLabel}
                            </Badge>
                            <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {group.matchValue}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              ({group.items.length} registros)
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isMerging}
                              onClick={() => openEmpresaMergeModal(group)}
                              className="h-8 text-xs font-semibold border-[#18345B]/30 text-[#18345B] dark:text-blue-300"
                            >
                              <GitMerge className="mr-1.5 h-3.5 w-3.5" />
                              Revisar &amp; Mesclar
                            </Button>
                            <Button
                              size="sm"
                              disabled={isMerging}
                              onClick={() => handleQuickMergeEmpresa(group)}
                              className="h-8 bg-[#ea580c] hover:bg-[#ea580c]/90 text-white text-xs font-bold"
                            >
                              {isMerging ? (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                              )}
                              Merge Rápido
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                          {group.items.map((emp, idx) => (
                            <div
                              key={String(emp.id)}
                              className={`rounded-lg border p-3 text-xs space-y-1 ${
                                idx === 0
                                  ? "border-emerald-500/40 bg-emerald-500/5"
                                  : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-900 dark:text-white truncate">
                                  {emp.nome_fantasia || emp.razao_social}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={`text-[9px] shrink-0 ${
                                    idx === 0
                                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : "text-slate-500"
                                  }`}
                                >
                                  {idx === 0
                                    ? `Sugerido Principal (${empresaCompletenessScore(emp)} pts)`
                                    : `Duplicado (${empresaCompletenessScore(emp)} pts)`}
                                </Badge>
                              </div>
                              {emp.razao_social &&
                                emp.nome_fantasia &&
                                emp.razao_social !== emp.nome_fantasia && (
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {emp.razao_social}
                                  </div>
                                )}
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                                {emp.cnpj && (
                                  <span className="font-mono">{emp.cnpj}</span>
                                )}
                                {(emp.municipio || emp.uf) && (
                                  <span>
                                    {[emp.municipio, emp.uf]
                                      .filter(Boolean)
                                      .join("/")}
                                  </span>
                                )}
                                {emp.cnae && <span>CNAE {emp.cnae}</span>}
                                {emp.email && <span>{emp.email}</span>}
                                {emp.telefone && <span>{emp.telefone}</span>}
                                {emp.contatos_ids?.length > 0 && (
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                    {emp.contatos_ids.length} contato(s)
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LISTAGEM DE DUPLICADOS: CONTATOS */}
              {subTab === "contatos" && (
                <div className="space-y-3">
                  {filteredContatosGroups.slice(0, visibleCount).map((group) => {
                    const isMerging = mergingKey === group.key;
                    return (
                      <div
                        key={group.key}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold ${getReasonBadgeClass(
                                group.reason
                              )}`}
                            >
                              {group.reasonLabel}
                            </Badge>
                            <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {group.matchValue}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              ({group.items.length} registros)
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isMerging}
                              onClick={() => openContatoMergeModal(group)}
                              className="h-8 text-xs font-semibold border-[#18345B]/30 text-[#18345B] dark:text-blue-300"
                            >
                              <GitMerge className="mr-1.5 h-3.5 w-3.5" />
                              Revisar &amp; Mesclar
                            </Button>
                            <Button
                              size="sm"
                              disabled={isMerging}
                              onClick={() => handleQuickMergeContato(group)}
                              className="h-8 bg-[#ea580c] hover:bg-[#ea580c]/90 text-white text-xs font-bold"
                            >
                              {isMerging ? (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                              )}
                              Merge Rápido
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                          {group.items.map((cnt, idx) => (
                            <div
                              key={String(cnt.id)}
                              className={`rounded-lg border p-3 text-xs space-y-1 ${
                                idx === 0
                                  ? "border-emerald-500/40 bg-emerald-500/5"
                                  : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-900 dark:text-white truncate">
                                  {cnt.nome} {cnt.sobrenome}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={`text-[9px] shrink-0 ${
                                    idx === 0
                                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : "text-slate-500"
                                  }`}
                                >
                                  {idx === 0
                                    ? `Sugerido Principal (${contatoCompletenessScore(cnt)} pts)`
                                    : `Duplicado (${contatoCompletenessScore(cnt)} pts)`}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                                {cnt.email && <span>{cnt.email}</span>}
                                {cnt.celular && <span>{cnt.celular}</span>}
                                {cnt.empresa && <span>{cnt.empresa}</span>}
                                {cnt.cargo_funcao && (
                                  <span>{cnt.cargo_funcao}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LISTAGEM DE DUPLICADOS: OPORTUNIDADES */}
              {subTab === "oportunidades" && (
                <div className="space-y-3">
                  {filteredOpGroups.slice(0, visibleCount).map((group) => {
                    const isMerging = mergingKey === group.key;
                    return (
                      <div
                        key={group.key}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold ${getReasonBadgeClass(
                                group.reason
                              )}`}
                            >
                              {group.reasonLabel}
                            </Badge>
                            <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {group.matchValue}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              ({group.items.length} registros)
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isMerging}
                              onClick={() => openOportunidadeMergeModal(group)}
                              className="h-8 text-xs font-semibold border-[#18345B]/30 text-[#18345B] dark:text-blue-300"
                            >
                              <GitMerge className="mr-1.5 h-3.5 w-3.5" />
                              Revisar &amp; Mesclar
                            </Button>
                            <Button
                              size="sm"
                              disabled={isMerging}
                              onClick={() => handleQuickMergeOportunidade(group)}
                              className="h-8 bg-[#ea580c] hover:bg-[#ea580c]/90 text-white text-xs font-bold"
                            >
                              {isMerging ? (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                              )}
                              Merge Rápido
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                          {group.items.map((op, idx) => (
                            <div
                              key={String(op.id)}
                              className={`rounded-lg border p-3 text-xs space-y-1 ${
                                idx === 0
                                  ? "border-emerald-500/40 bg-emerald-500/5"
                                  : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-900 dark:text-white truncate">
                                  #{String(op.numero).padStart(4, "0")} —{" "}
                                  {op.nome_oportunidade}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={`text-[9px] shrink-0 ${
                                    idx === 0
                                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : "text-slate-500"
                                  }`}
                                >
                                  {idx === 0
                                    ? `Sugerido Principal (${oportunidadeCompletenessScore(op)} pts)`
                                    : `Duplicado (${oportunidadeCompletenessScore(op)} pts)`}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                                <span>{op.empresa}</span>
                                <span>{op.status_atual}</span>
                                <span>{op.status_fechamento}</span>
                                <span>Mensal: {formatBRL(op.valor_mensal)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Paginação */}
              {currentGroupsCount > visibleCount && (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleCount((c) => c + 20)}
                    className="text-xs font-semibold"
                  >
                    Carregar mais grupos ({currentGroupsCount - visibleCount}{" "}
                    restantes)
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* =====================================================================
          MODAL: REVISAR E MESCLAR REGISTROS CAMPO A CAMPO
      ====================================================================== */}
      {mergeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          onClick={() => !savingModal && setMergeModal(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <GitMerge className="h-4 w-4 text-[#18345B] dark:text-blue-400" />
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Mesclar {mergeModal.items.length} registros (
                    {mergeModal.target === "empresa"
                      ? "Empresas"
                      : mergeModal.target === "contato"
                      ? "Contatos"
                      : "Oportunidades"}
                    )
                  </h2>
                  <Badge variant="outline" className="text-[10px]">
                    {mergeModal.reasonLabel}
                  </Badge>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Escolha o registro principal e clique em qualquer célula para selecionar qual valor manter no registro unificado.
                </p>
              </div>
              <button
                type="button"
                disabled={savingModal}
                onClick={() => setMergeModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Seleção do Registro Principal + Comparação Campo a Campo */}
            <div className="flex-1 overflow-auto p-5 space-y-4">
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3 py-2.5 text-[11px] font-bold uppercase text-slate-500 w-40">
                        Campo
                      </th>
                      {mergeModal.items.map((item, idx) => {
                        const isMaster = String(item.id) === mergeModal.masterId;
                        return (
                          <th key={String(item.id)} className="px-3 py-2.5 min-w-[180px]">
                            <button
                              type="button"
                              onClick={() =>
                                handleSwitchModalMaster(String(item.id))
                              }
                              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                                isMaster
                                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-[#18345B]/50"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-extrabold truncate">
                                  Registro #{idx + 1} (ID {String(item.id)})
                                </div>
                                <div className="text-[10px] font-medium opacity-80">
                                  {isMaster
                                    ? "Principal (será mantido)"
                                    : "Clique p/ definir principal"}
                                </div>
                              </div>
                              {isMaster && (
                                <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                              )}
                            </button>
                          </th>
                        );
                      })}
                      <th className="px-3 py-2.5 text-[11px] font-bold uppercase text-[#18345B] dark:text-blue-300 min-w-[180px] bg-blue-500/5">
                        Valor Final (Merge)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {(mergeModal.target === "empresa"
                      ? EMPRESA_FIELDS
                      : mergeModal.target === "contato"
                      ? CONTATO_FIELDS
                      : OPORTUNIDADE_FIELDS
                    )
                      .filter((f) =>
                        mergeModal.items.some((item) => {
                          const v = item[f.key];
                          if (v === null || v === undefined) return false;
                          if (typeof v === "number") return v > 0;
                          return String(v).trim() !== "";
                        })
                      )
                      .map((f) => {
                        const isMoney =
                          "isMoney" in f ? Boolean(f.isMoney) : false;
                        const distinctVals = new Set(
                          mergeModal.items
                            .map((item) =>
                              formatFieldDisplay(item[f.key], isMoney)
                            )
                            .filter((v) => v !== "—")
                        );
                        const hasConflict = distinctVals.size > 1;
                        const currentSelected = mergeModal.draft[f.key];

                        return (
                          <tr
                            key={f.key}
                            className={
                              hasConflict ? "bg-amber-500/5" : undefined
                            }
                          >
                            <td className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300">
                              <div className="flex items-center gap-1.5">
                                <span>{f.label}</span>
                                {hasConflict && (
                                  <span
                                    className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500"
                                    title="Valores diferentes entre os registros"
                                  />
                                )}
                              </div>
                            </td>
                            {mergeModal.items.map((item) => {
                              const rawVal = item[f.key];
                              const display = formatFieldDisplay(rawVal, isMoney);
                              const isChosen =
                                formatFieldDisplay(currentSelected, isMoney) ===
                                display && display !== "—";
                              return (
                                <td key={String(item.id)} className="px-3 py-2">
                                  <button
                                    type="button"
                                    disabled={display === "—"}
                                    onClick={() =>
                                      setMergeModal((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              draft: {
                                                ...prev.draft,
                                                [f.key]: rawVal,
                                              },
                                            }
                                          : null
                                      )
                                    }
                                    className={`w-full rounded-md border px-2 py-1 text-left text-[11px] transition ${
                                      display === "—"
                                        ? "border-transparent text-slate-400 cursor-default"
                                        : isChosen
                                        ? "border-[#18345B] bg-[#18345B]/10 font-bold text-[#18345B] dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-200"
                                        : "border-slate-200 dark:border-slate-700 hover:border-[#18345B]/40 text-slate-700 dark:text-slate-300"
                                    }`}
                                  >
                                    {display}
                                  </button>
                                </td>
                              );
                            })}
                            <td className="px-3 py-2 bg-blue-500/5 font-bold text-slate-900 dark:text-white text-[11px]">
                              {formatFieldDisplay(currentSelected, isMoney)}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              {/* Aviso de segurança */}
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="space-y-0.5">
                  <div className="font-bold">
                    Resumo da operação de Merge:
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    O registro <strong>ID {mergeModal.masterId}</strong> será atualizado com os valores da coluna{" "}
                    <strong>Valor Final (Merge)</strong>, e os outros{" "}
                    <strong>{mergeModal.items.length - 1} registro(s) duplicado(s)</strong> serão removidos permanentemente.{" "}
                    {mergeModal.target === "empresa" &&
                      `Todos os contatos associados (${
                        Array.isArray(mergeModal.draft.contatos_ids)
                          ? mergeModal.draft.contatos_ids.length
                          : 0
                      }) serão preservados e unificados.`}
                    {mergeModal.target === "contato" &&
                      "Eventuais vínculos em empresas serão reapontados automaticamente para o contato principal."}
                  </p>
                </div>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <Button
                variant="outline"
                size="sm"
                disabled={savingModal}
                onClick={() => setMergeModal(null)}
                className="text-xs"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                disabled={savingModal}
                onClick={handleConfirmModalMerge}
                className="bg-[#18345B] hover:bg-[#142C52] text-white text-xs font-bold"
              >
                {savingModal ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <GitMerge className="mr-1.5 h-3.5 w-3.5" />
                )}
                Confirmar Merge
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
