"use client";

import React, { useState, useMemo, useDeferredValue, useEffect } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Check,
  Edit3,
  FileSpreadsheet,
  Link2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { CrmImportCnpjsModal } from "@/components/crm/crm-import-cnpjs-modal";
import { CrmSessionSearchBar } from "@/components/crm/crm-smart-search";
import { buildSearchIndex, runSmartSearch } from "@/lib/crm-search";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

export interface CrmContatoRef {
  id: number | string;
  nome: string;
  sobrenome: string;
  email: string;
  celular: string;
  cargo_funcao: string;
  empresa: string;
  origem_contato: string;
}

export interface CrmEmpresaItem {
  id: number | string;
  cnpj: string;
  razao_social: string;
  nome_fantasia: string;
  situacao_cadastral: string;
  porte: string;
  atividade_principal: string;
  cnae?: string;
  site?: string;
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
  num_colaboradores?: number | null;
  faixa_colaboradores?: string;
  faturamento_anual?: number;
  contatos_ids: string[];
  created_at: string;
  updated_at?: string;
}

function formatCnpjMask(val: string): string {
  const d = val.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) {
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  }
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

function formatBRL(val: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(val) || 0);
}

export function CrmEmpresasSection({
  empresas,
  contatos,
  onReload,
  onFeedback,
  onError,
  initialSearch = "",
  onSearchChange,
}: {
  empresas: CrmEmpresaItem[];
  contatos: CrmContatoRef[];
  onReload: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
  initialSearch?: string;
  onSearchChange?: (q: string) => void;
}) {
  const [search, setSearch] = useState(initialSearch);
  const [sortOrder, setSortOrder] = useState<"padrao" | "az" | "za">("padrao");
  const [visibleCount, setVisibleCount] = useState(20);

  useEffect(() => {
    setSearch(initialSearch);
    setVisibleCount(20);
  }, [initialSearch]);

  const deferredSearch = useDeferredValue(search);

  // Modal Adicionar / Editar Empresa
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [cnpjFonte, setCnpjFonte] = useState<string | null>(null);
  const [cnpjError, setCnpjError] = useState<string | null>(null);

  const [cnpj, setCnpj] = useState("");
  const [razaoSocial, setRazaoSocial] = useState("");
  const [nomeFantasia, setNomeFantasia] = useState("");
  const [situacao, setSituacao] = useState("");
  const [porte, setPorte] = useState("");
  const [atividade, setAtividade] = useState("");
  const [cnae, setCnae] = useState("");
  const [site, setSite] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [logradouro, setLogradouro] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [bairro, setBairro] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [uf, setUf] = useState("");
  const [cep, setCep] = useState("");
  const [dataAbertura, setDataAbertura] = useState("");
  const [capitalSocial, setCapitalSocial] = useState("");
  const [numColaboradores, setNumColaboradores] = useState("");
  const [faixaColaboradores, setFaixaColaboradores] = useState("");
  const [faturamentoAnual, setFaturamentoAnual] = useState("");
  const [contatosIdsEdit, setContatosIdsEdit] = useState<string[]>([]);

  // Modal Associar Contatos
  const [assocEmpresa, setAssocEmpresa] = useState<CrmEmpresaItem | null>(null);
  const [assocSearch, setAssocSearch] = useState("");
  const [assocSelectedIds, setAssocSelectedIds] = useState<string[]>([]);
  const [savingAssoc, setSavingAssoc] = useState(false);

  // Modal Importar CNPJs em Lote (.xls/.xlsx)
  const [showImportCnpjs, setShowImportCnpjs] = useState(false);

  const contatosById = useMemo(() => {
    const map = new Map<string, CrmContatoRef>();
    for (const c of contatos) {
      map.set(String(c.id), c);
    }
    return map;
  }, [contatos]);

  const empresasSearchIndex = useMemo(
    () =>
      buildSearchIndex(empresas, (e) => {
        const contatosNomes = (e.contatos_ids || [])
          .map((cid) => {
            const c = contatosById.get(String(cid));
            return c ? `${c.nome} ${c.sobrenome}`.trim() : "";
          })
          .filter(Boolean)
          .join(" ");

        return {
          primary: `${e.nome_fantasia || ""} ${e.razao_social || ""}`.trim(),
          fields: [
            { label: "ID", value: e.id },
            { label: "CNPJ", value: e.cnpj },
            { label: "Razão Social", value: e.razao_social },
            { label: "Nome Fantasia", value: e.nome_fantasia },
            { label: "Situação", value: e.situacao_cadastral },
            { label: "Porte", value: e.porte },
            { label: "Atividade", value: e.atividade_principal },
            { label: "CNAE", value: e.cnae },
            { label: "Site", value: e.site },
            { label: "E-mail", value: e.email },
            { label: "Telefone", value: e.telefone },
            { label: "Logradouro", value: e.logradouro },
            { label: "Número", value: e.numero },
            { label: "Complemento", value: e.complemento },
            { label: "Bairro", value: e.bairro },
            { label: "Município", value: e.municipio },
            { label: "UF", value: e.uf },
            { label: "CEP", value: e.cep },
            { label: "Data Abertura", value: e.data_abertura },
            { label: "Capital Social", value: e.capital_social ? formatBRL(e.capital_social) : "" },
            { label: "Colaboradores", value: e.num_colaboradores },
            { label: "Faixa Colaboradores", value: e.faixa_colaboradores },
            { label: "Faturamento Anual", value: e.faturamento_anual ? `${e.faturamento_anual} ${formatBRL(e.faturamento_anual)}` : "" },
            { label: "Contatos Associados", value: contatosNomes },
          ],
        };
      }),
    [empresas, contatosById]
  );

  const empresasFiltradas = useMemo(() => {
    const base = !deferredSearch.trim()
      ? empresas
      : runSmartSearch(empresasSearchIndex, deferredSearch).map((m) => m.item);
    if (sortOrder === "padrao") return base;
    const dir = sortOrder === "az" ? 1 : -1;
    return [...base].sort((a, b) => {
      const nameA = (a.nome_fantasia || a.razao_social || "").trim();
      const nameB = (b.nome_fantasia || b.razao_social || "").trim();
      return nameA.localeCompare(nameB, "pt-BR", { sensitivity: "base" }) * dir;
    });
  }, [empresas, empresasSearchIndex, deferredSearch, sortOrder]);

  const totalContatosAssociados = useMemo(() => {
    const set = new Set<string>();
    for (const e of empresas) {
      for (const cid of e.contatos_ids || []) {
        if (contatosById.has(String(cid))) set.add(String(cid));
      }
    }
    return set.size;
  }, [empresas, contatosById]);

  const resetForm = () => {
    setEditingId(null);
    setCnpj("");
    setRazaoSocial("");
    setNomeFantasia("");
    setSituacao("");
    setPorte("");
    setAtividade("");
    setCnae("");
    setSite("");
    setEmail("");
    setTelefone("");
    setLogradouro("");
    setNumero("");
    setComplemento("");
    setBairro("");
    setMunicipio("");
    setUf("");
    setCep("");
    setDataAbertura("");
    setCapitalSocial("");
    setNumColaboradores("");
    setFaixaColaboradores("");
    setFaturamentoAnual("");
    setContatosIdsEdit([]);
    setCnpjFonte(null);
    setCnpjError(null);
  };

  const openNovaEmpresa = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditarEmpresa = (emp: CrmEmpresaItem) => {
    setEditingId(emp.id);
    setCnpj(emp.cnpj || "");
    setRazaoSocial(emp.razao_social || "");
    setNomeFantasia(emp.nome_fantasia || "");
    setSituacao(emp.situacao_cadastral || "");
    setPorte(emp.porte || "");
    setAtividade(emp.atividade_principal || "");
    setCnae(emp.cnae || "");
    setSite(emp.site || "");
    setEmail(emp.email || "");
    setTelefone(emp.telefone || "");
    setLogradouro(emp.logradouro || "");
    setNumero(emp.numero || "");
    setComplemento(emp.complemento || "");
    setBairro(emp.bairro || "");
    setMunicipio(emp.municipio || "");
    setUf(emp.uf || "");
    setCep(emp.cep || "");
    setDataAbertura(emp.data_abertura || "");
    setCapitalSocial(emp.capital_social ? String(emp.capital_social) : "");
    setNumColaboradores(
      emp.num_colaboradores !== null && emp.num_colaboradores !== undefined
        ? String(emp.num_colaboradores)
        : ""
    );
    setFaixaColaboradores(emp.faixa_colaboradores || "");
    setFaturamentoAnual(
      emp.faturamento_anual ? String(emp.faturamento_anual) : ""
    );
    setContatosIdsEdit(emp.contatos_ids || []);
    setCnpjFonte(null);
    setCnpjError(null);
    setShowModal(true);
  };

  const handleConsultarCnpj = async (cnpjOverride?: string) => {
    const target = (cnpjOverride ?? cnpj).replace(/\D/g, "");
    if (target.length !== 14) {
      setCnpjError("Informe os 14 dígitos do CNPJ para consultar.");
      return;
    }
    setCnpjLoading(true);
    setCnpjError(null);
    setCnpjFonte(null);
    try {
      const res = await fetch(`/api/crm/cnpj?cnpj=${encodeURIComponent(target)}`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.empresa) {
        setCnpjError(
          json?.error || "Não foi possível consultar este CNPJ no momento."
        );
        return;
      }
      const d = json.empresa;
      setCnpj(d.cnpj || formatCnpjMask(target));
      setRazaoSocial(d.razao_social || "");
      setNomeFantasia(d.nome_fantasia || "");
      setSituacao(d.situacao_cadastral || "");
      setPorte(d.porte || "");
      setAtividade(d.atividade_principal || "");
      setEmail(d.email || "");
      setTelefone(d.telefone || "");
      setLogradouro(d.logradouro || "");
      setNumero(d.numero || "");
      setComplemento(d.complemento || "");
      setBairro(d.bairro || "");
      setMunicipio(d.municipio || "");
      setUf(d.uf || "");
      setCep(d.cep || "");
      setDataAbertura(d.data_abertura || "");
      setCapitalSocial(d.capital_social ? String(d.capital_social) : "");
      setCnpjFonte(d.fonte || "Receita Federal");
    } catch {
      setCnpjError("Falha de conexão ao consultar o CNPJ.");
    } finally {
      setCnpjLoading(false);
    }
  };

  const handleSaveEmpresa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!razaoSocial.trim() && !nomeFantasia.trim()) {
      onError("Informe a Razão Social ou Nome Fantasia da empresa.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          entity: "empresa",
          id: editingId ?? undefined,
          cnpj: cnpj.trim(),
          razao_social: razaoSocial.trim(),
          nome_fantasia: nomeFantasia.trim(),
          situacao_cadastral: situacao.trim(),
          porte: porte.trim(),
          atividade_principal: atividade.trim(),
          cnae: cnae.trim(),
          site: site.trim(),
          email: email.trim(),
          telefone: telefone.trim(),
          logradouro: logradouro.trim(),
          numero: numero.trim(),
          complemento: complemento.trim(),
          bairro: bairro.trim(),
          municipio: municipio.trim(),
          uf: uf.trim(),
          cep: cep.trim(),
          data_abertura: dataAbertura.trim(),
          capital_social: capitalSocial,
          num_colaboradores: numColaboradores.trim() || null,
          faixa_colaboradores: faixaColaboradores.trim(),
          faturamento_anual: faturamentoAnual,
          contatos_ids: contatosIdsEdit,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        onError(json?.error || "Erro ao salvar empresa.");
        return;
      }
      setShowModal(false);
      onFeedback(
        editingId
          ? "Empresa atualizada com sucesso na tabela empresas_CRM!"
          : "Empresa cadastrada com sucesso na tabela empresas_CRM!"
      );
      await onReload();
    } catch {
      onError("Falha de conexão ao salvar empresa.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEmpresa = async (emp: CrmEmpresaItem) => {
    const ok = window.confirm(
      `Deseja excluir a empresa "${emp.nome_fantasia || emp.razao_social}"?`
    );
    if (!ok) return;
    try {
      const res = await fetch(
        `/api/crm?entity=empresa&id=${encodeURIComponent(String(emp.id))}`,
        { method: "DELETE", credentials: "include" }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        onError(json?.error || "Erro ao excluir empresa.");
        return;
      }
      onFeedback("Empresa removida do CRM.");
      await onReload();
    } catch {
      onError("Falha de conexão ao excluir empresa.");
    }
  };

  const openAssociarContatos = (emp: CrmEmpresaItem) => {
    setAssocEmpresa(emp);
    setAssocSearch("");
    // Pré-seleciona contatos já associados por ID ou pelo nome da empresa
    const empLabel = (emp.nome_fantasia || emp.razao_social || "")
      .trim()
      .toLowerCase();
    const initial = new Set<string>(
      (emp.contatos_ids || []).map((id) => String(id))
    );
    for (const c of contatos) {
      if (
        empLabel &&
        c.empresa &&
        c.empresa.trim().toLowerCase() === empLabel
      ) {
        initial.add(String(c.id));
      }
    }
    setAssocSelectedIds(Array.from(initial));
  };

  const toggleAssocContato = (cid: string) => {
    setAssocSelectedIds((prev) =>
      prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid]
    );
  };

  const handleSalvarAssociacao = async () => {
    if (!assocEmpresa) return;
    setSavingAssoc(true);
    try {
      const empresaNome = (
        assocEmpresa.nome_fantasia || assocEmpresa.razao_social
      ).trim();
      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          entity: "associar_contatos",
          empresa_id: assocEmpresa.id,
          empresa_nome: empresaNome,
          contato_ids: assocSelectedIds,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        onError(json?.error || "Erro ao associar contatos à empresa.");
        return;
      }
      setAssocEmpresa(null);
      onFeedback(
        `${assocSelectedIds.length} contato(s) associado(s) à empresa "${empresaNome}"!`
      );
      await onReload();
    } catch {
      onError("Falha de conexão ao salvar associação de contatos.");
    } finally {
      setSavingAssoc(false);
    }
  };

  const contatosAssocIndex = useMemo(
    () =>
      buildSearchIndex(contatos, (c) => ({
        primary: `${c.nome} ${c.sobrenome}`.trim(),
        fields: [
          { label: "Nome", value: `${c.nome} ${c.sobrenome}`.trim() },
          { label: "E-mail", value: c.email },
          { label: "Celular", value: c.celular },
          { label: "Cargo", value: c.cargo_funcao },
          { label: "Empresa", value: c.empresa },
          { label: "Origem", value: c.origem_contato },
        ],
      })),
    [contatos]
  );

  const contatosModalFiltrados = useMemo(() => {
    if (!assocSearch.trim()) return contatos;
    return runSmartSearch(contatosAssocIndex, assocSearch).map((m) => m.item);
  }, [contatos, contatosAssocIndex, assocSearch]);

  return (
    <div className="space-y-5">
      {/* KPIs Empresas */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Empresas Cadastradas
            </span>
            <Building2 className="h-4 w-4 text-[#18345B] dark:text-blue-400" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold">{empresas.length}</div>
          <p className="text-[11px] text-slate-500">Tabela empresas_CRM</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Contatos Associados
            </span>
            <UserCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold">
            {totalContatosAssociados}
          </div>
          <p className="text-[11px] text-slate-500">
            Vínculos ativos com contatos do CRM
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Consulta CNPJ Automática
            </span>
            <Sparkles className="h-4 w-4 text-[#ea580c]" />
          </div>
          <div className="mt-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-400">
            BrasilAPI • Receita Federal
          </div>
          <p className="text-[11px] text-slate-500">
            Preenchimento gratuito em 1 clique
          </p>
        </Card>
      </div>

      {/* Barra de Busca + Botão Adicionar Empresa */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base font-bold">
                Empresas do CRM
              </CardTitle>
              <CardDescription className="text-xs">
                Cadastre empresas pelo CNPJ com preenchimento automático e associe contatos do CRM.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowImportCnpjs(true)}
                className="text-xs font-semibold border-[#18345B]/30 text-[#18345B] dark:text-blue-300"
              >
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                Importar CNPJs (.xls)
              </Button>
              <Button
                size="sm"
                onClick={openNovaEmpresa}
                className="bg-[#18345B] hover:bg-[#142C52] text-white text-xs font-bold"
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Adicionar Empresa
              </Button>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
            <CrmSessionSearchBar
              value={search}
              onChange={(next) => {
                setSearch(next);
                setVisibleCount(20);
                onSearchChange?.(next);
              }}
              placeholder="Buscar qualquer trecho: nome, CNPJ, CNAE, cidade, UF, e-mail, faturamento, colaboradores..."
              totalCount={empresas.length}
              filteredCount={empresasFiltradas.length}
              className="w-full max-w-xl"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSortOrder((prev) =>
                    prev === "padrao" ? "az" : prev === "az" ? "za" : "padrao"
                  );
                  setVisibleCount(20);
                }}
                title={
                  sortOrder === "padrao"
                    ? "Classificar empresas por nome (A–Z)"
                    : sortOrder === "az"
                    ? "Ordenado de A a Z (clique para Z a A)"
                    : "Ordenado de Z a A (clique para ordem padrão)"
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide transition-colors ${
                  sortOrder !== "padrao"
                    ? "border-[#18345B]/30 bg-[#18345B]/10 text-[#18345B] dark:border-blue-500/40 dark:bg-blue-500/20 dark:text-blue-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <span>Nome</span>
                {sortOrder === "az" ? (
                  <ArrowDown className="h-3.5 w-3.5" />
                ) : sortOrder === "za" ? (
                  <ArrowUp className="h-3.5 w-3.5" />
                ) : (
                  <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
              <span className="text-xs text-slate-500">
                Exibindo <strong>{Math.min(visibleCount, empresasFiltradas.length)}</strong> de{" "}
                <strong>{empresasFiltradas.length}</strong> empresa(s)
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {empresasFiltradas.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center space-y-2.5">
              <Building2 className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Nenhuma empresa cadastrada no CRM
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Clique em <strong>Adicionar Empresa</strong> e informe o CNPJ para importar automaticamente Razão Social, CNAE, endereço e contatos.
              </p>
              <Button
                size="sm"
                onClick={openNovaEmpresa}
                className="bg-[#ea580c] hover:bg-[#ea580c]/90 text-white text-xs font-bold"
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Adicionar Primeira Empresa
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                {empresasFiltradas.slice(0, visibleCount).map((emp) => {
                const associados = (emp.contatos_ids || [])
                  .map((cid) => contatosById.get(String(cid)))
                  .filter(Boolean) as CrmContatoRef[];

                const enderecoResumo = [
                  emp.logradouro,
                  emp.numero,
                  emp.bairro,
                  emp.municipio && emp.uf
                    ? `${emp.municipio}/${emp.uf}`
                    : emp.municipio || emp.uf,
                ]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <div
                    key={String(emp.id)}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4 flex flex-col justify-between gap-3 hover:border-[#18345B]/40 transition-all"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => openEditarEmpresa(emp)}
                              title="Abrir informações da empresa"
                              className="cursor-pointer text-left text-sm font-extrabold text-slate-900 dark:text-white truncate hover:text-[#18345B] dark:hover:text-blue-400 hover:underline"
                            >
                              {emp.nome_fantasia || emp.razao_social}
                            </button>
                            {emp.situacao_cadastral && (
                              <Badge
                                variant={
                                  emp.situacao_cadastral
                                    .toUpperCase()
                                    .includes("ATIVA")
                                    ? "success"
                                    : "secondary"
                                }
                                className="text-[10px]"
                              >
                                {emp.situacao_cadastral}
                              </Badge>
                            )}
                          </div>
                          {emp.nome_fantasia &&
                            emp.razao_social &&
                            emp.nome_fantasia !== emp.razao_social && (
                              <p className="text-[11px] text-slate-500 truncate">
                                {emp.razao_social}
                              </p>
                            )}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            {emp.cnpj && (
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                                CNPJ: {emp.cnpj}
                              </span>
                            )}
                            {emp.porte && <span>• {emp.porte}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            onClick={() => openEditarEmpresa(emp)}
                            title="Editar empresa"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-rose-600 hover:bg-rose-500/10"
                            onClick={() => handleDeleteEmpresa(emp)}
                            title="Excluir empresa"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      {(emp.atividade_principal || emp.cnae) && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                          {emp.cnae && (
                            <span className="font-mono font-semibold text-[#18345B] dark:text-blue-300 mr-1.5">
                              CNAE {emp.cnae}
                            </span>
                          )}
                          {emp.atividade_principal}
                        </p>
                      )}

                      {(emp.num_colaboradores || emp.faixa_colaboradores || (emp.faturamento_anual && emp.faturamento_anual > 0)) && (
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          {(emp.num_colaboradores || emp.faixa_colaboradores) && (
                            <span className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 font-semibold text-slate-700 dark:text-slate-300">
                              Colab.:{" "}
                              {emp.num_colaboradores ? emp.num_colaboradores : ""}
                              {emp.num_colaboradores && emp.faixa_colaboradores ? " • " : ""}
                              {emp.faixa_colaboradores || ""}
                            </span>
                          )}
                          {emp.faturamento_anual && emp.faturamento_anual > 0 ? (
                            <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                              Fat. Anual: {formatBRL(emp.faturamento_anual)}
                            </span>
                          ) : null}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                        {enderecoResumo && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 shrink-0" />
                            {enderecoResumo}
                          </span>
                        )}
                        {emp.telefone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 shrink-0" />
                            {emp.telefone}
                          </span>
                        )}
                        {emp.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3 w-3 shrink-0" />
                            {emp.email}
                          </span>
                        )}
                      </div>

                      {/* Contatos Associados */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Contatos Associados ({associados.length})
                          </span>
                        </div>
                        {associados.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">
                            Nenhum contato associado ainda.
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {associados.map((c) => (
                              <span
                                key={String(c.id)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#18345B]/20 bg-[#18345B]/5 dark:bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#18345B] dark:text-blue-300"
                              >
                                {c.nome} {c.sobrenome}
                                {c.cargo_funcao ? (
                                  <span className="text-[10px] opacity-70">
                                    ({c.cargo_funcao})
                                  </span>
                                ) : null}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <span className="text-[11px] text-slate-400">
                        {emp.capital_social > 0
                          ? `Capital: ${formatBRL(emp.capital_social)}`
                          : emp.data_abertura
                          ? `Abertura: ${emp.data_abertura}`
                          : "Cadastro CRM"}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openAssociarContatos(emp)}
                        className="h-8 text-xs font-bold border-[#ea580c]/40 text-[#ea580c] hover:bg-[#ea580c]/10"
                      >
                        <Link2 className="mr-1.5 h-3.5 w-3.5" />
                        Associar Contatos
                      </Button>
                    </div>
                  </div>
                );
              })}
              </div>

              {empresasFiltradas.length > visibleCount && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleCount((c) => c + 40)}
                  >
                    Carregar mais 40 empresas ({empresasFiltradas.length - visibleCount} restantes)
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* MODAL: ADICIONAR / EDITAR EMPRESA COM CONSULTA AUTOMÁTICA DE CNPJ */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-extrabold">
                  {editingId ? "Editar Empresa (CRM)" : "Adicionar Empresa (CRM)"}
                </h2>
                <p className="text-xs text-slate-500">
                  Informe o CNPJ para buscar automaticamente os dados cadastrais da Receita Federal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEmpresa} className="mt-4 space-y-4">
              {/* Bloco Consulta CNPJ */}
              <div className="rounded-xl border border-[#18345B]/20 bg-[#18345B]/5 dark:bg-blue-950/20 p-3.5 space-y-2">
                <label className="text-xs font-bold text-[#18345B] dark:text-blue-300 block">
                  CNPJ (Busca Automática Gratuita)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={cnpj}
                    onChange={(e) => {
                      const masked = formatCnpjMask(e.target.value);
                      setCnpj(masked);
                      setCnpjError(null);
                      const digits = masked.replace(/\D/g, "");
                      if (digits.length === 14 && !editingId) {
                        void handleConsultarCnpj(digits);
                      }
                    }}
                    placeholder="00.000.000/0000-00"
                    className="h-9 font-mono text-sm flex-1"
                  />
                  <Button
                    type="button"
                    onClick={() => handleConsultarCnpj()}
                    disabled={cnpjLoading}
                    className="h-9 bg-[#ea580c] hover:bg-[#ea580c]/90 text-white text-xs font-bold shrink-0"
                  >
                    {cnpjLoading ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Consultando...
                      </>
                    ) : (
                      <>
                        <Search className="mr-1.5 h-3.5 w-3.5" />
                        Buscar Dados CNPJ
                      </>
                    )}
                  </Button>
                </div>
                {cnpjFonte && (
                  <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    ✓ Dados importados automaticamente via {cnpjFonte}!
                  </p>
                )}
                {cnpjError && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    {cnpjError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Razão Social *</label>
                  <Input
                    value={razaoSocial}
                    onChange={(e) => setRazaoSocial(e.target.value)}
                    placeholder="Razão Social da empresa"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Nome Fantasia</label>
                  <Input
                    value={nomeFantasia}
                    onChange={(e) => setNomeFantasia(e.target.value)}
                    placeholder="Nome Fantasia"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Situação Cadastral
                  </label>
                  <Input
                    value={situacao}
                    onChange={(e) => setSituacao(e.target.value)}
                    placeholder="Ex: ATIVA"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Porte</label>
                  <Input
                    value={porte}
                    onChange={(e) => setPorte(e.target.value)}
                    placeholder="Ex: DEMAIS, EPP, ME"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold">
                    Atividade Principal
                  </label>
                  <Input
                    value={atividade}
                    onChange={(e) => setAtividade(e.target.value)}
                    placeholder="Descrição da atividade econômica principal"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">CNAE</label>
                  <Input
                    value={cnae}
                    onChange={(e) => setCnae(e.target.value)}
                    placeholder="Ex: 6201501"
                    className="h-9 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Site</label>
                  <Input
                    value={site}
                    onChange={(e) => setSite(e.target.value)}
                    placeholder="https://www.empresa.com.br"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Num. Colaboradores
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={numColaboradores}
                    onChange={(e) => setNumColaboradores(e.target.value)}
                    placeholder="Ex: 150"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Faixa de Colaboradores
                  </label>
                  <Input
                    value={faixaColaboradores}
                    onChange={(e) => setFaixaColaboradores(e.target.value)}
                    placeholder="Ex: 100 a 249"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold">
                    Faturamento Anual (R$)
                  </label>
                  <Input
                    value={faturamentoAnual}
                    onChange={(e) => setFaturamentoAnual(e.target.value)}
                    placeholder="Ex: 30000000"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">E-mail</label>
                  <Input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contato@empresa.com.br"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Telefone</label>
                  <Input
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    placeholder="(11) 0000-0000"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold">CEP</label>
                  <Input
                    value={cep}
                    onChange={(e) => setCep(e.target.value)}
                    placeholder="00000-000"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-3">
                  <label className="text-xs font-semibold">Logradouro</label>
                  <Input
                    value={logradouro}
                    onChange={(e) => setLogradouro(e.target.value)}
                    placeholder="Rua / Avenida"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-1">
                  <label className="text-xs font-semibold">Número</label>
                  <Input
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    placeholder="Nº"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold">Bairro</label>
                  <Input
                    value={bairro}
                    onChange={(e) => setBairro(e.target.value)}
                    placeholder="Bairro"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-3">
                  <label className="text-xs font-semibold">Município</label>
                  <Input
                    value={municipio}
                    onChange={(e) => setMunicipio(e.target.value)}
                    placeholder="Cidade"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-1">
                  <label className="text-xs font-semibold">UF</label>
                  <Input
                    value={uf}
                    onChange={(e) => setUf(e.target.value.toUpperCase().slice(0, 2))}
                    placeholder="SP"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowModal(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving}
                  className="bg-[#18345B] hover:bg-[#142C52] text-white font-bold"
                >
                  {saving
                    ? "Salvando..."
                    : editingId
                    ? "Salvar Alterações"
                    : "Cadastrar Empresa"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ASSOCIAR CONTATOS À EMPRESA */}
      {assocEmpresa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-extrabold">
                  Associar Contatos
                </h2>
                <p className="text-xs text-slate-500">
                  Empresa:{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {assocEmpresa.nome_fantasia || assocEmpresa.razao_social}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssocEmpresa(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-3 relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={assocSearch}
                onChange={(e) => setAssocSearch(e.target.value)}
                placeholder="Buscar contato por nome, e-mail ou cargo..."
                className="pl-8 h-8 text-xs"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {contatosModalFiltrados.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Nenhum contato disponível. Cadastre contatos na sessão Contatos primeiro.
                </div>
              ) : (
                contatosModalFiltrados.map((c) => {
                  const cid = String(c.id);
                  const checked = assocSelectedIds.includes(cid);
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => toggleAssocContato(cid)}
                      className={`w-full rounded-xl border p-2.5 text-left transition flex items-center justify-between gap-2 ${
                        checked
                          ? "border-[#18345B] bg-[#18345B]/5 dark:bg-blue-950/30"
                          : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {c.nome} {c.sobrenome}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {[c.cargo_funcao, c.email, c.empresa]
                            .filter(Boolean)
                            .join(" • ") || "Sem detalhes"}
                        </div>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          checked
                            ? "border-[#18345B] bg-[#18345B] text-white"
                            : "border-slate-300 dark:border-slate-700"
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
              <span className="text-xs text-slate-500">
                <Users className="inline h-3.5 w-3.5 mr-1" />
                <strong>{assocSelectedIds.length}</strong> selecionado(s)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAssocEmpresa(null)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={savingAssoc}
                  onClick={handleSalvarAssociacao}
                  className="bg-[#ea580c] hover:bg-[#ea580c]/90 text-white font-bold"
                >
                  {savingAssoc ? "Salvando..." : "Salvar Associação"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showImportCnpjs && (
        <CrmImportCnpjsModal
          existingCnpjs={empresas.map((e) => e.cnpj)}
          onClose={() => setShowImportCnpjs(false)}
          onCompleted={async (msg) => {
            onFeedback(msg);
            await onReload();
          }}
        />
      )}
    </div>
  );
}
