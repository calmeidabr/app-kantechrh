"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  Users,
  Sparkles,
  Award,
  Layers,
  Filter,
  Download,
  RotateCcw,
  Eye,
  CheckCircle2,
  ChevronDown,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  NumberTicker,
  BlurFade,
  MagicCard,
  KanArcGauge,
  KanAnimatedBeamCard,
} from "@/components/magic-ui";
import {
  TalentoProfile,
  SOFT_SKILLS_OPCOES,
  getScoresEixos,
} from "@/lib/mock-data";

const EIXOS_COMPORTAMENTAIS_LISTA = [
  "Liderança",
  "Relacionamento",
  "Criação",
  "Organização",
  "Flexibilidade",
  "Comunicação",
  "Análise",
  "Resultado",
  "Empatia",
] as const;

interface PeopleAnalyticsViewProps {
  talentos: TalentoProfile[];
  onInspectTalento?: (talento: TalentoProfile) => void;
}



const ORDEM_GERACOES = [
  "Baby Boomers",
  "Geração X",
  "Geração Y / Millennials",
  "Geração Z",
  "Geração Alpha",
];

function getGeracao(dataNasc: string): string {
  const match = dataNasc?.match(/\b(19\d{2}|20\d{2})\b/);
  if (!match) return "Geração Y / Millennials";
  const ano = parseInt(match[1], 10);
  if (ano <= 1964) return "Baby Boomers";
  if (ano <= 1980) return "Geração X";
  if (ano <= 1996) return "Geração Y / Millennials";
  if (ano <= 2009) return "Geração Z";
  return "Geração Alpha";
}

const CHART_PALETTE = [
  "#0284C7",
  "#10B981",
  "#F59E0B",
  "#0B0F19",
  "#00F0FF",
  "#64748B",
];

