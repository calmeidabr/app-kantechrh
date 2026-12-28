"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Target,
  Zap,
  Compass,
  AlertTriangle,
  Waves,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Crown,
  Users,
  Search,
  Heart,
  MessageSquare,
  Layers,
  RefreshCw,
  BarChart2,
  UserCheck,
  Award,
  FileText,
  Download,
  Share2,
  Loader2,
  User,
  Activity,
} from "lucide-react";
import { TalentoProfile, EquipeData, VagaData } from "@/lib/mock-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { KanTrianglesSvg } from "@/components/kan-triangles-svg";
import { TalentEquipesButton } from "@/components/talent-equipes-button";
import { TalentProcessosButton } from "@/components/talent-processos-button";
import {
  openEquipePdfPrintWindow,
  type EquipePdfHarmonia,
} from "@/lib/equipe-pdf";
import { getKanScaleTier, KAN_SCALE_TICKS } from "@/lib/kan-scale";

export interface DiagnosticoAmpliadoResponse {
  nome: string;
  perfil_predominante: string;
  resumo: string;
  forcas: string;
  contexto: string;
  risco_prior: string;
  desc_risco: string;
  kan_nome: string;
  kan_desc: string;
  desc_completa: string;
  score_eixos: Record<string, number>;
  eixos_config: Array<{
    nome: string;
    icon_class: string;
    icon_color: string;
    desc: string;
  }>;
  sorted_skills: Array<[string, number]>;
  soft_skills_detalhadas?: Array<{
    nome: string;
    pontos: number;
    descricao: string;
  }>;
  perfil_top: string;
  cat_top: string;
  eixo_perfil_top: string;
  eixo_cat_top: string;
  maior_peso: number;
  kan_motivadores?: {
    texto: string;
    comportamentos_observaveis: string;
    possivel_excesso: string;
  };
  forcas_aplicadas?: Array<{
    forca: string;
    como_aparece: string;
    valor_para_o_negocio: string;
    possivel_excesso: string;
  }>;
  risco_comportamental?: {
    risco: string;
    origem_provavel: string;
    gatilhos: string;
    comportamentos_observaveis: string;
    impacto_potencial: string;
    competencias_de_desenvolvimento: string;
  };
  colunas_score: string[];
  colunas_eixos_score: string[];
  score_eixos_matrix: Record<string, Record<string, number>>;
  origens_eixos_list: Array<{
    Eixo: string;
    Origem: string;
    "Valor Mapa": string;
    Atributo: string;
    "Perfil Mapeado": string;
    "Categoria Mapeada": string;
    Pontos: number;
  }>;
  score_perf_matrix: Record<string, Record<string, number>>;
  score_cat_matrix: Record<string, Record<string, number>>;
  detalhes_atributos_list: Array<{
    Campo: string;
    Valor: string;
    "Atributo Ampliado": string;
    Perfil: string;
    Categoria: string;
    Eixo: string;
    Polaridade: string;
    "Área de Suporte": string;
    "Soft Skills": string;
    "Risco Prioritário": string;
  }>;
}

interface DiagnosticoAmpliadoViewProps {
  talentos: TalentoProfile[];
  equipes: EquipeData[];
  vagas?: VagaData[];
  selectedTalento?: TalentoProfile;
  onSelectTalento?: (talento: TalentoProfile) => void;
  onNavigateEquipe?: (equipeNome: string) => void;
  onAnalisarProcesso?: (vagaId: number) => void;
  /**
   * Quando `true` (exclusivo do Painel de Controle Admin), exibe também:
   * - Ver Todas as Soft Skills Mapeadas e Pontuações
   * - Pontuação de Eixos (Diagnóstico Ampliado)
   * - Ver Origem e Rastreabilidade Completa dos Eixos (+ matrizes de Perfil, Categoria e Atributos)
   */
  showAdminSections?: boolean;
}

const EIXOS_RESUMO_ORDEM = [
  "Liderança",
  "Relacionamento",
  "Criação",
  "Organização",
  "Flexibilidade",
  "Comunicação",
  "Análise",
  "Resultado",
  "Empatia",
];

function renderEixoIcon(iconClass: string, color: string) {
  const style = { color };
  switch (iconClass) {
    case "icon-lightbulb":
      return <Lightbulb className="h-4 w-4 shrink-0" style={style} />;
    case "icon-crown":
      return <Crown className="h-4 w-4 shrink-0" style={style} />;
    case "icon-target":
      return <Target className="h-4 w-4 shrink-0" style={style} />;
    case "icon-users":
      return <Users className="h-4 w-4 shrink-0" style={style} />;
    case "icon-search":
      return <Search className="h-4 w-4 shrink-0" style={style} />;
    case "icon-heart":
      return <Heart className="h-4 w-4 shrink-0" style={style} />;
    case "icon-message-square":
      return <MessageSquare className="h-4 w-4 shrink-0" style={style} />;
    case "icon-layers":
      return <Layers className="h-4 w-4 shrink-0" style={style} />;
    case "icon-refresh-cw":
      return <RefreshCw className="h-4 w-4 shrink-0" style={style} />;
    default:
      return <Target className="h-4 w-4 shrink-0" style={style} />;
  }
}

