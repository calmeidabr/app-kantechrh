"use client";

import React, { useMemo, useState, useRef, useEffect } from "react";
import {
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  FileText,
  Filter,
  Loader2,
  Mail,
  Paperclip,
  Phone,
  Plus,
  Search,
  StickyNote,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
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
import { CrmSessionSearchBar } from "@/components/crm/crm-smart-search";
import { buildSearchIndex, runSmartSearch } from "@/lib/crm-search";

export type CrmMovimentoTipo = "ligacao" | "email" | "anotacao";

export interface CrmMovimentoAnexo {
  id: string;
  nome: string;
  tipo: string;
  tamanho: number;
  storage_path?: string;
  url: string;
}

export interface CrmMovimentoItem {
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

export interface CrmMovimentoContatoRef {
  id: number | string;
  nome: string;
  sobrenome: string;
  email: string;
  celular: string;
  cargo_funcao: string;
  empresa: string;
}

export interface CrmMovimentoOportunidadeRef {
  id: number | string;
  numero: number;
  empresa: string;
  nome_oportunidade: string;
  status_atual: string;
  status_fechamento: string;
}

interface CrmMovimentosSectionProps {
  movimentos: CrmMovimentoItem[];
  contatos: CrmMovimentoContatoRef[];
  oportunidades: CrmMovimentoOportunidadeRef[];
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  onOpenGlobalSearch: (query: string) => void;
  onMovimentoSaved: (item: CrmMovimentoItem, isEdit: boolean) => void;
  onMovimentoDeleted: (id: number | string) => void;
}

const MESES_CURTOS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

const MESES_COMPLETOS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatDateLongBR(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ][dateObj.getDay()];
  return `${weekday}, ${String(d).padStart(2, "0")} de ${MESES_COMPLETOS[m - 1]} de ${y}`;
}

function formatDateShortBR(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeStr(s: string): string {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getTipoMeta(tipo: CrmMovimentoTipo) {
  switch (tipo) {
    case "ligacao":
      return {
        label: "Ligação",
        shortLabel: "Ligação",
        badgeClass:
          "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        pillClass:
          "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25",
        dotClass: "bg-emerald-500",
        icon: Phone,
      };
    case "email":
      return {
        label: "E-mail",
        shortLabel: "E-mail",
        badgeClass:
          "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300",
        pillClass:
          "bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-500/25",
        dotClass: "bg-sky-500",
        icon: Mail,
      };
    case "anotacao":
    default:
      return {
        label: "Anotação Importante",
        shortLabel: "Anotação",
        badgeClass:
          "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300",
        pillClass:
          "bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30",
        dotClass: "bg-amber-500",
        icon: StickyNote,
      };
  }
}

export function CrmMovimentosSection({
  movimentos,
  contatos,
  oportunidades,
  searchQuery,
  onSearchQueryChange,
  onOpenGlobalSearch,
  onMovimentoSaved,
  onMovimentoDeleted,
}: CrmMovimentosSectionProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const initialDate = useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [tipoFilter, setTipoFilter] = useState<"todos" | CrmMovimentoTipo>("todos");
  const [panelMode, setPanelMode] = useState<"dia" | "mes">("dia");
  const [headerAddMenuOpen, setHeaderAddMenuOpen] = useState(false);
  const [panelAddMenuOpen, setPanelAddMenuOpen] = useState(false);

  const headerAddMenuRef = useRef<HTMLDivElement | null>(null);
  const panelAddMenuRef = useRef<HTMLDivElement | null>(null);
  const dayPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!headerAddMenuOpen && !panelAddMenuOpen) return;
    function handleOutside(ev: MouseEvent) {
      const target = ev.target as Node;
      if (
        headerAddMenuOpen &&
        headerAddMenuRef.current &&
        !headerAddMenuRef.current.contains(target)
      ) {
        setHeaderAddMenuOpen(false);
      }
      if (
        panelAddMenuOpen &&
        panelAddMenuRef.current &&
        !panelAddMenuRef.current.contains(target)
      ) {
        setPanelAddMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [headerAddMenuOpen, panelAddMenuOpen]);

  // Modal de criação / edição
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [formTipo, setFormTipo] = useState<CrmMovimentoTipo>("ligacao");
  const [formData, setFormData] = useState<string>(todayIso);
  const [formHora, setFormHora] = useState<string>("");
  const [formTitulo, setFormTitulo] = useState<string>("");
  const [formDescricao, setFormDescricao] = useState<string>("");
  const [formContatoId, setFormContatoId] = useState<string>("");
  const [formOportunidadeId, setFormOportunidadeId] = useState<string>("");
  const [formAnexos, setFormAnexos] = useState<CrmMovimentoAnexo[]>([]);
  const [uploadingAnexo, setUploadingAnexo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Buscas internas nos seletores de Contato e Oportunidade do modal
  const [contatoPickerQuery, setContatoPickerQuery] = useState("");
  const [contatoPickerOpen, setContatoPickerOpen] = useState(false);
  const [opPickerQuery, setOpPickerQuery] = useState("");
  const [opPickerOpen, setOpPickerOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Índice de busca inteligente para movimentos
  const indexedMovimentos = useMemo(
    () =>
      buildSearchIndex(movimentos, (m) => ({
        primary: m.titulo || m.contato_nome || "Movimento",
        fields: [
          { label: "Tipo", value: getTipoMeta(m.tipo).label },
          { label: "Título", value: m.titulo },
          { label: "Descrição", value: m.descricao },
          { label: "Contato", value: m.contato_nome },
          { label: "Empresa", value: m.empresa_nome },
          { label: "Oportunidade", value: m.oportunidade_nome },
          { label: "Data", value: `${m.data_movimento} ${formatDateShortBR(m.data_movimento)}` },
          { label: "Autor", value: m.criado_por },
          {
            label: "Anexos",
            value: (m.anexos || []).map((a) => a.nome).join(" "),
          },
        ],
      })),
    [movimentos]
  );

  // Movimentos filtrados por tipo + busca inteligente
  const filteredMovimentos = useMemo<CrmMovimentoItem[]>(() => {
    const byType =
      tipoFilter === "todos"
        ? indexedMovimentos
        : indexedMovimentos.filter((entry) => entry.item.tipo === tipoFilter);
    if (!searchQuery.trim()) {
      return byType.map((entry) => entry.item);
    }
    return runSmartSearch(byType, searchQuery).map((match) => match.item);
  }, [indexedMovimentos, tipoFilter, searchQuery]);

  // Agrupamento por data YYYY-MM-DD
  const movimentosByDate = useMemo(() => {
    const map = new Map<string, CrmMovimentoItem[]>();
    for (const m of filteredMovimentos) {
      const key = m.data_movimento || "";
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(m);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.hora_movimento || "99:99").localeCompare(b.hora_movimento || "99:99"));
    }
    return map;
  }, [filteredMovimentos]);

  // Contagem por mês no ano exibido
  const monthCounts = useMemo(() => {
    const counts = new Array(12).fill(0);
    const prefix = `${viewYear}-`;
    for (const m of filteredMovimentos) {
      if (m.data_movimento?.startsWith(prefix)) {
        const monthIdx = Number(m.data_movimento.slice(5, 7)) - 1;
        if (monthIdx >= 0 && monthIdx < 12) counts[monthIdx] += 1;
      }
    }
    return counts;
  }, [filteredMovimentos, viewYear]);

  // Contagens por tipo (globais)
  const countsByType = useMemo(() => {
    let ligacao = 0;
    let email = 0;
    let anotacao = 0;
    for (const m of movimentos) {
      if (m.tipo === "ligacao") ligacao++;
      else if (m.tipo === "email") email++;
      else anotacao++;
    }
    return { total: movimentos.length, ligacao, email, anotacao };
  }, [movimentos]);

  // Células do calendário do mês (42 células: 6 semanas x 7 dias)
  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      iso: string;
      day: number;
      inCurrentMonth: boolean;
    }> = [];

    // Dias do mês anterior
    const prevMonthDate = new Date(viewYear, viewMonth - 1, 1);
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      cells.push({
        iso: toIsoDate(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), d),
        day: d,
        inCurrentMonth: false,
      });
    }

    // Dias do mês atual
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: toIsoDate(viewYear, viewMonth, d),
        day: d,
        inCurrentMonth: true,
      });
    }

    // Completar até 42 células (ou 35 se couber em 5 semanas)
    const totalCells = cells.length <= 35 ? 35 : 42;
    const nextMonthDate = new Date(viewYear, viewMonth + 1, 1);
    let nextDay = 1;
    while (cells.length < totalCells) {
      cells.push({
        iso: toIsoDate(nextMonthDate.getFullYear(), nextMonthDate.getMonth(), nextDay),
        day: nextDay,
        inCurrentMonth: false,
      });
      nextDay++;
    }

    return cells;
  }, [viewYear, viewMonth]);

  // Movimentos exibidos no painel lateral
  const panelMovimentos = useMemo(() => {
    if (searchQuery.trim()) {
      return filteredMovimentos;
    }
    if (panelMode === "mes") {
      const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;
      return filteredMovimentos
        .filter((m) => m.data_movimento.startsWith(monthPrefix))
        .sort((a, b) => {
          const cmp = a.data_movimento.localeCompare(b.data_movimento);
          if (cmp !== 0) return cmp;
          return (a.hora_movimento || "99:99").localeCompare(b.hora_movimento || "99:99");
        });
    }
    return movimentosByDate.get(selectedDate) || [];
  }, [searchQuery, filteredMovimentos, panelMode, viewYear, viewMonth, movimentosByDate, selectedDate]);

  // Contato e oportunidade selecionados no modal
  const selectedContatoObj = useMemo(
    () => contatos.find((c) => String(c.id) === String(formContatoId)) || null,
    [contatos, formContatoId]
  );

  const selectedOpObj = useMemo(
    () => oportunidades.find((o) => String(o.id) === String(formOportunidadeId)) || null,
    [oportunidades, formOportunidadeId]
  );

  // Lista filtrada de contatos no picker do modal
  const filteredContatoOptions = useMemo(() => {
    const q = normalizeStr(contatoPickerQuery);
    const list = q
      ? contatos.filter((c) => {
          const hay = normalizeStr(
            `${c.nome} ${c.sobrenome} ${c.empresa} ${c.email} ${c.cargo_funcao}`
          );
          return q.split(/\s+/).every((tok) => hay.includes(tok));
        })
      : contatos;
    return list.slice(0, 60);
  }, [contatos, contatoPickerQuery]);

  // Lista filtrada de oportunidades no picker do modal (prioriza mesma empresa do contato)
  const filteredOpOptions = useMemo(() => {
    const q = normalizeStr(opPickerQuery);
    const empNorm = normalizeStr(selectedContatoObj?.empresa || "");
    const list = q
      ? oportunidades.filter((o) => {
          const hay = normalizeStr(
            `#${o.numero} ${o.nome_oportunidade} ${o.empresa} ${o.status_atual}`
          );
          return q.split(/\s+/).every((tok) => hay.includes(tok));
        })
      : oportunidades;

    return [...list]
      .sort((a, b) => {
        const aMatch = empNorm && normalizeStr(a.empresa) === empNorm ? 1 : 0;
        const bMatch = empNorm && normalizeStr(b.empresa) === empNorm ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
        return Number(b.numero) - Number(a.numero);
      })
      .slice(0, 60);
  }, [oportunidades, opPickerQuery, selectedContatoObj]);

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleGoToday() {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(getTodayIso());
    setPanelMode("dia");
  }

  function openNewModal(tipo: CrmMovimentoTipo, dateIso?: string) {
    setEditingId(null);
    setFormTipo(tipo);
    setFormData(dateIso || selectedDate || todayIso);
    setFormHora("");
    setFormTitulo("");
    setFormDescricao("");
    setFormContatoId("");
    setFormOportunidadeId("");
    setFormAnexos([]);
    setContatoPickerQuery("");
    setOpPickerQuery("");
    setContatoPickerOpen(false);
    setOpPickerOpen(false);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(item: CrmMovimentoItem) {
    setEditingId(item.id);
    setFormTipo(item.tipo);
    setFormData(item.data_movimento || todayIso);
    setFormHora(item.hora_movimento || "");
    setFormTitulo(item.titulo || "");
    setFormDescricao(item.descricao || "");
    setFormContatoId(item.contato_id || "");
    setFormOportunidadeId(item.oportunidade_id || "");
    setFormAnexos(item.anexos || []);
    setContatoPickerQuery("");
    setOpPickerQuery("");
    setContatoPickerOpen(false);
    setOpPickerOpen(false);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleUploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setFormError(null);
    setUploadingAnexo(true);

    try {
      const uploaded: CrmMovimentoAnexo[] = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/crm/movimentos/anexo", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.anexo) {
          throw new Error(data.error || `Falha ao anexar "${file.name}".`);
        }
        uploaded.push(data.anexo as CrmMovimentoAnexo);
      }
      setFormAnexos((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao anexar documento."
      );
    } finally {
      setUploadingAnexo(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSubmitMovimento(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!formData) {
      setFormError("Selecione a data do movimento.");
      return;
    }

    if (!formContatoId) {
      setFormError("Selecione pelo menos um contato para associar ao movimento.");
      return;
    }

    setSaving(true);
    try {
      const contatoNome = selectedContatoObj
        ? `${selectedContatoObj.nome} ${selectedContatoObj.sobrenome}`.trim()
        : "";
      const empresaNome = selectedContatoObj?.empresa || selectedOpObj?.empresa || "";
      const opNome = selectedOpObj
        ? `#${String(selectedOpObj.numero).padStart(4, "0")} — ${selectedOpObj.nome_oportunidade}`
        : "";

      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "movimento",
          id: editingId || undefined,
          tipo: formTipo,
          data_movimento: formData,
          hora_movimento: formHora,
          titulo: formTitulo,
          descricao: formDescricao,
          contato_id: formContatoId,
          contato_nome: contatoNome,
          empresa_nome: empresaNome,
          oportunidade_id: formOportunidadeId,
          oportunidade_nome: opNome,
          anexos: formTipo === "anotacao" ? formAnexos : [],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.item) {
        throw new Error(data.error || "Não foi possível salvar o movimento.");
      }

      const savedItem = data.item as CrmMovimentoItem;
      onMovimentoSaved(savedItem, Boolean(editingId));

      // Sincroniza o calendário para a data salva
      if (/^\d{4}-\d{2}-\d{2}$/.test(savedItem.data_movimento)) {
        const [y, m] = savedItem.data_movimento.split("-").map(Number);
        setViewYear(y);
        setViewMonth(m - 1);
        setSelectedDate(savedItem.data_movimento);
        setPanelMode("dia");
      }

      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao salvar movimento."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteMovimento(item: CrmMovimentoItem) {
    if (!confirm(`Deseja excluir o movimento "${item.titulo}"?`)) return;
    setDeletingId(String(item.id));
    try {
      const res = await fetch(
        `/api/crm?entity=movimento&id=${encodeURIComponent(String(item.id))}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao excluir movimento.");
      }
      onMovimentoDeleted(item.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Erro ao excluir movimento.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho limpo com botão + (abre seleção dos 3 movimentos) + Busca */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardHeader className="p-3.5 sm:p-6 pb-3 sm:pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 shrink-0 text-[#18345B] dark:text-blue-400" />
                Agenda de Movimentos
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs">
                Organize ligações, e-mails e anotações importantes por data, vinculados a contatos e oportunidades.
              </CardDescription>
            </div>

            {/* Botão único + que revela as 3 opções ao clicar */}
            <div ref={headerAddMenuRef} className="relative shrink-0">
              <Button
                type="button"
                size="sm"
                onClick={() => setHeaderAddMenuOpen((prev) => !prev)}
                aria-expanded={headerAddMenuOpen}
                title="Adicionar novo movimento"
                className="h-9 rounded-xl bg-[#18345B] px-3 text-xs font-bold text-white shadow-sm hover:bg-[#132948] dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                <Plus
                  className={`h-4 w-4 transition-transform duration-150 ${
                    headerAddMenuOpen ? "rotate-45" : ""
                  }`}
                />
                <span className="ml-1.5 hidden sm:inline">Novo Movimento</span>
              </Button>

              {headerAddMenuOpen && (
                <div className="absolute right-0 top-11 z-40 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Selecione o movimento
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderAddMenuOpen(false);
                      openNewModal("ligacao");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <Phone className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Ligação
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Registrar chamada ou retorno
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHeaderAddMenuOpen(false);
                      openNewModal("email");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-sky-50 dark:hover:bg-sky-950/30"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
                      <Mail className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        E-mail
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Registrar envio ou resposta
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHeaderAddMenuOpen(false);
                      openNewModal("anotacao");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-amber-50 dark:hover:bg-amber-950/30"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300">
                      <StickyNote className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Anotação Importante
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Permite anexar documentos
                      </p>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex-1">
              <CrmSessionSearchBar
                value={searchQuery}
                onChange={onSearchQueryChange}
                placeholder="Buscar por contato, empresa, oportunidade, assunto, data ou anexo..."
                totalCount={movimentos.length}
                filteredCount={filteredMovimentos.length}
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              <span className="mr-1 hidden shrink-0 items-center text-[11px] font-medium text-slate-400 sm:inline-flex">
                <Filter className="mr-1 h-3 w-3" />
                Tipo:
              </span>
              {(
                [
                  { id: "todos", label: "Todos", count: countsByType.total },
                  { id: "ligacao", label: "Ligações", count: countsByType.ligacao },
                  { id: "email", label: "E-mails", count: countsByType.email },
                  { id: "anotacao", label: "Anotações", count: countsByType.anotacao },
                ] as const
              ).map((tab) => {
                const active = tipoFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTipoFilter(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? "bg-[#18345B] text-white dark:bg-blue-600"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {tab.label}
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Grid Principal: Calendário (esquerda) + Detalhes do Dia / Lista (direita) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* CALENDÁRIO MENSAL */}
        <Card className="border-slate-200/80 dark:border-slate-800 xl:col-span-8">
          <CardHeader className="p-3.5 sm:p-6 pb-3 sm:pb-3">
            {/* Navegação de Ano e Mês */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center justify-between gap-2 sm:justify-start">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 sm:h-8 sm:w-8"
                  onClick={handlePrevMonth}
                  title="Mês anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="min-w-[150px] text-center">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {MESES_COMPLETOS[viewMonth]} {viewYear}
                  </h3>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 sm:h-8 sm:w-8"
                  onClick={handleNextMonth}
                  title="Próximo mês"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex items-center justify-center gap-1.5 sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 flex-1 text-xs sm:flex-none"
                  onClick={() => setViewYear((y) => y - 1)}
                >
                  {viewYear - 1}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 flex-1 text-xs font-semibold text-[#18345B] dark:text-blue-400 sm:flex-none"
                  onClick={handleGoToday}
                >
                  Hoje
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 flex-1 text-xs sm:flex-none"
                  onClick={() => setViewYear((y) => y + 1)}
                >
                  {viewYear + 1}
                </Button>
              </div>
            </div>

            {/* Barra rápida dos 12 meses (scroll horizontal suave no mobile, grade no desktop) */}
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-6 sm:gap-1 sm:overflow-visible sm:pb-0 md:grid-cols-12">
              {MESES_CURTOS.map((label, idx) => {
                const isActive = idx === viewMonth;
                const count = monthCounts[idx];
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setViewMonth(idx)}
                    className={`relative flex min-w-[52px] shrink-0 flex-col items-center justify-center rounded-lg border py-1.5 text-[11px] font-semibold transition-all sm:min-w-0 ${
                      isActive
                        ? "border-[#18345B] bg-[#18345B] text-white shadow-sm dark:border-blue-500 dark:bg-blue-600"
                        : "border-slate-200/70 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span>{label}</span>
                    {count > 0 && (
                      <span
                        className={`mt-0.5 rounded-full px-1.5 text-[9px] font-bold leading-tight ${
                          isActive
                            ? "bg-white/25 text-white"
                            : "bg-[#18345B]/10 text-[#18345B] dark:bg-blue-500/20 dark:text-blue-300"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </CardHeader>

          <CardContent className="px-2.5 pb-3.5 pt-0 sm:px-6 sm:pb-6">
            {/* Cabeçalho dos dias da semana */}
            <div className="grid grid-cols-7 gap-1 pb-1.5 text-center">
              {DIAS_SEMANA.map((d) => (
                <div
                  key={d}
                  className="py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:text-[11px]"
                >
                  {d}
                </div>
              ))}
            </div>

            {/* Grade dos dias (compacta com indicadores coloridos no mobile, rica no desktop) */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const dayEvents = movimentosByDate.get(cell.iso) || [];
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDate;

                return (
                  <div
                    key={cell.iso}
                    onClick={() => {
                      setSelectedDate(cell.iso);
                      setPanelMode("dia");
                      if (!cell.inCurrentMonth) {
                        const [y, m] = cell.iso.split("-").map(Number);
                        setViewYear(y);
                        setViewMonth(m - 1);
                      }
                      if (typeof window !== "undefined" && window.innerWidth < 1280) {
                        setTimeout(() => {
                          dayPanelRef.current?.scrollIntoView({
                            behavior: "smooth",
                            block: "nearest",
                          });
                        }, 60);
                      }
                    }}
                    className={`group relative flex min-h-[54px] cursor-pointer flex-col items-center rounded-xl border p-1 transition-all sm:min-h-[96px] sm:items-stretch sm:p-1.5 ${
                      isSelected
                        ? "border-[#18345B] bg-[#18345B]/[0.06] ring-1 ring-[#18345B]/30 dark:border-blue-500 dark:bg-blue-500/10"
                        : cell.inCurrentMonth
                        ? "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-slate-900/60"
                        : "border-slate-100 bg-slate-50/50 text-slate-400 dark:border-slate-900 dark:bg-slate-950/20 dark:text-slate-600"
                    }`}
                  >
                    <div className="flex w-full items-center justify-center sm:justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                          isToday
                            ? "bg-[#18345B] text-white dark:bg-blue-600"
                            : isSelected
                            ? "bg-[#18345B]/15 text-[#18345B] dark:bg-blue-500/20 dark:text-blue-300"
                            : cell.inCurrentMonth
                            ? "text-slate-700 dark:text-slate-200"
                            : "text-slate-400 dark:text-slate-600"
                        }`}
                      >
                        {cell.day}
                      </span>

                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedDate(cell.iso);
                          openNewModal("ligacao", cell.iso);
                        }}
                        title={`Adicionar movimento em ${formatDateShortBR(cell.iso)}`}
                        className="hidden h-5 w-5 items-center justify-center rounded-md text-slate-400 hover:bg-[#18345B] hover:text-white sm:group-hover:inline-flex"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    {/* Mobile (< sm): pontos coloridos por tipo de movimento */}
                    {dayEvents.length > 0 && (
                      <div className="mt-1 flex flex-wrap items-center justify-center gap-0.5 sm:hidden">
                        {dayEvents.slice(0, 4).map((ev) => {
                          const meta = getTipoMeta(ev.tipo);
                          return (
                            <span
                              key={String(ev.id)}
                              className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                            />
                          );
                        })}
                        {dayEvents.length > 4 && (
                          <span className="text-[8px] font-bold text-slate-500">
                            +{dayEvents.length - 4}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Desktop (>= sm): chips com nome do contato e ícone */}
                    <div className="mt-1 hidden flex-1 flex-col gap-0.5 overflow-hidden sm:flex">
                      {dayEvents.slice(0, 3).map((ev) => {
                        const meta = getTipoMeta(ev.tipo);
                        const Icon = meta.icon;
                        return (
                          <div
                            key={String(ev.id)}
                            className={`flex items-center gap-1 truncate rounded px-1 py-0.5 text-[10px] font-medium leading-tight ${meta.pillClass}`}
                            title={`${meta.label}: ${ev.titulo} (${ev.contato_nome})`}
                          >
                            <Icon className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">
                              {ev.contato_nome || ev.titulo}
                            </span>
                            {ev.anexos && ev.anexos.length > 0 && (
                              <Paperclip className="ml-auto h-2.5 w-2.5 shrink-0 opacity-75" />
                            )}
                          </div>
                        );
                      })}
                      {dayEvents.length > 3 && (
                        <div className="px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          +{dayEvents.length - 3} mais
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Legenda compacta no mobile */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[10px] text-slate-500 sm:hidden">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Ligação
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                E-mail
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Anotação
              </span>
            </div>
          </CardContent>
        </Card>

        {/* PAINEL LATERAL: MOVIMENTOS DO DIA / MÊS / BUSCA */}
        <Card
          ref={dayPanelRef}
          className="flex flex-col border-slate-200/80 dark:border-slate-800 xl:col-span-4"
        >
          <CardHeader className="p-3.5 sm:p-6 pb-3 sm:pb-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <CardTitle className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {searchQuery.trim()
                    ? `Resultados para "${searchQuery}"`
                    : panelMode === "mes"
                    ? `Movimentos de ${MESES_COMPLETOS[viewMonth]}/${viewYear}`
                    : formatDateLongBR(selectedDate)}
                </CardTitle>
                <CardDescription className="mt-0.5 text-xs">
                  {panelMovimentos.length === 0
                    ? "Nenhum movimento registrado."
                    : `${panelMovimentos.length} movimento${panelMovimentos.length > 1 ? "s" : ""}`}
                </CardDescription>
              </div>

              {!searchQuery.trim() && (
                <div className="flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setPanelMode("dia")}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      panelMode === "dia"
                        ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    Dia
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelMode("mes")}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      panelMode === "mes"
                        ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    Mês
                  </button>
                </div>
              )}
            </div>

            {/* Botão + do dia: revela as 3 opções ao clicar */}
            <div ref={panelAddMenuRef} className="relative mt-2">
              <Button
                type="button"
                size="sm"
                onClick={() => setPanelAddMenuOpen((prev) => !prev)}
                aria-expanded={panelAddMenuOpen}
                className="h-9 w-full bg-[#18345B] text-xs font-semibold text-white hover:bg-[#132948] dark:bg-blue-600 dark:hover:bg-blue-700 sm:h-8"
              >
                <Plus
                  className={`mr-1.5 h-3.5 w-3.5 transition-transform duration-150 ${
                    panelAddMenuOpen ? "rotate-45" : ""
                  }`}
                />
                Adicionar em {formatDateShortBR(selectedDate)}
              </Button>

              {panelAddMenuOpen && (
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50/90 p-1.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => {
                      setPanelAddMenuOpen(false);
                      openNewModal("ligacao", selectedDate);
                    }}
                    className="flex flex-col items-center gap-1 rounded-lg border border-emerald-500/30 bg-white px-2 py-2 text-[11px] font-bold text-emerald-700 transition-colors hover:bg-emerald-50 dark:bg-slate-950 dark:text-emerald-300"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Ligação
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPanelAddMenuOpen(false);
                      openNewModal("email", selectedDate);
                    }}
                    className="flex flex-col items-center gap-1 rounded-lg border border-sky-500/30 bg-white px-2 py-2 text-[11px] font-bold text-sky-700 transition-colors hover:bg-sky-50 dark:bg-slate-950 dark:text-sky-300"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    E-mail
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPanelAddMenuOpen(false);
                      openNewModal("anotacao", selectedDate);
                    }}
                    className="flex flex-col items-center gap-1 rounded-lg border border-amber-500/30 bg-white px-2 py-2 text-[11px] font-bold text-amber-800 transition-colors hover:bg-amber-50 dark:bg-slate-950 dark:text-amber-300"
                  >
                    <StickyNote className="h-3.5 w-3.5" />
                    Anotação
                  </button>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="flex-1 space-y-2.5 overflow-y-auto px-3.5 pb-4 pt-0 sm:px-6 sm:pb-6 xl:max-h-[620px]">
            {panelMovimentos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center dark:border-slate-800 dark:bg-slate-900/30">
                <Calendar className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {searchQuery.trim()
                    ? "Nenhum movimento encontrado para essa busca."
                    : "Nenhum movimento agendado para esta data."}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Registre uma ligação, e-mail ou anotação importante vinculada a um contato.
                </p>
                {searchQuery.trim() && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenGlobalSearch(searchQuery)}
                    className="mt-3 h-7 text-[11px]"
                  >
                    <Search className="mr-1 h-3 w-3" />
                    Buscar &ldquo;{searchQuery}&rdquo; em todo o CRM
                  </Button>
                )}
              </div>
            ) : (
              panelMovimentos.map((item) => {
                const meta = getTipoMeta(item.tipo);
                const Icon = meta.icon;
                return (
                  <div
                    key={String(item.id)}
                    className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs transition-all hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={`gap-1 px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                        >
                          <Icon className="h-3 w-3" />
                          {meta.label}
                        </Badge>
                        {(panelMode === "mes" || searchQuery.trim()) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (/^\d{4}-\d{2}-\d{2}$/.test(item.data_movimento)) {
                                const [y, m] = item.data_movimento.split("-").map(Number);
                                setViewYear(y);
                                setViewMonth(m - 1);
                                setSelectedDate(item.data_movimento);
                                setPanelMode("dia");
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <Calendar className="h-2.5 w-2.5" />
                            {formatDateShortBR(item.data_movimento)}
                          </button>
                        )}
                        {item.hora_movimento && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-500">
                            <Clock className="h-2.5 w-2.5" />
                            {item.hora_movimento}
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Editar movimento"
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === String(item.id)}
                          onClick={() => handleDeleteMovimento(item)}
                          title="Excluir movimento"
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          {deletingId === String(item.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <h4 className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
                      {item.titulo}
                    </h4>

                    {item.descricao && (
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.descricao}
                      </p>
                    )}

                    {/* Vínculos: Contato + Oportunidade */}
                    <div className="mt-2.5 flex flex-col gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                      <div className="flex max-w-full items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        <User className="h-3 w-3 shrink-0 text-[#18345B] dark:text-blue-400" />
                        <span className="shrink-0 font-semibold">
                          {item.contato_nome || `Contato #${item.contato_id}`}
                        </span>
                        {item.empresa_nome && (
                          <span
                            className="truncate text-slate-500 dark:text-slate-400"
                            title={item.empresa_nome}
                          >
                            · {item.empresa_nome}
                          </span>
                        )}
                      </div>

                      {item.oportunidade_id && (
                        <div className="flex max-w-full items-center gap-1.5 rounded-md bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                          <Briefcase className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {item.oportunidade_nome || `Oportunidade #${item.oportunidade_id}`}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Anexos (Anotação Importante) */}
                    {item.anexos && item.anexos.length > 0 && (
                      <div className="mt-2 space-y-1 rounded-lg bg-amber-50/70 p-2 dark:bg-amber-950/20">
                        <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                          <Paperclip className="h-3 w-3" />
                          Documentos anexados ({item.anexos.length})
                        </div>
                        {item.anexos.map((anexo) => (
                          <a
                            key={anexo.id}
                            href={anexo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={anexo.nome}
                            className="flex items-center justify-between gap-2 rounded-md border border-amber-200/80 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-amber-400 hover:text-amber-900 dark:border-amber-900/40 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <span className="flex min-w-0 items-center gap-1.5 truncate">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                              <span className="truncate">{anexo.nome}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1 text-[10px] text-slate-400">
                              {formatFileSize(anexo.tamanho)}
                              <Download className="h-3 w-3" />
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* MODAL: ADICIONAR / EDITAR MOVIMENTO (Bottom-sheet no mobile, centralizado no desktop) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => !saving && setModalOpen(false)}
        >
          <div
            className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800 sm:px-5 sm:py-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {editingId ? "Editar Movimento" : "Novo Movimento na Agenda"}
                </h3>
                <p className="text-xs text-slate-500">
                  Associe obrigatoriamente a um contato (e opcionalmente a uma oportunidade).
                </p>
              </div>
              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitMovimento}
              className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
            >
              {/* Seletor dos 3 tipos de movimento */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Tipo de movimento *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: "ligacao" as const,
                        label: "Ligação",
                        desc: "Registro de chamada",
                        icon: Phone,
                        activeClass:
                          "border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200",
                      },
                      {
                        id: "email" as const,
                        label: "E-mail",
                        desc: "Troca de e-mails",
                        icon: Mail,
                        activeClass:
                          "border-sky-500 bg-sky-50 text-sky-800 ring-1 ring-sky-500/30 dark:bg-sky-950/40 dark:text-sky-200",
                      },
                      {
                        id: "anotacao" as const,
                        label: "Anotação",
                        desc: "Com anexos",
                        icon: StickyNote,
                        activeClass:
                          "border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200",
                      },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = formTipo === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormTipo(opt.id)}
                        className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition-all ${
                          isSelected
                            ? opt.activeClass
                            : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="mt-1 text-xs font-bold">{opt.label}</span>
                        <span className="text-[10px] opacity-75">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Data e Hora */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Data *
                  </label>
                  <Input
                    type="date"
                    required
                    value={formData}
                    onChange={(e) => setFormData(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Horário (opcional)
                  </label>
                  <Input
                    type="time"
                    value={formHora}
                    onChange={(e) => setFormHora(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              {/* Contato associado (OBRIGATÓRIO) */}
              <div className="relative">
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Contato associado *{" "}
                  <span className="font-normal text-slate-400">(obrigatório)</span>
                </label>

                {selectedContatoObj ? (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-50/50 px-3 py-2 dark:bg-emerald-950/20">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {`${selectedContatoObj.nome} ${selectedContatoObj.sobrenome}`.trim()}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {[selectedContatoObj.empresa, selectedContatoObj.cargo_funcao, selectedContatoObj.email]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-slate-500 hover:text-rose-600"
                      onClick={() => {
                        setFormContatoId("");
                        setContatoPickerOpen(true);
                      }}
                    >
                      Trocar
                    </Button>
                  </div>
                ) : (
                  <div>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        value={contatoPickerQuery}
                        onFocus={() => setContatoPickerOpen(true)}
                        onChange={(e) => {
                          setContatoPickerQuery(e.target.value);
                          setContatoPickerOpen(true);
                        }}
                        placeholder="Pesquisar contato por nome, empresa ou e-mail..."
                        className="h-9 pl-8 text-xs"
                      />
                    </div>

                    {contatoPickerOpen && (
                      <div className="mt-1 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                        {filteredContatoOptions.length === 0 ? (
                          <p className="p-3 text-center text-xs text-slate-400">
                            Nenhum contato encontrado.
                          </p>
                        ) : (
                          filteredContatoOptions.map((c) => (
                            <button
                              key={String(c.id)}
                              type="button"
                              onClick={() => {
                                setFormContatoId(String(c.id));
                                setContatoPickerOpen(false);
                                setContatoPickerQuery("");
                              }}
                              className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900 dark:text-white">
                                  {`${c.nome} ${c.sobrenome}`.trim()}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {[c.empresa, c.cargo_funcao].filter(Boolean).join(" · ") ||
                                    c.email ||
                                    "Sem empresa"}
                                </p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Oportunidade associada (OPCIONAL) */}
              <div className="relative">
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Oportunidade associada{" "}
                  <span className="font-normal text-slate-400">
                    (opcional — pode vincular junto com o contato)
                  </span>
                </label>

                {selectedOpObj ? (
                  <div className="flex items-center justify-between rounded-xl border border-indigo-500/40 bg-indigo-50/50 px-3 py-2 dark:bg-indigo-950/20">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        #{String(selectedOpObj.numero).padStart(4, "0")} —{" "}
                        {selectedOpObj.nome_oportunidade}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {selectedOpObj.empresa} · {selectedOpObj.status_atual}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-slate-500 hover:text-rose-600"
                      onClick={() => setFormOportunidadeId("")}
                    >
                      Remover
                    </Button>
                  </div>
                ) : (
                  <div>
                    <div className="relative">
                      <Briefcase className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        value={opPickerQuery}
                        onFocus={() => setOpPickerOpen(true)}
                        onChange={(e) => {
                          setOpPickerQuery(e.target.value);
                          setOpPickerOpen(true);
                        }}
                        placeholder="Opcional: buscar oportunidade por número, nome ou empresa..."
                        className="h-9 pl-8 text-xs"
                      />
                    </div>

                    {opPickerOpen && (
                      <div className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                        <button
                          type="button"
                          onClick={() => {
                            setFormOportunidadeId("");
                            setOpPickerOpen(false);
                          }}
                          className="w-full border-b border-slate-100 px-3 py-2 text-left text-xs italic text-slate-400 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                        >
                          Nenhuma oportunidade vinculada
                        </button>
                        {filteredOpOptions.length === 0 ? (
                          <p className="p-3 text-center text-xs text-slate-400">
                            Nenhuma oportunidade cadastrada encontrada.
                          </p>
                        ) : (
                          filteredOpOptions.map((o) => {
                            const sameCompany =
                              selectedContatoObj?.empresa &&
                              normalizeStr(o.empresa) ===
                                normalizeStr(selectedContatoObj.empresa);
                            return (
                              <button
                                key={String(o.id)}
                                type="button"
                                onClick={() => {
                                  setFormOportunidadeId(String(o.id));
                                  setOpPickerOpen(false);
                                  setOpPickerQuery("");
                                }}
                                className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900 dark:text-white">
                                    #{String(o.numero).padStart(4, "0")} — {o.nome_oportunidade}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500">
                                    {o.empresa} · {o.status_atual}
                                  </p>
                                </div>
                                {sameCompany && (
                                  <Badge
                                    variant="outline"
                                    className="ml-2 shrink-0 border-emerald-500/40 bg-emerald-500/10 text-[9px] text-emerald-700"
                                  >
                                    Mesma empresa
                                  </Badge>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Assunto / Título */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Assunto / Título
                </label>
                <Input
                  value={formTitulo}
                  onChange={(e) => setFormTitulo(e.target.value)}
                  placeholder={
                    formTipo === "ligacao"
                      ? "Ex.: Ligação de follow-up sobre proposta"
                      : formTipo === "email"
                      ? "Ex.: Envio de apresentação comercial"
                      : "Ex.: Ata de reunião / Documentos enviados"
                  }
                  className="h-9 text-xs"
                />
              </div>

              {/* Descrição / Detalhes */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Detalhes / Observações
                </label>
                <textarea
                  rows={3}
                  value={formDescricao}
                  onChange={(e) => setFormDescricao(e.target.value)}
                  placeholder="Descreva o resumo da ligação, conteúdo do e-mail ou pontos importantes da anotação..."
                  className="w-full rounded-md border border-slate-200 bg-transparent px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#18345B] focus:ring-1 focus:ring-[#18345B] dark:border-slate-700 dark:text-white"
                />
              </div>

              {/* Anexos (somente para Anotação Importante) */}
              {formTipo === "anotacao" && (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3 dark:border-amber-900/40 dark:bg-amber-950/15">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                        <Paperclip className="h-3.5 w-3.5" />
                        Anexar documentos
                      </p>
                      <p className="text-[11px] text-amber-800/75 dark:text-amber-300/75">
                        PDF, Word, Excel, PowerPoint, imagens ou TXT (até 10 MB por arquivo).
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp,.zip"
                      className="hidden"
                      onChange={(e) => handleUploadFiles(e.target.files)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={uploadingAnexo}
                      onClick={() => fileInputRef.current?.click()}
                      className="h-8 border-amber-400 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
                    >
                      {uploadingAnexo ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      {uploadingAnexo ? "Enviando..." : "Selecionar arquivos"}
                    </Button>
                  </div>

                  {formAnexos.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      {formAnexos.map((anexo) => (
                        <div
                          key={anexo.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs dark:border-amber-900/40 dark:bg-slate-900"
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                              {anexo.nome}
                            </span>
                            <span className="shrink-0 text-[10px] text-slate-400">
                              {formatFileSize(anexo.tamanho)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setFormAnexos((prev) =>
                                prev.filter((a) => a.id !== anexo.id)
                              )
                            }
                            className="rounded p-0.5 text-slate-400 hover:text-rose-600"
                            title="Remover anexo"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {formError && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving || uploadingAnexo}
                  className="bg-[#18345B] text-white hover:bg-[#132948] dark:bg-blue-600 dark:hover:bg-blue-700"
                >
                  {saving ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Salvando...
                    </>
                  ) : editingId ? (
                    "Salvar Alterações"
                  ) : (
                    "Registrar Movimento"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