const normText = (s?: string | null) =>
  (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function PeopleAnalyticsView({
  talentos,
  onInspectTalento,
}: PeopleAnalyticsViewProps) {
  // Global filters
  const [selectedGrupo, setSelectedGrupo] = useState<string>("Todos");
  const [selectedProfissao, setSelectedProfissao] = useState<string>("Todas");
  const [selectedCargo, setSelectedCargo] = useState<string>("Todos");
  const [selectedGeracao, setSelectedGeracao] = useState<string>("Todas");
  const [selectedSoftSkills, setSelectedSoftSkills] = useState<string[]>([]);
  const [softSkillsOpen, setSoftSkillsOpen] = useState<boolean>(false);
  const [softSkillsQuery, setSoftSkillsQuery] = useState<string>("");
  const [buscaNomeAnalytics, setBuscaNomeAnalytics] = useState<string>("");
  const [visibleTalentosCount, setVisibleTalentosCount] = useState<number>(10);

  useEffect(() => {
    if (!softSkillsOpen) return;
    const onOutside = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("[data-analytics-skills-popover]")) return;
      setSoftSkillsOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSoftSkillsOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [softSkillsOpen]);

  useEffect(() => {
    setVisibleTalentosCount(10);
  }, [
    selectedGrupo,
    selectedProfissao,
    selectedCargo,
    selectedGeracao,
    selectedSoftSkills,
    buscaNomeAnalytics,
  ]);

  const opcoesGrupos = useMemo(
    () =>
      Array.from(
        new Set(talentos.map((t) => t.departamento || t.grupo).filter(Boolean))
      ).sort(),
    [talentos]
  );

  const opcoesProfissoes = useMemo(
    () =>
      Array.from(
        new Set(talentos.map((t) => t.profissao).filter(Boolean))
      ).sort(),
    [talentos]
  );

  const opcoesCargos = useMemo(
    () =>
      Array.from(new Set(talentos.map((t) => t.cargo).filter(Boolean))).sort(),
    [talentos]
  );

  const opcoesGeracoes = useMemo(() => {
    const present = new Set(talentos.map((t) => getGeracao(t.data_nascimento)));
    return ORDEM_GERACOES.filter((g) => present.has(g));
  }, [talentos]);

  const toggleSoftSkill = (skName: string) => {
    setSelectedSoftSkills((prev) =>
      prev.includes(skName)
        ? prev.filter((s) => s !== skName)
        : [...prev, skName]
    );
  };

  // Filtered Talents (`df_filtered` logic from analytics_menu.py)
  const filteredTalentos = useMemo(() => {
    const q = normText(buscaNomeAnalytics);
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    return talentos.filter((t) => {
      const grp = t.departamento || t.grupo;
      if (selectedGrupo !== "Todos" && grp !== selectedGrupo) return false;
      if (selectedProfissao !== "Todas" && t.profissao !== selectedProfissao)
        return false;
      if (selectedCargo !== "Todos" && t.cargo !== selectedCargo) return false;
      if (
        selectedGeracao !== "Todas" &&
        getGeracao(t.data_nascimento) !== selectedGeracao
      )
        return false;

      if (tokens.length > 0) {
        const searchable = normText(
          `${t.nome} ${t.cargo} ${t.profissao} ${t.departamento} ${t.grupo} ${t.kan_nome}`
        );
        if (!tokens.every((tk) => searchable.includes(tk))) return false;
      }

      if (selectedSoftSkills.length > 0) {
        const compativeis = t.soft_skills_compativeis || [];
        for (const skName of selectedSoftSkills) {
          if (!compativeis.includes(skName)) {
            return false;
          }
        }
      }
      return true;
    });
  }, [
    talentos,
    selectedGrupo,
    selectedProfissao,
    selectedCargo,
    selectedGeracao,
    selectedSoftSkills,
    buscaNomeAnalytics,
  ]);

  // KPIs + Força Dominante KAN + Top Soft Skills do recorte
  const kpis = useMemo(() => {
    const total = filteredTalentos.length;
    const perfCounts: Record<string, number> = {};
    const kanCounts = { criacao: 0, movimento: 0, finalidade: 0 };
    const skillCounts: Record<string, number> = {};

    filteredTalentos.forEach((t) => {
      t.perfis_lista.forEach((p) => {
        perfCounts[p] = (perfCounts[p] || 0) + 1;
      });
      const k = normText(t.kan_nome);
      if (k.includes("cria")) kanCounts.criacao += 1;
      else if (k.includes("mov")) kanCounts.movimento += 1;
      else kanCounts.finalidade += 1;

      (t.soft_skills_compativeis || []).forEach((sk) => {
        skillCounts[sk] = (skillCounts[sk] || 0) + 1;
      });
    });

    const topPerfilEntry = Object.entries(perfCounts).sort(
      (a, b) => b[1] - a[1]
    )[0];
    const topPerfil = topPerfilEntry?.[0] || "N/A";
    const topPerfilPct =
      total > 0 && topPerfilEntry
        ? Math.round((topPerfilEntry[1] / total) * 100)
        : 0;

    const kanEntries = [
      { nome: "Criação", count: kanCounts.criacao, color: "#0284C7" },
      { nome: "Movimento", count: kanCounts.movimento, color: "#F59E0B" },
      { nome: "Finalidade", count: kanCounts.finalidade, color: "#10B981" },
    ].sort((a, b) => b.count - a.count);

    const topKan = kanEntries[0];
    const topKanPct =
      total > 0 ? Math.round((topKan.count / total) * 100) : 0;

    const gruposUnicos = new Set(
      filteredTalentos.map((t) => t.departamento || t.grupo)
    ).size;

    const topSoftSkills = Object.entries(skillCounts)
      .map(([nome, count]) => ({ nome, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      total,
      topPerfil,
      topPerfilPct,
      topKanNome: topKan.nome,
      topKanPct,
      topKanColor: topKan.color,
      kanCounts,
      gruposUnicos,
      topSoftSkills,
    };
  }, [filteredTalentos]);

  // Chart 1: Distribuição de Perfis Comportamentais
  const chartPerfisData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredTalentos.forEach((t) => {
      t.perfis_lista.forEach((p) => {
        counts[p] = (counts[p] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .map(([name, Quantidade]) => ({ name, Quantidade }))
      .sort((a, b) => b.Quantidade - a.Quantidade);
  }, [filteredTalentos]);

  // Chart 2: Distribuição de Categorias Comportamentais
  const chartCategoriasData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredTalentos.forEach((t) => {
      t.categorias_lista.forEach((c) => {
        counts[c] = (counts[c] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredTalentos]);

  // Chart 2: Eixos Comportamentais x vezes que são pontuados (score > 0)
  const chartEixosData = useMemo(() => {
    const counts: Record<string, number> = {};
    EIXOS_COMPORTAMENTAIS_LISTA.forEach((e) => {
      counts[e] = 0;
    });
    filteredTalentos.forEach((t) => {
      const scores =
        t.scores_eixos && Object.keys(t.scores_eixos).length > 0
          ? t.scores_eixos
          : getScoresEixos(t);
      EIXOS_COMPORTAMENTAIS_LISTA.forEach((eixo) => {
        if ((Number(scores[eixo]) || 0) > 0) {
          counts[eixo] = (counts[eixo] || 0) + 1;
        }
      });
    });
    return Object.entries(counts)
      .map(([name, Pontuacoes]) => ({ name, Pontuacoes }))
      .sort((a, b) => b.Pontuacoes - a.Pontuacoes);
  }, [filteredTalentos]);

  // Chart 4: Distribuição por KAN (Criação, Movimento, Finalidade)
  const chartKanData = useMemo(() => {
    const counts: Record<string, number> = {
      Criação: 0,
      Movimento: 0,
      Finalidade: 0,
    };
    filteredTalentos.forEach((t) => {
      counts[t.kan_nome] = (counts[t.kan_nome] || 0) + 1;
    });
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name: name.toUpperCase(), value }));
  }, [filteredTalentos]);

  // Chart 5: Distribuição por Gerações Etárias
  const chartGeracoesData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredTalentos.forEach((t) => {
      const g = getGeracao(t.data_nascimento);
      counts[g] = (counts[g] || 0) + 1;
    });
    return ORDEM_GERACOES.filter((g) => counts[g] > 0).map((name) => ({
      name,
      Quantidade: counts[name],
    }));
  }, [filteredTalentos]);

  const handleResetFilters = () => {
    setSelectedGrupo("Todos");
    setSelectedProfissao("Todas");
    setSelectedCargo("Todos");
    setSelectedGeracao("Todas");
    setSelectedSoftSkills([]);
    setBuscaNomeAnalytics("");
  };

  const filteredSoftSkillsOpcoes = useMemo(() => {
    const q = normText(softSkillsQuery);
    if (!q) return SOFT_SKILLS_OPCOES;
    return SOFT_SKILLS_OPCOES.filter((s) => normText(s).includes(q));
  }, [softSkillsQuery]);

  const hasActiveFilters =
    selectedGrupo !== "Todos" ||
    selectedProfissao !== "Todas" ||
    selectedCargo !== "Todos" ||
    selectedGeracao !== "Todas" ||
    selectedSoftSkills.length > 0 ||
    Boolean(buscaNomeAnalytics.trim());

  return (
    <div className="space-y-5">
      {/* HEADER COMPACTO */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Analytics &amp; BI Comportamental
            </h1>
            <Badge className="bg-[#0B0F19] text-white text-[10px]">
              KAN BI
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Inteligência demográfica, cruzamento de Soft Skills e forças primordiais KAN.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="h-8 text-xs"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Limpar Filtros
            </Button>
          )}
          <Button
            size="sm"
            className="h-8 bg-[#0B0F19] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-[#0B0F19] text-xs font-semibold text-white"
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Exportar BI
          </Button>
        </div>
      </div>

      {/* BARRA DE FILTROS COMPACTA (1 LINHA): 4 SELECTS + POPOVER PESQUISÁVEL DE SOFT SKILLS */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d111d] p-3 shadow-2xs space-y-2.5">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <select
            value={selectedGrupo}
            onChange={(e) => setSelectedGrupo(e.target.value)}
            aria-label="Departamento"
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          >
            <option value="Todos">Departamento: Todos</option>
            {opcoesGrupos.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            value={selectedProfissao}
            onChange={(e) => setSelectedProfissao(e.target.value)}
            aria-label="Profissão"
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          >
            <option value="Todas">Profissão: Todas</option>
            {opcoesProfissoes.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={selectedCargo}
            onChange={(e) => setSelectedCargo(e.target.value)}
            aria-label="Cargo"
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          >
            <option value="Todos">Cargo: Todos</option>
            {opcoesCargos.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={selectedGeracao}
            onChange={(e) => setSelectedGeracao(e.target.value)}
            aria-label="Geração Etária"
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          >
            <option value="Todas">Geração: Todas</option>
            {opcoesGeracoes.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          {/* Popover Pesquisável de Soft Skills */}
          <div
            className="relative col-span-2 lg:col-span-1"
            data-analytics-skills-popover
          >
            <button
              type="button"
              onClick={() => setSoftSkillsOpen((o) => !o)}
              aria-expanded={softSkillsOpen}
              className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                selectedSoftSkills.length > 0
                  ? "border-[#0284C7] bg-sky-50/80 text-[#0284C7] dark:bg-sky-950/40 dark:text-sky-300"
                  : "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <Filter className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  Soft Skills
                  {selectedSoftSkills.length > 0
                    ? ` (${selectedSoftSkills.length})`
                    : ""}
                </span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  softSkillsOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {softSkillsOpen && (
              <div className="absolute right-0 top-10 z-50 w-72 sm:w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
                <div className="border-b border-slate-100 dark:border-slate-800 p-2 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      autoFocus
                      type="text"
                      value={softSkillsQuery}
                      onChange={(e) => setSoftSkillsQuery(e.target.value)}
                      placeholder="Pesquisar soft skill..."
                      className="h-7 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#0284C7]"
                    />
                  </div>
                  {selectedSoftSkills.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedSoftSkills([])}
                      className="text-[10.5px] font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                    >
                      Limpar
                    </button>
                  )}
                </div>
                <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                  {filteredSoftSkillsOpcoes.map((skNome) => {
                    const active = selectedSoftSkills.includes(skNome);
                    return (
                      <button
                        key={skNome}
                        type="button"
                        onClick={() => toggleSoftSkill(skNome)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                          active
                            ? "bg-sky-50 dark:bg-sky-950/50 font-bold text-[#0284C7] dark:text-sky-300"
                            : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span className="truncate">{skNome}</span>
                        {active && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0284C7]" />
                        )}
                      </button>
                    );
                  })}
                  {filteredSoftSkillsOpcoes.length === 0 && (
                    <div className="py-4 text-center text-xs text-slate-400">
                      Nenhuma soft skill encontrada.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pills ativas (exibidas apenas quando houver Soft Skills selecionadas) */}
        {selectedSoftSkills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Ativas:
            </span>
            {selectedSoftSkills.map((sk) => (
              <span
                key={sk}
                className="inline-flex items-center gap-1 rounded-full border border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#0284C7] dark:text-sky-300"
              >
                <span>{sk}</span>
                <button
                  type="button"
                  onClick={() => toggleSoftSkill(sk)}
                  aria-label={`Remover ${sk}`}
                  className="hover:text-sky-900 dark:hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 4 KPI CARDS COMPACTOS E ANIMADOS (NumberTicker — Mobile-First) */}
      <BlurFade delay={0.02}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d111d] px-4 py-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Total de Talentos
              </span>
              <Users className="h-3.5 w-3.5 text-[#0284C7] shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                <NumberTicker value={kpis.total} />
              </span>
              <span className="hidden sm:inline text-[11px] font-medium text-slate-400">
                de {talentos.length}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d111d] px-4 py-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Perfil Dominante
              </span>
              <Award className="h-3.5 w-3.5 text-[#0B0F19] dark:text-slate-300 shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-2 min-w-0">
              <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                {kpis.topPerfil}
              </span>
              <span className="text-xs font-bold text-[#0284C7] shrink-0">
                <NumberTicker value={kpis.topPerfilPct} suffix="%" />
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d111d] px-4 py-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Força Dominante
              </span>
              <Sparkles
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: kpis.topKanColor }}
              />
            </div>
            <div className="mt-1 flex items-baseline gap-2 min-w-0">
              <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                {kpis.topKanNome}
              </span>
              <span
                className="text-xs font-bold shrink-0"
                style={{ color: kpis.topKanColor }}
              >
                <NumberTicker value={kpis.topKanPct} suffix="%" />
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d111d] px-4 py-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Departamentos Ativos
              </span>
              <Layers className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                <NumberTicker value={kpis.gruposUnicos} />
              </span>
              <span className="hidden sm:inline text-[11px] font-medium text-slate-400">
                áreas no recorte
              </span>
            </div>
          </div>
        </div>
      </BlurFade>

      {/* DESTAQUES EXECUTIVOS (CLARO NO MODO CLARO / DARK #0B0F19 NO MODO ESCURO): ARC GAUGE KAN + ANIMATED BEAM */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <BlurFade delay={0.08} className="lg:col-span-5">
          <MagicCard className="p-5 h-full flex flex-col justify-between">
            <div className="mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Distribuição por Força Primordial KAN
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Equilíbrio entre Criação (3), Movimento (6) e Finalidade (9)
              </p>
            </div>
            <KanArcGauge
              criacao={kpis.kanCounts.criacao}
              movimento={kpis.kanCounts.movimento}
              finalidade={kpis.kanCounts.finalidade}
            />
          </MagicCard>
        </BlurFade>

        <BlurFade delay={0.14} className="lg:col-span-7">
          <KanAnimatedBeamCard
            kanCounts={kpis.kanCounts}
            topSkills={kpis.topSoftSkills}
          />
        </BlurFade>
      </div>

      {/* ROW 1 DE GRÁFICOS ANALÍTICOS (BlurFade em cascata) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <BlurFade delay={0.2} className="lg:col-span-6">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">
                1. Distribuição de Perfis Comportamentais
              </CardTitle>
              <CardDescription className="text-xs">
                Incidência dos 7 perfis metodológicos nos talentos filtrados
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartPerfisData}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="rgba(148,163,184,0.18)"
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={92}
                      interval={0}
                      tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="Quantidade"
                      fill="#0284C7"
                      radius={[0, 6, 6, 0]}
                      barSize={20}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </BlurFade>

        <BlurFade delay={0.26} className="lg:col-span-6">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">
                2. Eixos Comportamentais
              </CardTitle>
              <CardDescription className="text-xs">
                Frequência de pontuação de cada eixo comportamental nos talentos filtrados
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartEixosData}
                    margin={{ top: 10, right: 10, left: -20, bottom: 25 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="rgba(148,163,184,0.18)"
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="Pontuacoes"
                      name="Vezes pontuado"
                      fill="#F59E0B"
                      radius={[6, 6, 0, 0]}
                      barSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </BlurFade>
      </div>

      {/* ROW 2: DEMOGRAFIA POR GERAÇÕES ETÁRIAS (interval={0} — TODOS OS RÓTULOS VISÍVEIS) & CATEGORIAS */}
      <BlurFade delay={0.32}>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">
              3. Demografia por Gerações Etárias &amp; Categorias Comportamentais
            </CardTitle>
            <CardDescription className="text-xs">
              Pirâmide geracional completa (todas as faixas visíveis) e distribuição de categorias no recorte
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 h-[195px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartGeracoesData}
                  layout="vertical"
                  margin={{ top: 5, right: 24, left: 10, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="rgba(148,163,184,0.18)"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={145}
                    interval={0}
                    tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }}
                  />
                  <RechartsTooltip
                    contentStyle={{
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="Quantidade"
                    fill="#10B981"
                    radius={[0, 6, 6, 0]}
                    barSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-5 lg:border-l lg:border-slate-100 lg:pl-5 dark:lg:border-slate-800">
              <div className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                Top Categorias Comportamentais Mapeadas:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {chartCategoriasData.map((cat, idx) => (
                  <Badge
                    key={cat.name}
                    variant="secondary"
                    className="text-[11px]"
                  >
                    <span
                      className="mr-1.5 inline-block h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          CHART_PALETTE[idx % CHART_PALETTE.length],
                      }}
                    />
                    {cat.name}: <strong>{cat.value}</strong>
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </BlurFade>

      {/* ANALYTICAL TABLE OF TALENTS (`Tabela Analítica de Talentos`) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                Tabela Analítica de Talentos ({filteredTalentos.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Visão consolidada dos indicadores comportamentais e status do
                Diagnóstico IA
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={buscaNomeAnalytics}
                onChange={(e) => setBuscaNomeAnalytics(e.target.value)}
                placeholder="Buscar talento na tabela..."
                className="h-8 pl-8 pr-7 text-xs"
              />
              {buscaNomeAnalytics && (
                <button
                  type="button"
                  onClick={() => setBuscaNomeAnalytics("")}
                  className="absolute right-2.5 top-2 text-xs text-slate-400"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-slate-200/80 bg-slate-50/60 text-[11px] font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                  <th className="py-3 pl-6 pr-3">Nome</th>
                  <th className="px-3 py-3">Departamento / Grupo</th>
                  <th className="px-3 py-3">Cargo</th>
                  <th className="px-3 py-3">Geração</th>
                  <th className="px-3 py-3">KAN</th>
                  <th className="px-3 py-3">Perfil Dominante</th>
                  <th className="px-3 py-3">Categoria</th>
                  <th className="px-3 py-3">Qualidades</th>
                  <th className="py-3 pl-3 pr-6 text-right">Diagnóstico IA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                {filteredTalentos.slice(0, visibleTalentosCount).map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40"
                  >
                    <td className="py-3 pl-6 pr-3">
                      <button
                        onClick={() => onInspectTalento?.(t)}
                        className="font-bold text-slate-900 hover:text-[#ea580c] hover:underline dark:text-white"
                      >
                        {t.nome}
                      </button>
                    </td>
                    <td className="px-3 py-3">{t.departamento}</td>
                    <td className="px-3 py-3 font-medium">{t.cargo}</td>
                    <td className="px-3 py-3 text-slate-500">
                      {getGeracao(t.data_nascimento)}
                    </td>
                    <td className="px-3 py-3">
                      <Badge className="bg-[#18345B] text-[10px] text-white">
                        {t.kan_nome}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#ea580c]">
                      {t.perfis_lista.join(", ")}
                    </td>
                    <td className="px-3 py-3">
                      {t.categorias_lista.join(", ")}
                    </td>
                    <td className="px-3 py-3 text-slate-500">
                      {t.qualidades_lista.slice(0, 3).join(", ")}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right">
                      <Badge variant="success" className="text-[10px]">
                        Ativo
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredTalentos.length > 10 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 dark:border-slate-800 px-6 pt-3 pb-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Exibindo{" "}
                <strong>
                  {Math.min(visibleTalentosCount, filteredTalentos.length)}
                </strong>{" "}
                de <strong>{filteredTalentos.length}</strong> talentos
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {visibleTalentosCount < filteredTalentos.length && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setVisibleTalentosCount((prev) =>
                          Math.min(prev + 40, filteredTalentos.length)
                        )
                      }
                      className="h-8 text-xs font-semibold"
                    >
                      Apresentar próximos{" "}
                      {Math.min(40, filteredTalentos.length - visibleTalentosCount)}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setVisibleTalentosCount(filteredTalentos.length)
                      }
                      className="h-8 text-xs font-semibold border-[#18345B]/30 text-[#18345B] dark:text-blue-300 hover:bg-[#18345B]/5"
                    >
                      Apresentar todos ({filteredTalentos.length})
                    </Button>
                  </>
                )}
                {visibleTalentosCount > 10 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setVisibleTalentosCount(10)}
                    className="h-8 text-xs text-slate-500"
                  >
                    Mostrar menos (10)
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