function getKanKind(kanNome?: string | null): "criacao" | "movimento" | "finalidade" {
  const norm = (kanNome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (norm.includes("criac")) return "criacao";
  if (norm.includes("movim")) return "movimento";
  return "finalidade";
}

function renderKanIcon(
  kanNome?: string | null,
  className = "h-4 w-4 shrink-0 text-[#f97316]"
) {
  const kind = getKanKind(kanNome);
  if (kind === "criacao") return <Lightbulb className={className} />;
  if (kind === "movimento") return <Waves className={className} />;
  return <Target className={className} />;
}

function getKanSvgHtml(
  kanNome?: string | null,
  color = "#f97316",
  size = 14
): string {
  const kind = getKanKind(kanNome);
  const attrs = `xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;flex-shrink:0;"`;
  if (kind === "criacao") {
    return `<svg ${attrs}><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`;
  }
  if (kind === "movimento") {
    return `<svg ${attrs}><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>`;
  }
  return `<svg ${attrs}><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`;
}

export function DiagnosticoAmpliadoView({
  talentos,
  equipes,
  vagas = [],
  selectedTalento,
  onSelectTalento,
  onNavigateEquipe,
  onAnalisarProcesso,
  showAdminSections = false,
}: DiagnosticoAmpliadoViewProps) {
  const [equipeSelNome, setEquipeSelNome] = useState<string>(
    "Nenhuma equipe selecionada"
  );
  const [talentoSelNome, setTalentoSelNome] = useState<string>(
    selectedTalento?.nome || talentos[0]?.nome || ""
  );
  const [buscaEquipeDiag, setBuscaEquipeDiag] = useState<string>("");
  const [buscaTalentoDiag, setBuscaTalentoDiag] = useState<string>("");

  const normText = (s?: string | null) =>
    (s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  // Sync when parent selectedTalento changes
  useEffect(() => {
    if (talentos.length === 0) {
      setTalentoSelNome("");
      setDiagInd(null);
      return;
    }
    if (selectedTalento?.nome && talentos.some((t) => t.nome === selectedTalento.nome)) {
      setTalentoSelNome(selectedTalento.nome);
    } else if (!talentoSelNome || !talentos.some((t) => t.nome === talentoSelNome)) {
      setTalentoSelNome(talentos[0].nome);
    }
  }, [selectedTalento?.nome, talentos, talentoSelNome]);

  // Individual diagnosis state
  const [diagInd, setDiagInd] = useState<DiagnosticoAmpliadoResponse | null>(
    null
  );
  const [loadingInd, setLoadingInd] = useState<boolean>(false);

  // Team diagnosis state
  const [diagEquipeMap, setDiagEquipeMap] = useState<
    Record<string, DiagnosticoAmpliadoResponse>
  >({});
  const [harmoniaEquipe, setHarmoniaEquipe] = useState<EquipePdfHarmonia | null>(
    null
  );
  const [loadingEquipe, setLoadingEquipe] = useState<boolean>(false);

  // Expanders state
  const [openDetalhamento9Eixos, setOpenDetalhamento9Eixos] = useState(false);
  const [openDetalhamentoSoftSkills, setOpenDetalhamentoSoftSkills] = useState(false);
  const [openTodasSoftSkills, setOpenTodasSoftSkills] = useState(false);
  const [openOrigemRastreabilidade, setOpenOrigemRastreabilidade] =
    useState(false);
  const [openRankingSkillsEquipe, setOpenRankingSkillsEquipe] = useState(false);
  const [toastShareMsg, setToastShareMsg] = useState<string | null>(null);
  const [isSharingPdf, setIsSharingPdf] = useState(false);
  const [comboboxOpen, setComboboxOpen] = useState(false);
  const equipeTriSvgRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!comboboxOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-diag-combobox-root]")) return;
      setComboboxOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setComboboxOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [comboboxOpen]);

  // Fetch individual diagnosis when in individual mode
  useEffect(() => {
    if (equipeSelNome !== "Nenhuma equipe selecionada") return;
    if (!talentoSelNome) return;

    let cancelled = false;
    setLoadingInd(true);
    const tObj = talentos.find((t) => t.nome === talentoSelNome);
    const dtParam = tObj?.data_nascimento
      ? `&data_nascimento=${encodeURIComponent(tObj.data_nascimento)}`
      : "";

    fetch(
      `/api/diagnostico-ampliado?nome=${encodeURIComponent(
        talentoSelNome
      )}${dtParam}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.diagnostico) {
          setDiagInd(data.diagnostico);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingInd(false);
      });

    return () => {
      cancelled = true;
    };
  }, [talentoSelNome, equipeSelNome, talentos]);

  // Fetch team batch diagnosis when a team is selected
  const selectedEquipeObj = useMemo(
    () => equipes.find((e) => e.nome === equipeSelNome) || null,
    [equipes, equipeSelNome]
  );

  const equipeMembrosTalentos = useMemo(() => {
    if (!selectedEquipeObj) return [];
    return selectedEquipeObj.membros.map((m) => {
      const found = talentos.find(
        (t) => t.nome.toLowerCase().trim() === m.nome.toLowerCase().trim()
      );
      if (found) return found;
      return {
        id: `eq-m-${m.nome}`,
        codigo: "10000000",
        nome: m.nome,
        email: "",
        data_nascimento: "01/01/1990",
        profissao: "Especialista",
        cargo: "Especialista",
        grupo: selectedEquipeObj.nome,
        departamento: selectedEquipeObj.departamento || "Geral",
        empresa: "Mundo Kan",
        status: "Ativo" as const,
        avatar: `/api/talentos/foto?nome=${encodeURIComponent(m.nome)}`,
        kan_numero: 9,
        kan_nome: "Finalidade" as const,
        estrutural: 1,
        direcionamento: 7,
        perfil_dominante: "Líder Realizador",
        perfis_lista: ["Líder"],
        categorias_lista: ["Realizador"],
        qualidades_lista: ["Execução", "Análise"],
        vertices_triangulo: [8, 4, 1] as [number, number, number],
        aderencia_vaga: 90,
        indicadores_perfil: [],
        soft_skills: [],
        ai_diagnosis: [],
      } satisfies TalentoProfile;
    });
  }, [selectedEquipeObj, talentos]);

  useEffect(() => {
    if (!selectedEquipeObj || equipeMembrosTalentos.length === 0) return;
    let cancelled = false;
    setLoadingEquipe(true);

    const nomesParam = equipeMembrosTalentos.map((m) => m.nome).join("||");
    setHarmoniaEquipe(null);

    if (equipeMembrosTalentos.length >= 2) {
      fetch("/api/calculos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "calcular-harmonia-equipe",
          payload: {
            membros: equipeMembrosTalentos.map((t) => ({
              id: t.id,
              nome: t.nome,
              kan_nome: t.kan_nome,
              vertices_triangulo: t.vertices_triangulo,
              scores_eixos: t.scores_eixos,
            })),
          },
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (!cancelled && res?.success && res?.result) {
            setHarmoniaEquipe({
              totalPts: res.result.totalPts,
              maxPts: res.result.maxPts,
              scorePct: res.result.scorePct,
              faixa: res.result.faixa,
              classificacao: res.result.classificacao,
              criterios: res.result.criterios,
              alertas: res.result.alertas,
            });
          }
        })
        .catch(() => {});
    }

    fetch(`/api/diagnostico-ampliado?nomes=${encodeURIComponent(nomesParam)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.diagnosticos) {
          setDiagEquipeMap(data.diagnosticos);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingEquipe(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedEquipeObj, equipeMembrosTalentos]);

  const handleExportarAtributosCsv = () => {
    if (!diagInd?.detalhes_atributos_list?.length) return;
    const headers = [
      "Campo",
      "Valor",
      "Atributo Ampliado",
      "Perfil",
      "Categoria",
      "Eixo",
      "Polaridade",
      "Área de Suporte",
      "Soft Skills",
      "Risco Prioritário",
    ];
    const rows = diagInd.detalhes_atributos_list.map((r) =>
      headers
        .map((h) => `"${String(r[h as keyof typeof r] ?? "").replace(/"/g, '""')}"`)
        .join(";")
    );
    const csvContent = "\uFEFF" + [headers.join(";"), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `diagnostico_ampliado_${diagInd.nome
      .toLowerCase()
      .replace(/\s+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Computed values for Individual Chart Cards
  const refMaxScore = useMemo(() => {
    if (!diagInd) return 800;
    const vals = Object.values(diagInd.score_eixos || {});
    return Math.max(...vals, 800);
  }, [diagInd]);

  const activeEixosRows = useMemo(() => {
    if (!diagInd) return [];
    return EIXOS_RESUMO_ORDEM.map((eNome) => ({
      nome: eNome,
      pts: diagInd.score_eixos[eNome] || 0,
    }))
      .filter((r) => r.pts > 0)
      .sort((a, b) => b.pts - a.pts);
  }, [diagInd]);

  const top8SoftSkillsEnriched = useMemo(() => {
    if (!diagInd?.sorted_skills) return [];
    // Mapear qual eixo mais forte contribuiu para cada soft skill (desempate por aderência real)
    const eixoPorSkill = new Map<string, { eixo: string; eixoPts: number }>();
    for (const det of diagInd.detalhes_atributos_list || []) {
      const eixo = (det.Eixo || "").trim();
      const eixoPts = eixo && eixo !== "N/D" ? diagInd.score_eixos?.[eixo] || 0 : 0;
      const skStr = det["Soft Skills"] || "";
      if (!skStr || skStr === "N/D") continue;
      for (const rawSk of skStr.split(",")) {
        const sk = rawSk.trim();
        if (!sk) continue;
        const prev = eixoPorSkill.get(sk);
        if (!prev || eixoPts > prev.eixoPts) {
          eixoPorSkill.set(sk, { eixo, eixoPts });
        }
      }
    }

    const base = diagInd.sorted_skills.filter((s) => s[1] > 0);
    const list = base.length > 0 ? base : diagInd.sorted_skills;
    return [...list]
      .map(([nome, pts]) => {
        const ref = eixoPorSkill.get(nome);
        return {
          nome,
          pts,
          eixoOrigem: ref?.eixo || "",
          eixoPts: ref?.eixoPts || 0,
        };
      })
      .sort((a, b) => {
        if (b.pts !== a.pts) return b.pts - a.pts;
        return b.eixoPts - a.eixoPts;
      })
      .slice(0, 8);
  }, [diagInd]);

  const top8SoftSkills = useMemo<[string, number][]>(
    () => top8SoftSkillsEnriched.map((s) => [s.nome, s.pts]),
    [top8SoftSkillsEnriched]
  );

  const allTop8SameScore = useMemo(() => {
    if (top8SoftSkillsEnriched.length <= 1) return false;
    const unique = new Set(top8SoftSkillsEnriched.map((s) => s.pts));
    return unique.size === 1;
  }, [top8SoftSkillsEnriched]);

  const refMaxSk = useMemo(() => {
    if (!top8SoftSkills.length) return 600;
    return Math.max(...top8SoftSkills.map((s) => s[1]), 600, refMaxScore);
  }, [top8SoftSkills, refMaxScore]);

  const maxEixoVal = useMemo(() => {
    if (!diagInd) return 600;
    const vals = Object.values(diagInd.score_eixos || {});
    return Math.max(...vals, 600);
  }, [diagInd]);

  const eixoTopGeral = useMemo(() => {
    if (!diagInd) return { nome: "Resultado", pts: 0 };
    const entries = Object.entries(diagInd.score_eixos || {}).sort(
      (a, b) => b[1] - a[1]
    );
    return entries[0]
      ? { nome: entries[0][0], pts: entries[0][1] }
      : { nome: "Resultado", pts: 0 };
  }, [diagInd]);

  const talentoIndividualObj = useMemo(() => {
    return (
      talentos.find(
        (t) => normText(t.nome) === normText(diagInd?.nome || talentoSelNome)
      ) ||
      talentos.find((t) => t.nome === talentoSelNome) ||
      selectedTalento ||
      null
    );
  }, [talentos, diagInd, talentoSelNome, selectedTalento]);

  const buildDiagnosticoBodyHtml = () => {
    if (!diagInd) return "";

    const esc = (s?: string | number | null) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const avatarUrl = talentoIndividualObj?.avatar
      ? talentoIndividualObj.avatar.startsWith("http")
        ? talentoIndividualObj.avatar
        : `${typeof window !== "undefined" ? window.location.origin : ""}${talentoIndividualObj.avatar}`
      : "";

    const dataNasc = talentoIndividualObj?.data_nascimento || "";
    const cargo = talentoIndividualObj?.cargo || "Especialista Corporativo";

    const renderScaleTicksHtml = () =>
      KAN_SCALE_TICKS.map(
        (tk) =>
          `<span style="position:absolute;top:0;bottom:0;left:${tk.pct}%;width:1px;background:rgba(255,255,255,0.85);z-index:2;"></span>`
      ).join("");

    const ticksHtml = renderScaleTicksHtml();

    const top3EixosPdf = activeEixosRows.slice(0, 3);
    const top4SkillsPdf = top8SoftSkillsEnriched.slice(0, 4);
    const extraSkillsPdf = top8SoftSkillsEnriched.slice(4);
    const extraTierPdf =
      extraSkillsPdf.length > 0 ? getKanScaleTier(extraSkillsPdf[0].pts) : null;

    const bentoTop3EixosHtml =
      top3EixosPdf.length > 0
        ? top3EixosPdf
            .map((row) => {
              const tier = getKanScaleTier(row.pts);
              return `
                <div style="margin-bottom:9px;">
                  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:3px;gap:6px;">
                    <span style="font-size:11px;font-weight:700;color:#0f172a;">${esc(row.nome)}</span>
                    <span style="font-size:10.5px;font-weight:800;color:${tier.color};">${tier.index} · ${tier.level}</span>
                  </div>
                  <div style="position:relative;height:6px;width:100%;background:#e2e8f0;border-radius:999px;overflow:hidden;">
                    ${ticksHtml}
                    <div style="height:100%;width:${tier.barPct}%;background:${tier.color};border-radius:999px;"></div>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div style="font-size:11px;color:#94a3b8;">Nenhum eixo mapeado.</div>`;

    const bentoTop4SkillsHtml =
      top4SkillsPdf.length > 0
        ? top4SkillsPdf
            .map((sk) => {
              const tier = getKanScaleTier(sk.pts);
              return `
                <div style="display:flex;align-items:flex-start;gap:6px;margin-bottom:5px;font-size:11px;font-weight:600;color:#334155;line-height:1.3;">
                  <span style="width:6px;height:6px;border-radius:999px;background:${tier.color};margin-top:4px;flex-shrink:0;"></span>
                  <span>${esc(sk.nome)}</span>
                </div>
              `;
            })
            .join("")
        : `<div style="font-size:11px;color:#94a3b8;">Nenhuma competência mapeada.</div>`;

    const eixosBarsHtml = activeEixosRows
      .map((row) => {
        const tier = getKanScaleTier(row.pts);
        return `
          <div style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;gap:6px;">
              <span style="font-size:12px;font-weight:600;color:#1e293b;">${esc(row.nome)}</span>
              <span style="font-size:11px;font-weight:700;color:${tier.color};">${tier.index} · ${tier.level}</span>
            </div>
            <div style="position:relative;height:7px;width:100%;background:#e2e8f0;border-radius:999px;overflow:hidden;">
              ${ticksHtml}
              <div style="height:100%;width:${tier.barPct}%;background:${tier.color};border-radius:999px;"></div>
            </div>
          </div>
        `;
      })
      .join("");

    const skillsBarsHtml = top8SoftSkillsEnriched
      .map((sk, idx) => {
        const tier = getKanScaleTier(sk.pts);
        if (allTop8SameScore) {
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 8px;margin-bottom:6px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;">
              <span style="font-size:11.5px;font-weight:600;color:#1e293b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                <span style="color:#94a3b8;font-weight:700;margin-right:4px;">#${idx + 1}</span>${esc(sk.nome)}
              </span>
              <span style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">
                ${
                  sk.eixoOrigem
                    ? `<span style="font-size:9px;font-weight:600;color:#64748b;background:#ffffff;border:1px solid #e2e8f0;border-radius:4px;padding:1px 5px;">${esc(sk.eixoOrigem)}</span>`
                    : ""
                }
                <span style="font-size:10px;font-weight:700;color:${tier.color};background:${tier.badgeBg};border-radius:999px;padding:1px 7px;">${tier.index} · ${tier.level}</span>
              </span>
            </div>
          `;
        }
        return `
          <div style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;gap:8px;">
              <span style="font-size:12px;font-weight:600;color:#1e293b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(sk.nome)}</span>
              <span style="font-size:11px;font-weight:700;color:${tier.color};flex-shrink:0;">${tier.index} · ${tier.level}</span>
            </div>
            <div style="position:relative;height:7px;width:100%;background:#e2e8f0;border-radius:999px;overflow:hidden;">
              ${ticksHtml}
              <div style="height:100%;width:${tier.barPct}%;background:${tier.color};border-radius:999px;"></div>
            </div>
          </div>
        `;
      })
      .join("");

    const cards9EixosHtml = (diagInd.eixos_config || [])
      .map((eItem) => {
        const pts = diagInd.score_eixos[eItem.nome] || 0;
        const tier = getKanScaleTier(pts);
        return `
          <div style="border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;padding:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;">
              <span style="font-size:13px;font-weight:700;color:#0f172a;">${esc(eItem.nome)}</span>
              <span style="background:${tier.badgeBg};color:${tier.color};border-radius:10px;padding:2px 8px;font-size:9.5px;font-weight:800;letter-spacing:0.3px;text-transform:uppercase;flex-shrink:0;">${tier.level}</span>
            </div>
            <div style="font-size:11px;color:#64748b;line-height:1.35;min-height:30px;margin-bottom:8px;">
              ${esc(eItem.desc)}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">
              <span style="font-size:16px;font-weight:800;color:${tier.color};">${tier.index}<span style="font-size:10px;font-weight:600;color:#94a3b8;">/100</span></span>
              <span style="font-size:11px;font-weight:600;color:#64748b;">${pts} pts</span>
            </div>
            <div style="position:relative;height:7px;width:100%;background:#e2e8f0;border-radius:6px;overflow:hidden;">
              ${ticksHtml}
              <div style="height:100%;width:${tier.barPct}%;background:${tier.color};border-radius:6px;"></div>
            </div>
          </div>
        `;
      })
      .join("");

    const softSkillsListaPdf =
      diagInd.soft_skills_detalhadas ||
      diagInd.sorted_skills.map(([nome, pontos]) => ({
        nome,
        pontos,
        descricao:
          "Competência comportamental mapeada no perfil, impulsionando a eficiência operacional e a sinergia em equipe.",
      }));

    const cardsSoftSkillsHtml = softSkillsListaPdf
      .map((sk) => {
        const tier = getKanScaleTier(sk.pontos);
        return `
          <div style="border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;padding:14px;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;">
                <span style="font-size:13px;font-weight:700;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(sk.nome)}</span>
                <span style="background:${tier.badgeBg};color:${tier.color};border-radius:10px;padding:2px 8px;font-size:9.5px;font-weight:800;letter-spacing:0.3px;text-transform:uppercase;flex-shrink:0;">${tier.level}</span>
              </div>
              <div style="font-size:11px;color:#475569;line-height:1.45;margin-bottom:10px;">
                ${esc(sk.descricao)}
              </div>
            </div>
            <div style="border-top:1px solid #e2e8f0;padding-top:8px;">
              <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
                <span style="font-size:14px;font-weight:800;color:${tier.color};">${tier.index}<span style="font-size:10px;font-weight:600;color:#94a3b8;">/100</span></span>
                <span style="font-size:11px;font-weight:600;color:#64748b;">${sk.pontos} pts</span>
              </div>
              <div style="position:relative;height:7px;width:100%;background:#e2e8f0;border-radius:6px;overflow:hidden;">
                ${ticksHtml}
                <div style="height:100%;width:${tier.barPct}%;background:${tier.color};border-radius:6px;"></div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    const forcasRowsHtml = (diagInd.forcas_aplicadas || [])
      .map(
        (f, idx, arr) => `
          <tr style="${idx < arr.length - 1 ? "border-bottom:1px solid rgba(251,146,60,0.35);" : ""}">
            <td style="padding:12px 14px;font-weight:700;color:#0f172a;border-right:1px solid rgba(251,146,60,0.35);background:rgba(251,146,60,0.03);width:20%;vertical-align:top;">
              ${esc(f.forca)}
            </td>
            <td style="padding:12px 14px;color:#334155;border-right:1px solid rgba(251,146,60,0.35);width:27%;vertical-align:top;line-height:1.45;">
              ${esc(f.como_aparece)}
            </td>
            <td style="padding:12px 14px;color:#334155;border-right:1px solid rgba(251,146,60,0.35);width:27%;vertical-align:top;line-height:1.45;">
              ${esc(f.valor_para_o_negocio)}
            </td>
            <td style="padding:12px 14px;color:#475569;width:26%;vertical-align:top;line-height:1.45;">
              ${esc(f.possivel_excesso)}
            </td>
          </tr>
        `
      )
      .join("");

    const riscoObj = diagInd.risco_comportamental || {
      risco: diagInd.risco_prior,
      origem_provavel:
        "Forte senso de responsabilidade pela entrega, padrão elevado de exigência e necessidade de controle de riscos.",
      gatilhos:
        "Projetos críticos, pressão por prazos, percepção de baixa maturidade na execução alheia ou falta de alinhamento prévio.",
      comportamentos_observaveis: diagInd.desc_risco,
      impacto_potencial:
        "Sobrecarga da liderança, menor autonomia e escala da equipe e risco de gargalos decisórios.",
      competencias_de_desenvolvimento:
        "Delegação estruturada, comunicação de expectativas, acompanhamento por checkpoints e desenvolvimento da equipe.",
    };

    const riscoRows = [
      { campo: "Risco", valor: riscoObj.risco },
      { campo: "Origem provável", valor: riscoObj.origem_provavel },
      { campo: "Gatilhos", valor: riscoObj.gatilhos },
      {
        campo: "Comportamentos observáveis",
        valor: riscoObj.comportamentos_observaveis,
      },
      { campo: "Impacto potencial", valor: riscoObj.impacto_potencial },
      {
        campo: "Competências de desenvolvimento",
        valor: riscoObj.competencias_de_desenvolvimento,
      },
    ];

    const riscoRowsHtml = riscoRows
      .map(
        (r, idx) => `
          <tr style="${idx < riscoRows.length - 1 ? "border-bottom:1px solid rgba(251,146,60,0.35);" : ""}">
            <td style="padding:12px 16px;font-weight:700;color:#0f172a;border-right:1px solid rgba(251,146,60,0.35);background:rgba(251,146,60,0.03);width:28%;vertical-align:top;">
              ${esc(r.campo)}
            </td>
            <td style="padding:12px 16px;color:#334155;vertical-align:top;line-height:1.5;">
              ${esc(r.valor)}
            </td>
          </tr>
        `
      )
      .join("");

    return `
  <!-- VISÃO RÁPIDA — BOX ÚNICO (BENTO GRID COMPACTO) -->
  <div class="avoid-break" style="border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#ffffff;margin-bottom:20px;">
    <!-- TOPO: IDENTIDADE + SELO KAN -->
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;padding:14px 18px;">
      <div style="display:flex;align-items:flex-start;gap:14px;min-width:0;flex:1;">
        ${
          avatarUrl
            ? `<img src="${esc(avatarUrl)}" alt="${esc(diagInd.nome)}" style="width:54px;height:54px;border-radius:999px;border:1.5px solid #cbd5e1;object-fit:cover;flex-shrink:0;" />`
            : `<div style="width:54px;height:54px;border-radius:999px;border:1.5px solid #cbd5e1;background:#f1f5f9;color:#475569;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;flex-shrink:0;">${esc(diagInd.nome.charAt(0))}</div>`
        }
        <div style="min-width:0;flex:1;">
          <div style="font-size:17px;font-weight:800;letter-spacing:-0.3px;color:#0f172a;line-height:1.2;">
            ${esc(diagInd.nome)}
          </div>
          <div style="margin-top:2px;font-size:11px;color:#64748b;font-weight:500;">
            ${esc(cargo)}${dataNasc ? ` · ${esc(dataNasc)}` : ""}
          </div>
          <div style="margin-top:5px;font-size:11.5px;color:#475569;line-height:1.4;">
            <strong style="color:#0f172a;">&ldquo;${esc(diagInd.perfil_predominante)}&rdquo;</strong>${diagInd.resumo ? ` — ${esc(diagInd.resumo)}` : ""}
          </div>
        </div>
      </div>
      <div style="display:inline-flex;align-items:center;gap:5px;border:1px solid rgba(251,146,60,0.45);background:#fff7ed;color:#ea580c;border-radius:8px;padding:4px 10px;font-size:10.5px;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;flex-shrink:0;">
        ${getKanSvgHtml(diagInd.kan_nome, "#ea580c", 13)}
        <span>KAN: ${esc(diagInd.kan_nome)}</span>
      </div>
    </div>

    <!-- MIOLO: BENTO GRID 3 COLUNAS -->
    <table style="width:100%;border-collapse:collapse;">
      <tbody>
        <tr>
          <td style="width:34%;padding:14px 16px;border-right:1px solid #e2e8f0;vertical-align:top;">
            <div style="font-size:9.5px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#94a3b8;margin-bottom:8px;">1. Motor &amp; Contexto</div>
            <div style="font-size:10.5px;font-weight:700;color:#334155;margin-bottom:2px;">⚡ Forças Centrais</div>
            <div style="font-size:11px;color:#475569;line-height:1.4;margin-bottom:10px;">${esc(diagInd.forcas)}</div>
            <div style="font-size:10.5px;font-weight:700;color:#334155;margin-bottom:2px;">🧭 Onde Brilha Mais</div>
            <div style="font-size:11px;color:#475569;line-height:1.4;">${esc(diagInd.contexto)}</div>
          </td>
          <td style="width:39%;padding:14px 16px;border-right:1px solid #e2e8f0;vertical-align:top;">
            <div style="font-size:9.5px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#94a3b8;margin-bottom:8px;">2. Eixos Dominantes</div>
            ${bentoTop3EixosHtml}
          </td>
          <td style="width:27%;padding:14px 16px;vertical-align:top;">
            <div style="font-size:9.5px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#94a3b8;margin-bottom:8px;">3. Top Soft Skills</div>
            ${bentoTop4SkillsHtml}
            ${
              extraSkillsPdf.length > 0 && extraTierPdf
                ? `<div style="margin-top:8px;display:inline-block;border:1px solid #e2e8f0;background:#f8fafc;border-radius:6px;padding:3px 7px;font-size:10px;font-weight:600;color:#475569;">+${extraSkillsPdf.length} competências: <strong style="color:${extraTierPdf.color};">${extraTierPdf.level}</strong></div>`
                : ""
            }
          </td>
        </tr>
      </tbody>
    </table>

    <!-- BASE: FAIXA DE ALERTA SUTIL -->
    ${
      diagInd.risco_prior || diagInd.desc_risco
        ? `<div style="border-top:1px solid #fecaca;background:#fef2f2;padding:10px 16px;font-size:11px;line-height:1.45;color:#7f1d1d;">
            <strong style="color:#991b1b;">⚠ Ponto de Atenção${
              diagInd.risco_prior
                ? ` · ${esc(diagInd.risco_prior.replace(/\.+$/, ""))}`
                : ""
            }:</strong> ${esc(diagInd.desc_risco)}
          </div>`
        : ""
    }
  </div>

  <!-- SEÇÃO 1: RESUMO -->
  <h2 style="font-size:15px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#0f172a;margin:0 0 12px 0;">
    RESUMO
  </h2>

  <!-- BOX 4 QUADRANTES + KAN (ESTILO ONLINE BORDA LARANJA) -->
  <div class="avoid-break" style="border:1.5px solid #fb923c;border-radius:14px;overflow:hidden;background:#ffffff;margin-bottom:20px;">
    <table style="width:100%;border-collapse:collapse;">
      <tbody>
        <tr>
          <td style="width:50%;padding:18px 20px;border-bottom:1px solid rgba(251,146,60,0.35);border-right:1px solid rgba(251,146,60,0.35);vertical-align:top;">
            <div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:6px;">🎯 Perfil Predominante</div>
            <div style="font-size:20px;font-weight:800;color:#0f172a;letter-spacing:-0.3px;">${esc(diagInd.perfil_predominante)}</div>
            ${diagInd.resumo ? `<div style="margin-top:6px;font-size:12px;color:#64748b;line-height:1.45;">${esc(diagInd.resumo)}</div>` : ""}
          </td>
          <td style="width:50%;padding:18px 20px;border-bottom:1px solid rgba(251,146,60,0.35);vertical-align:top;">
            <div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:6px;">⚡ Forças Centrais</div>
            <div style="font-size:13px;font-weight:700;color:#1e293b;line-height:1.5;">${esc(diagInd.forcas)}</div>
          </td>
        </tr>
        <tr>
          <td style="width:50%;padding:18px 20px;border-bottom:1px solid rgba(251,146,60,0.35);border-right:1px solid rgba(251,146,60,0.35);vertical-align:top;">
            <div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:6px;">🧭 Contexto de Maior Aderência</div>
            <div style="font-size:13px;font-weight:700;color:#1e293b;line-height:1.5;">${esc(diagInd.contexto)}</div>
          </td>
          <td style="width:50%;padding:18px 20px;border-bottom:1px solid rgba(251,146,60,0.35);vertical-align:top;">
            <div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:4px;">⚠️ Risco Prioritário</div>
            ${diagInd.risco_prior ? `<div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:4px;">${esc(diagInd.risco_prior)}</div>` : ""}
            <div style="font-size:12px;color:#475569;line-height:1.45;">${esc(diagInd.desc_risco)}</div>
          </td>
        </tr>
      </tbody>
    </table>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:20px;background:rgba(251,146,60,0.04);padding:14px 20px;">
      <div style="min-width:140px;">
        <div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:2px;display:flex;align-items:center;gap:5px;">${getKanSvgHtml(diagInd.kan_nome, "#f97316", 14)} <span>KAN</span></div>
        <div style="font-size:18px;font-weight:800;color:#f97316;">${esc(diagInd.kan_nome)}</div>
      </div>
      <div style="flex:1;font-size:12px;color:#475569;line-height:1.45;border-left:1px solid rgba(251,146,60,0.3);padding-left:16px;">
        ${esc(diagInd.kan_desc)}
      </div>
    </div>
  </div>

  <!-- DOIS CARDS LADO A LADO: EIXOS COMPORTAMENTAIS & SOFT SKILLS -->
  <div class="avoid-break" style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:12px;">
    <div style="border:1.5px solid #fb923c;border-radius:14px;padding:16px;background:#ffffff;">
      <div style="font-size:14px;font-weight:800;color:#0f172a;">Eixos Comportamentais</div>
      <div style="font-size:11px;color:#64748b;margin-bottom:12px;">${activeEixosRows.length} eixos ativos · Índice KAN (0–100)</div>
      ${eixosBarsHtml}
    </div>
    <div style="border:1.5px solid #38bdf8;border-radius:14px;padding:16px;background:#ffffff;">
      <div style="font-size:14px;font-weight:800;color:#0f172a;">Soft Skills Predominantes</div>
      <div style="font-size:11px;color:#64748b;margin-bottom:12px;">${
        allTop8SameScore
          ? "Top 8 competências ranqueadas por afinidade com os eixos"
          : "Top 8 soft skills · Índice KAN (0–100)"
      }</div>
      ${skillsBarsHtml}
    </div>
  </div>

  <div style="font-size:10.5px;color:#64748b;line-height:1.6;margin:0 0 22px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 14px;">
    <div>
      Resultado consolidado dos eixos predominantes (Perfil <strong style="color:#0f172a;">${esc(diagInd.perfil_top)}</strong> ➔ Eixo <strong style="color:#0f172a;">${esc(diagInd.eixo_perfil_top)}</strong> | Categoria <strong style="color:#0f172a;">${esc(diagInd.cat_top)}</strong> ➔ Eixo <strong style="color:#0f172a;">${esc(diagInd.eixo_cat_top)}</strong>).
    </div>
    <div style="margin-top:6px;display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
      <span style="font-weight:700;color:#334155;">Escala KAN (0–100):</span>
      <span><span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:#94A3B8;margin-right:4px;"></span><strong style="color:#64748b;">Latente</strong> (0)</span>
      <span><span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:#64748B;margin-right:4px;"></span><strong style="color:#475569;">Em Desenvolvimento</strong> (1–19)</span>
      <span><span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:#F59E0B;margin-right:4px;"></span><strong style="color:#b45309;">Moderado</strong> (20–39)</span>
      <span><span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:#0284C7;margin-right:4px;"></span><strong style="color:#0369a1;">Alto</strong> (40–73)</span>
      <span><span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:#10B981;margin-right:4px;"></span><strong style="color:#047857;">Dominante</strong> (74–100)</span>
    </div>
  </div>

  <!-- DETALHAMENTO DOS 9 EIXOS EM CARDS -->
  <div class="avoid-break" style="border:1px solid #e2e8f0;border-radius:14px;padding:18px;background:#ffffff;margin-bottom:24px;">
    <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:14px;">
      Detalhamento dos 9 Eixos em Cards e Níveis
    </div>
    <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:12px;">
      ${cards9EixosHtml}
    </div>
  </div>

  <!-- DETALHAMENTO DAS SOFT SKILLS PREDOMINANTES EM CARDS -->
  <div class="avoid-break" style="border:1px solid #e2e8f0;border-radius:14px;padding:18px;background:#ffffff;margin-bottom:24px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div style="font-size:13px;font-weight:700;color:#0f172a;">
        Detalhamento das Soft Skills Predominantes
      </div>
      <span style="font-size:11px;font-weight:600;color:#0284c7;background:#e0f2fe;border:1px solid rgba(2,132,199,0.3);border-radius:8px;padding:2px 8px;">
        ${softSkillsListaPdf.length} Competências
      </span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:12px;">
      ${cardsSoftSkillsHtml}
    </div>
  </div>

  <!-- KAN E MOTIVADORES / COMPORTAMENTOS OBSERVÁVEIS / POSSÍVEL EXCESSO -->
  <div class="avoid-break" style="border:1.5px solid #fb923c;border-radius:14px;overflow:hidden;background:#ffffff;margin-bottom:24px;">
    <div style="background:rgba(251,146,60,0.06);border-bottom:1px solid rgba(251,146,60,0.35);padding:12px 18px;">
      <span style="font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;color:#ea580c;">
        KAN e Motivadores — ${esc(diagInd.kan_nome)}
      </span>
    </div>
    <div style="padding:16px 18px;display:flex;flex-direction:column;gap:14px;">
      <div>
        <div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:4px;">KAN e Motivadores</div>
        <div style="font-size:12px;color:#334155;line-height:1.55;">
          ${esc(diagInd.kan_motivadores?.texto || diagInd.kan_desc)}
        </div>
      </div>
      <div style="border-top:1px solid rgba(251,146,60,0.25);padding-top:12px;">
        <div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:4px;">Comportamentos Observáveis</div>
        <div style="font-size:12px;color:#334155;line-height:1.55;">
          ${esc(diagInd.kan_motivadores?.comportamentos_observaveis || "")}
        </div>
      </div>
      <div style="border-top:1px solid rgba(251,146,60,0.25);padding-top:12px;">
        <div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:4px;">Possível excesso</div>
        <div style="font-size:12px;color:#334155;line-height:1.55;">
          ${esc(diagInd.kan_motivadores?.possivel_excesso || "")}
        </div>
      </div>
    </div>
  </div>

  <!-- FORÇAS APLICADAS -->
  <div class="avoid-break" style="margin-bottom:24px;">
    <h3 style="font-size:14px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#0f172a;margin:0 0 10px 0;">
      Forças Aplicadas
    </h3>
    <div style="border:1.5px solid #fb923c;border-radius:14px;overflow:hidden;background:#ffffff;">
      <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:left;">
        <thead>
          <tr style="border-bottom:1.5px solid rgba(251,146,60,0.45);background:rgba(251,146,60,0.08);">
            <th style="padding:11px 14px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#ea580c;border-right:1px solid rgba(251,146,60,0.35);">Força</th>
            <th style="padding:11px 14px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#ea580c;border-right:1px solid rgba(251,146,60,0.35);">Como aparece</th>
            <th style="padding:11px 14px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#ea580c;border-right:1px solid rgba(251,146,60,0.35);">Valor para o negócio</th>
            <th style="padding:11px 14px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#ea580c;">Possível excesso</th>
          </tr>
        </thead>
        <tbody>
          ${forcasRowsHtml}
        </tbody>
      </table>
    </div>
  </div>

  <!-- RISCO COMPORTAMENTAL -->
  <div class="avoid-break" style="margin-bottom:16px;">
    <h3 style="font-size:14px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#0f172a;margin:0 0 10px 0;">
      Risco Comportamental
    </h3>
    <div style="border:1.5px solid #fb923c;border-radius:14px;overflow:hidden;background:#ffffff;">
      <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:left;">
        <thead>
          <tr style="border-bottom:1.5px solid rgba(251,146,60,0.45);background:rgba(251,146,60,0.08);">
            <th style="padding:11px 16px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#ea580c;border-right:1px solid rgba(251,146,60,0.35);width:28%;">Campo</th>
            <th style="padding:11px 16px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#ea580c;">Leitura KAN</th>
          </tr>
        </thead>
        <tbody>
          ${riscoRowsHtml}
        </tbody>
      </table>
    </div>
  </div>
    `;
  };

  const handleBaixarEquipePdf = () => {
    if (!selectedEquipeObj || equipeMembrosTalentos.length === 0) return;

    const mapSk: Record<string, { pts: number; count: number }> = {};
    for (const m of equipeMembrosTalentos) {
      const d = diagEquipeMap[m.nome];
      for (const [sk, pts] of d?.sorted_skills || []) {
        if (pts > 0) {
          if (!mapSk[sk]) mapSk[sk] = { pts: 0, count: 0 };
          mapSk[sk].pts += pts;
          mapSk[sk].count += 1;
        }
      }
    }
    const softSkills = Object.entries(mapSk)
      .sort((a, b) => b[1].pts - a[1].pts)
      .slice(0, 15)
      .map(([nome, info]) => ({
        nome,
        pontos: info.pts,
        membrosCount: info.count,
        totalMembros: equipeMembrosTalentos.length,
      }));

    const triangleSvgHtml =
      equipeTriSvgRef.current?.querySelector("svg")?.outerHTML || "";

    openEquipePdfPrintWindow({
      equipeNome: selectedEquipeObj.nome,
      departamento: selectedEquipeObj.departamento,
      membros: equipeMembrosTalentos.map((m) => {
        const d = diagEquipeMap[m.nome];
        const isLider = Boolean(
          selectedEquipeObj.membros.find((em) => em.nome === m.nome)?.lider
        );
        return {
          nome: m.nome,
          cargo: m.cargo || "Integrante",
          avatar: m.avatar,
          isLider,
          perfilPredominante: d?.perfil_predominante || m.perfil_dominante || "—",
          kanNome: d?.kan_nome || m.kan_nome || "—",
          forcas: d?.forcas || "—",
          contexto: d?.contexto || "—",
          riscoPrior: d?.risco_prior || "—",
          scoresEixos: d?.score_eixos || m.scores_eixos || {},
        };
      }),
      eixosOrdem: EIXOS_RESUMO_ORDEM,
      triangleSvgHtml,
      softSkills,
      harmonia: harmoniaEquipe || undefined,
    });
  };

  const handleBaixarDiagnosticoPdf = () => {
    if (!diagInd) return;
    const printWin = window.open("", "_blank", "width=1024,height=900");
    if (!printWin) return;

    const bodyHtml = buildDiagnosticoBodyHtml();

    const htmlDoc = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Diagnóstico Individual - ${diagInd.nome}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap');
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 24px 32px;
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
    @page {
      size: A4;
      margin: 14mm 14mm;
    }
    .page-break {
      page-break-before: always;
    }
    .avoid-break {
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  ${bodyHtml}
  <script>
    window.addEventListener('load', function() {
      setTimeout(function() {
        window.focus();
        window.print();
      }, 350);
    });
  </script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(htmlDoc);
    printWin.document.close();
  };

  const gerarTextoResumoCompartilhamento = () => {
    if (!diagInd) return "";
    const nome = diagInd.nome;
    const perfil = diagInd.perfil_predominante;
    const kan = diagInd.kan_nome;
    const forcas = diagInd.forcas;
    const topSkills = top8SoftSkills.slice(0, 5).map(([sk]) => sk).join(", ");

    return (
      `*Diagnóstico Comportamental KAN — ${nome}*\n\n` +
      `🎯 *Perfil Predominante:* ${perfil}\n` +
      `🔥 *Força Central KAN:* ${kan}\n` +
      `⚡ *Forças Centrais:* ${forcas}\n` +
      (topSkills ? `💡 *Soft Skills Destacadas:* ${topSkills}\n\n` : "\n") +
      `Segue em anexo o relatório em PDF com a análise comportamental completa.`
    );
  };

  const handleCompartilharDiagnostico = async () => {
    if (!diagInd || isSharingPdf) return;
    setIsSharingPdf(true);
    setToastShareMsg("⏳ Gerando arquivo PDF do diagnóstico...");

    let tempContainer: HTMLDivElement | null = null;

    try {
      // Import dinâmico do html2pdf.js para execução no cliente
      // @ts-ignore
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = html2pdfModule.default || html2pdfModule;

      const bodyHtml = buildDiagnosticoBodyHtml();
      const cleanName = diagInd.nome
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "_");
      const filename = `Diagnostico_KAN_${cleanName}.pdf`;

      // Cria contêiner temporário posicionado para captura uniforme em A4
      tempContainer = document.createElement("div");
      tempContainer.style.position = "fixed";
      tempContainer.style.left = "0";
      tempContainer.style.top = "0";
      tempContainer.style.zIndex = "-9999";
      tempContainer.style.width = "794px"; // 210mm a 96 DPI
      tempContainer.style.background = "#ffffff";
      tempContainer.innerHTML = `
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap');
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .pdf-render-root {
            padding: 16px 20px;
            font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color: #0f172a;
            background: #ffffff;
          }
          .page-break {
            page-break-before: always;
          }
          .avoid-break {
            page-break-inside: avoid;
          }
        </style>
        <div class="pdf-render-root">
          ${bodyHtml}
        </div>
      `;
      document.body.appendChild(tempContainer);

      const opt = {
        margin: [10, 10, 10, 10] as [number, number, number, number],
        filename: filename,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: "mm" as const, format: "a4", orientation: "portrait" as const },
        pagebreak: { mode: ["avoid-all", "css", "legacy"] },
      };

      const pdfBlob = (await html2pdf()
        .set(opt)
        .from(tempContainer)
        .outputPdf("blob")) as Blob;

      const pdfFile = new File([pdfBlob], filename, {
        type: "application/pdf",
      });

      const textoResumo = gerarTextoResumoCompartilhamento();
      let shared = false;

      // 1. Compartilhamento nativo de arquivo (WhatsApp, E-mail, Telegram, Drive no celular/desktop)
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [pdfFile] }) &&
        typeof navigator.share === "function"
      ) {
        try {
          await navigator.share({
            title: `Diagnóstico KAN - ${diagInd.nome}`,
            text: textoResumo,
            files: [pdfFile],
          });
          shared = true;
          setToastShareMsg("✅ Arquivo PDF compartilhado com sucesso!");
        } catch (err: any) {
          if (err?.name === "AbortError") {
            // Cancelado pelo usuário no menu nativo
            return;
          }
          console.warn("Falha ao invocar navigator.share com arquivo:", err);
        }
      }

      // 2. Fallback: Baixa automaticamente a cópia do arquivo PDF no dispositivo
      if (!shared) {
        const downloadUrl = URL.createObjectURL(pdfBlob);
        const a = document.createElement("a");
        a.href = downloadUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(downloadUrl), 2000);

        setToastShareMsg(
          "✅ Cópia do PDF gerada e salva com sucesso! Você pode anexá-la diretamente no WhatsApp ou E-mail."
        );
      }
    } catch (err) {
      console.error("Erro ao gerar PDF para compartilhamento:", err);
      setToastShareMsg(
        "⚠️ Ocorreu um erro ao gerar o arquivo PDF. Tente novamente."
      );
    } finally {
      if (tempContainer && tempContainer.parentNode) {
        tempContainer.parentNode.removeChild(tempContainer);
      }
      setIsSharingPdf(false);
      setTimeout(() => setToastShareMsg(null), 5000);
    }
  };

  const isModoEquipe =
    equipeSelNome !== "Nenhuma equipe selecionada" && Boolean(selectedEquipeObj);

  const talentosComboboxFiltrados = useMemo(() => {
    const terms = normText(buscaTalentoDiag).split(/\s+/).filter(Boolean);
    if (terms.length === 0) return talentos;
    return talentos.filter((t) =>
      terms.every((term) => normText(t.nome).includes(term))
    );
  }, [talentos, buscaTalentoDiag]);

  const equipesComboboxFiltradas = useMemo(() => {
    const terms = normText(buscaEquipeDiag).split(/\s+/).filter(Boolean);
    if (terms.length === 0) return equipes;
    return equipes.filter((eq) =>
      terms.every((term) => normText(eq.nome).includes(term))
    );
  }, [equipes, buscaEquipeDiag]);

  return (
    <div className="space-y-4">
      {/* Cabeçalho compacto + Seletor unificado em 1 linha (Segmented Control + Combobox Pesquisável) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            <Compass className="h-5 w-5 text-[#ea580c] shrink-0" />
            <span>Diagnóstico Ampliado</span>
          </h2>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {/* Segmented Control: Individual | Equipe */}
          <div
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 p-0.5 shrink-0"
            role="tablist"
            aria-label="Modo do diagnóstico"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isModoEquipe}
              onClick={() => {
                setEquipeSelNome("Nenhuma equipe selecionada");
                setComboboxOpen(false);
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
                !isModoEquipe
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <User className="h-3.5 w-3.5 shrink-0" />
              <span>Individual</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isModoEquipe}
              onClick={() => {
                if (!isModoEquipe) {
                  const primeiraEquipe =
                    equipes.find((eq) => !eq.bloqueada_por_plano) || equipes[0];
                  if (primeiraEquipe) {
                    setEquipeSelNome(primeiraEquipe.nome);
                  }
                }
                setComboboxOpen(false);
              }}
              disabled={equipes.length === 0}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all disabled:opacity-40 ${
                isModoEquipe
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>Equipe</span>
            </button>
          </div>

          {/* Combobox Pesquisável Unificado */}
          <div className="relative w-full sm:w-80 lg:w-96" data-diag-combobox-root>
            <button
              type="button"
              onClick={() => setComboboxOpen((prev) => !prev)}
              aria-expanded={comboboxOpen}
              className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B0F19] transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate font-semibold">
                  {isModoEquipe
                    ? equipeSelNome
                    : talentoSelNome || "Selecionar talento..."}
                </span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform ${
                  comboboxOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {comboboxOpen && (
              <div className="absolute right-0 top-10 z-50 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
                <div className="border-b border-slate-100 dark:border-slate-800 p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      autoFocus
                      type="text"
                      value={isModoEquipe ? buscaEquipeDiag : buscaTalentoDiag}
                      onChange={(e) => {
                        if (isModoEquipe) {
                          setBuscaEquipeDiag(e.target.value);
                        } else {
                          setBuscaTalentoDiag(e.target.value);
                        }
                      }}
                      placeholder={
                        isModoEquipe
                          ? "Buscar equipe..."
                          : "Buscar talento por nome..."
                      }
                      className="h-8 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 pl-8 pr-7 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#ea580c]"
                    />
                    {(isModoEquipe ? buscaEquipeDiag : buscaTalentoDiag) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isModoEquipe) setBuscaEquipeDiag("");
                          else setBuscaTalentoDiag("");
                        }}
                        className="absolute right-2 top-1.5 text-xs text-slate-400 hover:text-slate-600"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto p-1">
                  {isModoEquipe ? (
                    equipesComboboxFiltradas.length > 0 ? (
                      equipesComboboxFiltradas.map((eq) => {
                        const selected = eq.nome === equipeSelNome;
                        return (
                          <button
                            key={eq.id}
                            type="button"
                            onClick={() => {
                              setEquipeSelNome(eq.nome);
                              setBuscaEquipeDiag("");
                              setComboboxOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                              selected
                                ? "bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                                : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                            }`}
                          >
                            <span className="truncate">{eq.nome}</span>
                            <span className="shrink-0 text-[10px] font-medium text-slate-400">
                              {eq.bloqueada_por_plano
                                ? `Bloqueada (${eq.plano_atual_label || "FREE"})`
                                : `${eq.membros.length} membros`}
                            </span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="py-4 text-center text-xs text-slate-400">
                        Nenhuma equipe encontrada.
                      </div>
                    )
                  ) : talentosComboboxFiltrados.length > 0 ? (
                    talentosComboboxFiltrados.slice(0, 80).map((t) => {
                      const selected = t.nome === talentoSelNome;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setTalentoSelNome(t.nome);
                            if (onSelectTalento) onSelectTalento(t);
                            setBuscaTalentoDiag("");
                            setComboboxOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                            selected
                              ? "bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                              : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <span className="truncate">{t.nome}</span>
                          <span className="shrink-0 text-[10px] font-medium text-slate-400">
                            {t.kan_nome}
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="py-4 text-center text-xs text-slate-400">
                      Nenhum talento encontrado.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          MODO 1: DIAGNÓSTICO COMPARATIVO DE EQUIPE
         ===================================================================== */}
      {isModoEquipe && selectedEquipeObj ? (
        selectedEquipeObj.bloqueada_por_plano ? (
          <div className="rounded-2xl border-2 border-[#ea580c] bg-orange-50/90 dark:bg-orange-950/30 p-6 shadow-md space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ea580c] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Equipe Bloqueada • Plano {selectedEquipeObj.plano_atual_label || "FREE"}
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              O Plano {selectedEquipeObj.plano_atual_label || "FREE"} permite apenas{" "}
              {selectedEquipeObj.limite_equipes_plano || 1} equipe ativa
            </h3>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Mantivemos ativa somente a <strong>última equipe criada</strong> (onde os dados e o mapa de calor estão liberados). Os dados da equipe{" "}
              <strong>{selectedEquipeObj.nome}</strong> estão ocultos no plano atual. Faça o upgrade para visualizar todas as equipes.
            </p>
            <div className="pt-1">
              <a
                href={
                  selectedEquipeObj.upgrade_url ||
                  "https://www.kantechrh.com.br/#pricing"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ea580c] hover:bg-[#ea580c]/90 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all"
              >
                Fazer Upgrade de Plano
              </a>
            </div>
          </div>
        ) : (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Users className="h-5 w-5 text-[#ea580c] shrink-0" />
              <span>
                Diagnóstico Comparativo da Equipe:{" "}
                <strong className="text-[#ea580c]">
                  {selectedEquipeObj.nome}
                </strong>
              </span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {loadingEquipe && (
                <span className="text-xs text-slate-400 animate-pulse">
                  Calculando matrizes da equipe...
                </span>
              )}
              {!loadingEquipe && equipeMembrosTalentos.length > 0 && (
                <Button
                  type="button"
                  variant="orange"
                  size="sm"
                  onClick={handleBaixarEquipePdf}
                  className="flex-1 sm:flex-none gap-2 font-bold shadow-xs text-xs h-9 justify-center"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>Baixar Análise da Equipe PDF</span>
                </Button>
              )}
            </div>
          </div>

          {/* 1. PERFIL COMPORTAMENTAL DA EQUIPE (Estilo Resumo do Diagnóstico Ampliado — Fundo Branco no Modo Claro) */}
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#fb923c] bg-white dark:bg-[#0d111d] shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#fb923c]/35 bg-[#fb923c]/[0.03] px-5 py-3.5">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-[1.5px] text-[#f97316]">
                  PERFIL COMPORTAMENTAL — {selectedEquipeObj.nome}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Matriz executiva consolidada ({equipeMembrosTalentos.length}{" "}
                  membros vinculados)
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr className="border-b border-[#fb923c]/35">
                    <th className="w-52 border-r border-[#fb923c]/35 bg-[#fb923c]/[0.02] p-4 text-left align-middle">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Dimensões do Diagnóstico
                      </span>
                    </th>
                    {equipeMembrosTalentos.map((m, cIdx) => {
                      const isLider = selectedEquipeObj.membros.find(
                        (em) => em.nome === m.nome
                      )?.lider;
                      const isLastCol =
                        cIdx === equipeMembrosTalentos.length - 1;
                      return (
                        <th
                          key={m.id}
                          className={`w-56 p-4 text-center align-bottom ${
                            !isLastCol ? "border-r border-[#fb923c]/35" : ""
                          }`}
                        >
                          <div className="flex flex-col items-center">
                            <div className="relative mb-2.5 h-14 w-14">
                              <img
                                src={m.avatar}
                                alt={m.nome}
                                className="h-14 w-14 rounded-full border-2 border-[#fb923c]/60 object-cover shadow-2xs"
                              />
                              {isLider && (
                                <span
                                  title="Líder da Equipe"
                                  className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] text-black shadow"
                                >
                                  👑
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                              {m.nome}
                            </div>
                            <div className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                              {m.cargo}
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {/* Linha 1: Perfil Predominante */}
                  <tr className="border-b border-[#fb923c]/35">
                    <td className="border-r border-[#fb923c]/35 bg-[#fb923c]/[0.02] px-4 py-4 align-top">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <Target className="h-4 w-4 shrink-0 text-[#38bdf8]" />
                        <span>Perfil Predominante</span>
                      </div>
                    </td>
                    {equipeMembrosTalentos.map((m, cIdx) => {
                      const d = diagEquipeMap[m.nome];
                      const isLastCol =
                        cIdx === equipeMembrosTalentos.length - 1;
                      return (
                        <td
                          key={m.id}
                          className={`p-4 align-top ${
                            !isLastCol ? "border-r border-[#fb923c]/35" : ""
                          }`}
                        >
                          <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                            {d?.perfil_predominante || m.perfil_dominante}
                          </div>
                          {d?.resumo && (
                            <div className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                              {d.resumo}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Linha 2: Forças Centrais */}
                  <tr className="border-b border-[#fb923c]/35">
                    <td className="border-r border-[#fb923c]/35 bg-[#fb923c]/[0.02] px-4 py-4 align-top">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <Zap className="h-4 w-4 shrink-0 text-[#fbbf24]" />
                        <span>Forças Centrais</span>
                      </div>
                    </td>
                    {equipeMembrosTalentos.map((m, cIdx) => {
                      const d = diagEquipeMap[m.nome];
                      const isLastCol =
                        cIdx === equipeMembrosTalentos.length - 1;
                      return (
                        <td
                          key={m.id}
                          className={`p-4 align-top ${
                            !isLastCol ? "border-r border-[#fb923c]/35" : ""
                          }`}
                        >
                          <div className="text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-100">
                            {d?.forcas ||
                              "Liderança, resultados, execução, disciplina e persistência"}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Linha 3: Contexto de Maior Aderência */}
                  <tr className="border-b border-[#fb923c]/35">
                    <td className="border-r border-[#fb923c]/35 bg-[#fb923c]/[0.02] px-4 py-4 align-top">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <Compass className="h-4 w-4 shrink-0 text-[#34d399]" />
                        <span>Contexto de Maior Aderência</span>
                      </div>
                    </td>
                    {equipeMembrosTalentos.map((m, cIdx) => {
                      const d = diagEquipeMap[m.nome];
                      const isLastCol =
                        cIdx === equipeMembrosTalentos.length - 1;
                      return (
                        <td
                          key={m.id}
                          className={`p-4 align-top ${
                            !isLastCol ? "border-r border-[#fb923c]/35" : ""
                          }`}
                        >
                          <div className="text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-100">
                            {d?.contexto ||
                              "Projetos críticos, operações e implantação"}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Linha 4: Risco Prioritário */}
                  <tr className="border-b border-[#fb923c]/35">
                    <td className="border-r border-[#fb923c]/35 bg-[#fb923c]/[0.02] px-4 py-4 align-top">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[#f87171]" />
                        <span>Risco Prioritário</span>
                      </div>
                    </td>
                    {equipeMembrosTalentos.map((m, cIdx) => {
                      const d = diagEquipeMap[m.nome];
                      const isLastCol =
                        cIdx === equipeMembrosTalentos.length - 1;
                      return (
                        <td
                          key={m.id}
                          className={`p-4 align-top ${
                            !isLastCol ? "border-r border-[#fb923c]/35" : ""
                          }`}
                        >
                          <div className="text-xs font-bold leading-relaxed text-slate-800 dark:text-slate-100">
                            {d?.risco_prior ||
                              "Pressão Excessiva por Resultados e Centralização"}
                          </div>
                          {d?.desc_risco && (
                            <div className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                              {d.desc_risco}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Linha 5: Faixa Inferior KAN */}
                  <tr className="bg-[#fb923c]/[0.03]">
                    <td className="border-r border-[#fb923c]/35 px-4 py-4 align-top">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {renderKanIcon(
                          diagEquipeMap[equipeMembrosTalentos[0]?.nome]?.kan_nome ||
                            equipeMembrosTalentos[0]?.kan_nome,
                          "h-4 w-4 shrink-0 text-[#f97316]"
                        )}
                        <span>KAN</span>
                      </div>
                    </td>
                    {equipeMembrosTalentos.map((m, cIdx) => {
                      const d = diagEquipeMap[m.nome];
                      const memberKan = d?.kan_nome || m.kan_nome.toUpperCase();
                      const isLastCol =
                        cIdx === equipeMembrosTalentos.length - 1;
                      return (
                        <td
                          key={m.id}
                          className={`p-4 align-top ${
                            !isLastCol ? "border-r border-[#fb923c]/35" : ""
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-base font-bold tracking-tight text-[#f97316]">
                            {renderKanIcon(memberKan, "h-4 w-4 shrink-0 text-[#f97316]")}
                            <span>{memberKan}</span>
                          </div>
                          {d?.kan_desc && (
                            <div className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                              {d.kan_desc}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. MAPA DE CALOR INTERATIVO — EIXOS COMPORTAMENTAIS DA EQUIPE */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Mapa de Calor Interativo — Eixos Comportamentais da Equipe
              </CardTitle>
              <CardDescription className="text-xs">
                Intensidade comportamental por membro nos 9 eixos do Diagnóstico
                Ampliado
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2.5 pr-4 text-left font-bold text-slate-600 dark:text-slate-300">
                        Eixo Comportamental
                      </th>
                      {equipeMembrosTalentos.map((m) => (
                        <th
                          key={m.id}
                          className="px-2 py-2.5 text-center font-bold text-slate-700 dark:text-slate-200"
                        >
                          {m.nome.split(" ")[0]}
                        </th>
                      ))}
                      <th className="px-2 py-2.5 text-center font-extrabold text-[#ea580c]">
                        Média
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {EIXOS_RESUMO_ORDEM.map((eixo) => {
                      const scores = equipeMembrosTalentos.map(
                        (m) => diagEquipeMap[m.nome]?.score_eixos?.[eixo] ?? 0
                      );
                      const avg =
                        scores.length > 0
                          ? Math.round(
                              scores.reduce((a, b) => a + b, 0) / scores.length
                            )
                          : 0;
                      return (
                        <tr key={eixo}>
                          <td className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-200">
                            {eixo}
                          </td>
                          {scores.map((pts, idx) => {
                            const bg =
                              pts >= 450
                                ? "#009e3c"
                                : pts >= 300
                                ? "#42d374"
                                : pts >= 150
                                ? "#8ce2ad"
                                : "#e6f7ed";
                            const fg = pts >= 300 ? "#ffffff" : "#064e3b";
                            const label =
                              pts >= 450
                                ? "Muito Alto"
                                : pts >= 300
                                ? "Alto"
                                : pts >= 150
                                ? "Médio"
                                : "Inicial";
                            return (
                              <td key={idx} className="p-1.5 text-center">
                                <div
                                  style={{ backgroundColor: bg, color: fg }}
                                  className="mx-auto flex h-8 w-20 items-center justify-center rounded-lg text-[10px] font-bold shadow-2xs"
                                >
                                  {label}
                                </div>
                              </td>
                            );
                          })}
                          <td className="p-1.5 text-center">
                            <div className="mx-auto flex h-8 w-20 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-slate-800 text-[10px] font-extrabold">
                              {avg >= 450
                                ? "Muito Alto"
                                : avg >= 300
                                ? "Alto"
                                : avg >= 150
                                ? "Médio"
                                : "Inicial"}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* 3. TABELA 3: SOFT SKILLS PREDOMINANTES + TRIÂNGULOS HARMÔNICOS */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Tabela 3 — Comparativo com Soft Skills Predominantes
                </CardTitle>
                <CardDescription className="text-xs">
                  Top Soft Skills mapeadas por membro e eixo dominante
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-slate-500">
                        <th className="pb-2 font-semibold">Talento</th>
                        <th className="pb-2 font-semibold">Perfil Predominante</th>
                        <th className="pb-2 font-semibold">Eixo Dominante</th>
                        <th className="pb-2 font-semibold">
                          Soft Skills Predominantes (Top 5)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {equipeMembrosTalentos.map((m) => {
                        const d = diagEquipeMap[m.nome];
                        const eixosEntries = Object.entries(
                          d?.score_eixos || {}
                        ).sort((a, b) => b[1] - a[1]);
                        const topEixo = eixosEntries[0] || ["Resultado", 0];
                        const top5Sk = (d?.sorted_skills || [])
                          .filter((s) => s[1] > 0)
                          .slice(0, 5)
                          .map(([n]) => n)
                          .join(", ");
                        return (
                          <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                            <td className="py-2.5 font-semibold">{m.nome}</td>
                            <td className="py-2.5">
                              {d?.perfil_predominante || m.perfil_dominante}
                            </td>
                            <td className="py-2.5 font-bold text-[#ea580c]">
                              {topEixo[0]}
                            </td>
                            <td className="py-2.5 text-slate-600 dark:text-slate-300">
                              {top5Sk || "N/D"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Ranking Consolidado de Soft Skills da Equipe */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenRankingSkillsEquipe(!openRankingSkillsEquipe)
                    }
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      {openRankingSkillsEquipe ? (
                        <ChevronDown className="h-4 w-4 text-slate-500" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-500" />
                      )}
                      Ver Ranking Consolidado de Soft Skills da Equipe
                    </span>
                  </button>
                  {openRankingSkillsEquipe && (
                    <div className="border-t border-slate-200 dark:border-slate-800 p-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b text-slate-500">
                            <th className="pb-2">Soft Skill</th>
                            <th className="pb-2">Intensidade na Equipe</th>
                            <th className="pb-2">Membros com a Skill</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {(() => {
                            const mapSk: Record<
                              string,
                              { pts: number; count: number }
                            > = {};
                            for (const m of equipeMembrosTalentos) {
                              const d = diagEquipeMap[m.nome];
                              for (const [sk, pts] of d?.sorted_skills || []) {
                                if (pts > 0) {
                                  if (!mapSk[sk])
                                    mapSk[sk] = { pts: 0, count: 0 };
                                  mapSk[sk].pts += pts;
                                  mapSk[sk].count += 1;
                                }
                              }
                            }
                            return Object.entries(mapSk)
                              .sort((a, b) => b[1].pts - a[1].pts)
                              .slice(0, 15)
                              .map(([sk, info]) => (
                                <tr key={sk}>
                                  <td className="py-2 font-medium">{sk}</td>
                                  <td className="py-2 font-bold text-[#ea580c]">
                                    {info.pts >= 600
                                      ? "Muito Alta"
                                      : info.pts >= 300
                                      ? "Alta"
                                      : "Presente"}
                                  </td>
                                  <td className="py-2 text-slate-500">
                                    {info.count} de {equipeMembrosTalentos.length}
                                  </td>
                                </tr>
                              ));
                          })()}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4 text-[#ea580c]" />
                  Análise de Harmonia - {selectedEquipeObj.nome}
                </CardTitle>
                <CardDescription className="text-xs">
                  Projeção gráfica dos integrantes. A esfera preta indica o KAN de cada membro.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div ref={equipeTriSvgRef}>
                  <KanTrianglesSvg
                    membros={equipeMembrosTalentos.map((m) => ({
                      nome: m.nome,
                      vertices: m.vertices_triangulo,
                      isLider: selectedEquipeObj.membros.find(
                        (em) => em.nome === m.nome
                      )?.lider,
                    }))}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
        )
      ) : (
        /* =====================================================================
           MODO 2: DIAGNÓSTICO INDIVIDUAL DO TALENTO (LIMPO SEM DUPLICAÇÃO)
           ===================================================================== */
        <div className="space-y-5">
          {loadingInd && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] px-4 py-3 text-xs font-medium text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ea580c]" />
              <span>Carregando diagnóstico ampliado de {talentoSelNome}...</span>
            </div>
          )}

          {toastShareMsg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
              <span>{toastShareMsg}</span>
              <button
                type="button"
                onClick={() => setToastShareMsg(null)}
                className="text-emerald-500 hover:text-emerald-700 font-bold ml-2"
              >
                ✕
              </button>
            </div>
          )}

          {diagInd && (
            <>
              {/* 0. VISÃO RÁPIDA — BOX ÚNICO (BENTO GRID COMPACTO) */}
              {(() => {
                const top3Eixos = activeEixosRows.slice(0, 3);
                const top4Skills = top8SoftSkillsEnriched.slice(0, 4);
                const extraSkills = top8SoftSkillsEnriched.slice(4);
                const extraTier =
                  extraSkills.length > 0
                    ? getKanScaleTier(extraSkills[0].pts)
                    : null;

                return (
                  <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] shadow-xs">
                    {/* CAMADA 1: TOPO (IDENTIDADE + METADADOS CLICÁVEIS + SELO KAN + AÇÕES RÁPIDAS) */}
                    <div className="flex flex-col gap-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-3.5 min-w-0">
                        {talentoIndividualObj?.avatar ? (
                          <img
                            src={talentoIndividualObj.avatar}
                            alt={diagInd.nome}
                            className="h-[52px] w-[52px] rounded-full border border-slate-200 dark:border-slate-700 object-cover shadow-2xs shrink-0"
                          />
                        ) : (
                          <div className="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-lg font-bold text-slate-600 dark:text-slate-300 shrink-0">
                            {diagInd.nome?.charAt(0)?.toUpperCase() || (
                              <User className="h-6 w-6" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                            {diagInd.nome}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                            <span>
                              {talentoIndividualObj?.cargo ||
                                "Especialista Corporativo"}
                              {talentoIndividualObj?.data_nascimento
                                ? ` · ${talentoIndividualObj.data_nascimento}`
                                : ""}
                            </span>
                            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">
                              ·
                            </span>
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                              <TalentEquipesButton
                                talentoNome={diagInd.nome}
                                equipes={equipes}
                                onSelectEquipe={onNavigateEquipe}
                                showZeroCount
                                className="[&_button]:h-6 [&_button]:px-2 [&_button]:text-[11px] [&_button]:rounded-md [&_button]:shadow-none [&_button]:border-slate-200 dark:[&_button]:border-slate-700 [&_button]:bg-white dark:[&_button]:bg-slate-900"
                              />
                              <TalentProcessosButton
                                talentoNome={diagInd.nome}
                                vagas={vagas}
                                onSelectProcesso={onAnalisarProcesso}
                                showZeroCount
                                directIfSingle
                                className="[&_button]:h-6 [&_button]:px-2 [&_button]:text-[11px] [&_button]:rounded-md [&_button]:shadow-none [&_button]:border-slate-200 dark:[&_button]:border-slate-700 [&_button]:bg-white dark:[&_button]:bg-slate-900"
                              />
                            </div>
                          </div>
                          <div className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            <span className="font-bold text-slate-900 dark:text-white">
                              &ldquo;{diagInd.perfil_predominante}&rdquo;
                            </span>
                            {diagInd.resumo ? ` — ${diagInd.resumo}` : ""}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#fb923c]/40 bg-orange-50 dark:bg-orange-950/40 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#ea580c] dark:text-[#fb923c]">
                          {renderKanIcon(
                            diagInd.kan_nome,
                            "h-3.5 w-3.5 shrink-0"
                          )}
                          <span>KAN: {diagInd.kan_nome}</span>
                        </span>
                        <button
                          type="button"
                          onClick={handleBaixarDiagnosticoPdf}
                          title="Baixar Diagnóstico Completo em PDF"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCompartilharDiagnostico}
                          disabled={isSharingPdf}
                          title="Compartilhar PDF"
                          aria-label="Compartilhar PDF"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                        >
                          {isSharingPdf ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Share2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* CAMADA 2: MIOLO (BENTO GRID DE 3 COLUNAS) */}
                    <div className="grid grid-cols-1 divide-y divide-slate-200/80 dark:divide-slate-800 md:grid-cols-12 md:divide-x md:divide-y-0">
                      {/* Coluna 1: Motor & Contexto */}
                      <div className="md:col-span-4 p-4 sm:p-5 space-y-3.5">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          1. Motor &amp; Contexto
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            <Zap className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                            <span>Forças Centrais</span>
                          </div>
                          <p className="pl-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {diagInd.forcas}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            <Compass className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                            <span>Onde Brilha Mais</span>
                          </div>
                          <p className="pl-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {diagInd.contexto}
                          </p>
                        </div>
                      </div>

                      {/* Coluna 2: Eixos Dominantes (Top 3) */}
                      <div className="md:col-span-5 p-4 sm:p-5 space-y-3">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          2. Eixos Dominantes
                        </div>
                        <div className="space-y-3">
                          {top3Eixos.length > 0 ? (
                            top3Eixos.map((row) => {
                              const tier = getKanScaleTier(row.pts);
                              return (
                                <div key={row.nome}>
                                  <div className="mb-1 flex items-baseline justify-between gap-2">
                                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                      {row.nome}
                                    </span>
                                    <span
                                      className="inline-flex items-center gap-1 text-[11px] font-bold"
                                      style={{ color: tier.color }}
                                      title={`${row.pts} pts (${tier.index}/100)`}
                                    >
                                      <span className="font-mono">
                                        {tier.index}
                                      </span>
                                      <span className="opacity-50">·</span>
                                      <span>{tier.level}</span>
                                    </span>
                                  </div>
                                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                    <div
                                      className="h-full rounded-full transition-all duration-300"
                                      style={{
                                        width: `${tier.barPct}%`,
                                        backgroundColor: tier.color,
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-xs text-slate-400">
                              Nenhum eixo mapeado.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Coluna 3: Top Soft Skills (Top 4 + indicador +X) */}
                      <div className="md:col-span-3 p-4 sm:p-5 flex flex-col justify-between gap-3">
                        <div className="space-y-2.5">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            3. Top Soft Skills
                          </div>
                          {top4Skills.length > 0 ? (
                            <ul className="space-y-1.5">
                              {top4Skills.map((sk) => {
                                const tier = getKanScaleTier(sk.pts);
                                return (
                                  <li
                                    key={sk.nome}
                                    className="flex items-start gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                                  >
                                    <span
                                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                                      style={{ backgroundColor: tier.color }}
                                    />
                                    <span className="leading-snug">
                                      {sk.nome}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          ) : (
                            <p className="text-xs text-slate-400">
                              Nenhuma competência mapeada.
                            </p>
                          )}
                        </div>

                        {extraSkills.length > 0 && extraTier && (
                          <button
                            type="button"
                            onClick={() => {
                              const el = document.getElementById(
                                "secao-eixos-softskills"
                              );
                              if (el) {
                                el.scrollIntoView({
                                  behavior: "smooth",
                                  block: "start",
                                });
                              }
                            }}
                            className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                          >
                            <span>+{extraSkills.length} competências:</span>
                            <span
                              className="font-bold"
                              style={{ color: extraTier.color }}
                            >
                              {extraTier.level}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* CAMADA 3: BASE (FAIXA DE ALERTA SUTIL — PONTO DE ATENÇÃO) */}
                    {(diagInd.risco_prior || diagInd.desc_risco) && (
                      <div className="flex items-start gap-2.5 border-t border-[#FECACA] dark:border-red-900/50 bg-[#FEF2F2] dark:bg-red-950/30 px-5 py-3 text-xs leading-relaxed text-red-950 dark:text-red-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div>
                          <span className="font-bold text-red-900 dark:text-red-200">
                            Ponto de Atenção
                            {diagInd.risco_prior
                              ? ` · ${diagInd.risco_prior.replace(/\.+$/, "")}`
                              : ""}
                            :{" "}
                          </span>
                          <span>{diagInd.desc_risco}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 1. BOX PARTIDO RESPONSIVO COM BORDA LARANJA (4 QUADRANTES + FAIXA INFERIOR KAN) */}
              <div className="overflow-hidden rounded-xl border-[1.5px] border-[#fb923c] bg-white dark:bg-[#0d111d] shadow-xs">
                <div className="grid grid-cols-1 md:grid-cols-2">
                  {/* Quadrante Superior Esquerdo: Perfil Predominante */}
                  <div className="flex flex-col justify-center p-5 md:p-6 border-b border-[#fb923c]/35 md:border-r">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <Target className="h-4 w-4 text-[#38bdf8]" />
                      <span>Perfil Predominante</span>
                    </div>
                    <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {diagInd.perfil_predominante}
                    </div>
                    {diagInd.resumo && (
                      <div className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {diagInd.resumo}
                      </div>
                    )}
                  </div>

                  {/* Quadrante Superior Direito: Forças Centrais */}
                  <div className="flex flex-col justify-center p-5 md:p-6 border-b border-[#fb923c]/35">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <Zap className="h-4 w-4 text-[#fbbf24]" />
                      <span>Forças Centrais</span>
                    </div>
                    <div className="text-sm font-semibold leading-relaxed text-slate-800 dark:text-slate-100">
                      {diagInd.forcas}
                    </div>
                  </div>

                  {/* Quadrante Inferior Esquerdo: Contexto de Maior Aderência */}
                  <div className="flex flex-col justify-center p-5 md:p-6 border-b border-[#fb923c]/35 md:border-r">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <Compass className="h-4 w-4 text-[#34d399]" />
                      <span>Contexto de Maior Aderência</span>
                    </div>
                    <div className="text-sm font-semibold leading-relaxed text-slate-800 dark:text-slate-100">
                      {diagInd.contexto}
                    </div>
                  </div>

                  {/* Quadrante Inferior Direito: Risco Prioritário */}
                  <div className="flex flex-col justify-center p-5 md:p-6 border-b border-[#fb923c]/35">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <AlertTriangle className="h-4 w-4 text-[#f87171]" />
                      <span>Risco Prioritário</span>
                    </div>
                    {diagInd.risco_prior && (
                      <div className="mb-1 text-xs font-bold text-slate-800 dark:text-slate-100">
                        {diagInd.risco_prior}
                      </div>
                    )}
                    <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {diagInd.desc_risco}
                    </div>
                  </div>
                </div>

                {/* Faixa Inferior Total: KAN (Sem valores numéricos) */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6 bg-[#fb923c]/[0.03] px-5 py-4 md:px-6">
                  <div className="min-w-[170px]">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {renderKanIcon(diagInd.kan_nome, "h-4 w-4 shrink-0 text-[#f97316]")}
                      <span>KAN</span>
                    </div>
                    <div className="text-xl font-bold tracking-tight text-[#f97316]">
                      {diagInd.kan_nome}
                    </div>
                  </div>
                  <div className="flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300 md:border-l md:border-[#fb923c]/25 md:pl-5">
                    {diagInd.kan_desc}
                  </div>
                </div>
              </div>

              <hr className="border-slate-200/80 dark:border-slate-800" />

              {/* 3. DOIS CARDS LADO A LADO: EIXOS COMPORTAMENTAIS & SOFT SKILLS PREDOMINANTES */}
              <div id="secao-eixos-softskills" className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* Card Esquerdo: Eixos Comportamentais (Escala Normalizada 0–100 + 5 Faixas Semânticas) */}
                <div className="w-full max-w-[440px] rounded-xl border-[1.2px] border-[#fb923c] bg-white dark:bg-[#0d111d] p-4 shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                        Eixos Comportamentais
                      </div>
                      <div className="mb-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {activeEixosRows.length} eixos ativos · Índice KAN (0–100)
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {activeEixosRows.length > 0 ? (
                      activeEixosRows.map((row) => {
                        const tier = getKanScaleTier(row.pts);
                        return (
                          <div key={row.nome}>
                            <div className="mb-1 flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {row.nome}
                              </span>
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-bold"
                                style={{ color: tier.color }}
                                title={`${row.pts} pts (${tier.index}/100)`}
                              >
                                <span className="font-mono">{tier.index}</span>
                                <span className="opacity-50">·</span>
                                <span>{tier.level}</span>
                              </span>
                            </div>
                            <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                              {/* Marcadores sutis de corte: 150 (20%), 300 (40%), 550 (73%) */}
                              {KAN_SCALE_TICKS.map((tk) => (
                                <span
                                  key={tk.pts}
                                  style={{ left: `${tk.pct}%` }}
                                  className="pointer-events-none absolute top-0 bottom-0 z-10 w-[1px] bg-white/80 dark:bg-slate-950/70"
                                />
                              ))}
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${tier.barPct}%`,
                                  backgroundColor: tier.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="py-3 text-xs text-slate-400">
                        Nenhum eixo mapeado.
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Direito: Soft Skills Predominantes */}
                <div className="w-full max-w-[440px] rounded-xl border-[1.2px] border-[#38bdf8] bg-white dark:bg-[#0d111d] p-4 shadow-2xs">
                  <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Soft Skills Predominantes
                  </div>
                  <div className="mb-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {allTop8SameScore
                      ? "Top 8 competências ranqueadas por afinidade com os eixos"
                      : "Top 8 soft skills · Índice KAN (0–100)"}
                  </div>

                  {top8SoftSkillsEnriched.length > 0 ? (
                    allTop8SameScore ? (
                      /* Quando todas empatam na mesma pontuação bruta, exibir ranking limpo com afinidade em vez de barras idênticas */
                      <div className="space-y-1.5">
                        {top8SoftSkillsEnriched.map((sk, idx) => {
                          const tier = getKanScaleTier(sk.pts);
                          return (
                            <div
                              key={sk.nome}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-2.5 py-1.5"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="w-4 shrink-0 font-mono text-[10px] font-bold text-slate-400">
                                  #{idx + 1}
                                </span>
                                <span
                                  className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200"
                                  title={sk.nome}
                                >
                                  {sk.nome}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {sk.eixoOrigem && (
                                  <span className="hidden sm:inline-block rounded bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500 dark:text-slate-400">
                                    {sk.eixoOrigem}
                                  </span>
                                )}
                                <span
                                  style={{
                                    backgroundColor: tier.badgeBg,
                                    color: tier.color,
                                  }}
                                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                                  title={`${sk.pts} pts (${tier.index}/100)`}
                                >
                                  {tier.index} · {tier.level}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {top8SoftSkillsEnriched.map((sk) => {
                          const tier = getKanScaleTier(sk.pts);
                          return (
                            <div key={sk.nome}>
                              <div className="mb-1 flex items-baseline justify-between gap-2">
                                <span
                                  className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200 max-w-[230px]"
                                  title={sk.nome}
                                >
                                  {sk.nome}
                                </span>
                                <span
                                  className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold"
                                  style={{ color: tier.color }}
                                  title={`${sk.pts} pts (${tier.index}/100)`}
                                >
                                  <span className="font-mono">{tier.index}</span>
                                  <span className="opacity-50">·</span>
                                  <span>{tier.level}</span>
                                </span>
                              </div>
                              <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                                {KAN_SCALE_TICKS.map((tk) => (
                                  <span
                                    key={tk.pts}
                                    style={{ left: `${tk.pct}%` }}
                                    className="pointer-events-none absolute top-0 bottom-0 z-10 w-[1px] bg-white/80 dark:bg-slate-950/70"
                                  />
                                ))}
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${tier.barPct}%`,
                                    backgroundColor: tier.color,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : (
                    <div className="py-3 text-xs text-slate-400">
                      Nenhuma soft skill mapeada.
                    </div>
                  )}
                </div>
              </div>

              {/* Legenda qualitativa */}
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Resultado consolidado dos eixos predominantes (
                {diagInd.eixo_perfil_top && (
                  <>
                    Perfil <strong>{diagInd.perfil_top}</strong> ➔ Eixo{" "}
                    <strong>{diagInd.eixo_perfil_top}</strong>
                  </>
                )}
                {diagInd.eixo_perfil_top && diagInd.eixo_cat_top && " | "}
                {diagInd.eixo_cat_top && (
                  <>
                    Categoria <strong>{diagInd.cat_top}</strong> ➔ Eixo{" "}
                    <strong>{diagInd.eixo_cat_top}</strong>
                  </>
                )}
                ). Classificação:{" "}
                <strong>Alta (Laranja)</strong>,{" "}
                <strong>Média (Amarelo)</strong> e{" "}
                <strong>Baixa (Vermelho)</strong>.
              </p>

              {/* 4. EXPANDER: Ver Detalhamento dos 9 Eixos em Cards e Níveis (LIMITE DO MENU DIAGNÓSTICO) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d]">
                <button
                  type="button"
                  onClick={() =>
                    setOpenDetalhamento9Eixos(!openDetalhamento9Eixos)
                  }
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    {openDetalhamento9Eixos ? (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-500" />
                    )}
                    Ver Detalhamento dos 9 Eixos em Cards e Níveis
                  </span>
                </button>

                {openDetalhamento9Eixos && (
                  <div className="border-t border-slate-200 dark:border-slate-800 p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {(diagInd.eixos_config || []).map((eItem) => {
                        const pts = diagInd.score_eixos[eItem.nome] || 0;
                        const tier = getKanScaleTier(pts);

                        return (
                          <div
                            key={eItem.nome}
                            className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4"
                          >
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                                {renderEixoIcon(
                                  eItem.icon_class,
                                  eItem.icon_color
                                )}
                                {eItem.nome}
                              </span>
                              <span
                                style={{
                                  backgroundColor: tier.badgeBg,
                                  color: tier.color,
                                }}
                                className="rounded-xl px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                              >
                                {tier.level}
                              </span>
                            </div>
                            <div className="mb-2.5 h-8 overflow-hidden text-xs leading-snug text-slate-500 dark:text-slate-400">
                              {eItem.desc}
                            </div>
                            <div className="mb-1.5 flex items-baseline justify-between">
                              <span
                                className="text-lg font-extrabold font-mono"
                                style={{ color: tier.color }}
                              >
                                {tier.index}
                                <span className="text-[11px] font-medium text-slate-400">
                                  /100
                                </span>
                              </span>
                              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {pts} pts
                              </span>
                            </div>
                            <div className="relative h-2 w-full overflow-hidden rounded-md bg-slate-200 dark:bg-slate-800">
                              {KAN_SCALE_TICKS.map((tk) => (
                                <span
                                  key={tk.pts}
                                  style={{ left: `${tk.pct}%` }}
                                  className="pointer-events-none absolute top-0 bottom-0 z-10 w-[1px] bg-white/80 dark:bg-slate-950/70"
                                />
                              ))}
                              <div
                                className="h-full rounded-md transition-all duration-300"
                                style={{
                                  width: `${tier.barPct}%`,
                                  backgroundColor: tier.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 5. EXPANDER: Ver Detalhamento das Soft Skills Predominantes */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d]">
                <button
                  type="button"
                  onClick={() =>
                    setOpenDetalhamentoSoftSkills(!openDetalhamentoSoftSkills)
                  }
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    {openDetalhamentoSoftSkills ? (
                      <ChevronDown className="h-4 w-4 text-[#38bdf8]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[#38bdf8]" />
                    )}
                    Ver Detalhamento das Soft Skills Predominantes
                  </span>
                  <Badge variant="outline" className="text-[10px] border-[#38bdf8]/40 text-[#0284c7] dark:text-[#38bdf8]">
                    {diagInd.soft_skills_detalhadas?.length || diagInd.sorted_skills.length} Competências
                  </Badge>
                </button>

                {openDetalhamentoSoftSkills && (
                  <div className="border-t border-slate-200 dark:border-slate-800 p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {(
                        diagInd.soft_skills_detalhadas ||
                        diagInd.sorted_skills.map(([nome, pontos]) => ({
                          nome,
                          pontos,
                          descricao:
                            "Competência comportamental mapeada no perfil, impulsionando a eficiência operacional e a sinergia em equipe.",
                        }))
                      ).map((sk) => {
                        const tier = getKanScaleTier(sk.pontos);

                        return (
                          <div
                            key={sk.nome}
                            className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4 flex flex-col justify-between"
                          >
                            <div>
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate" title={sk.nome}>
                                  {sk.nome}
                                </span>
                                <span
                                  style={{
                                    backgroundColor: tier.badgeBg,
                                    color: tier.color,
                                  }}
                                  className="rounded-xl px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                                >
                                  {tier.level}
                                </span>
                              </div>
                              <div className="mb-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                                {sk.descricao}
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
                              <div className="mb-1.5 flex items-baseline justify-between">
                                <span
                                  className="text-base font-extrabold font-mono"
                                  style={{ color: tier.color }}
                                >
                                  {tier.index}
                                  <span className="text-[11px] font-medium text-slate-400">
                                    /100
                                  </span>
                                </span>
                                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                  {sk.pontos} pts
                                </span>
                              </div>
                              <div className="relative h-2 w-full overflow-hidden rounded-md bg-slate-200 dark:bg-slate-800">
                                {KAN_SCALE_TICKS.map((tk) => (
                                  <span
                                    key={tk.pts}
                                    style={{ left: `${tk.pct}%` }}
                                    className="pointer-events-none absolute top-0 bottom-0 z-10 w-[1px] bg-white/80 dark:bg-slate-950/70"
                                  />
                                ))}
                                <div
                                  className="h-full rounded-md transition-all duration-300"
                                  style={{
                                    width: `${tier.barPct}%`,
                                    backgroundColor: tier.color,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
