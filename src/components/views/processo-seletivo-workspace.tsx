"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  Briefcase,
  Bookmark,
  Sparkles,
  UserCheck,
  UsersRound,
  Building2,
  Crown,
  SlidersHorizontal,
  Trash2,
  CheckCircle2,
  Award,
  Save,
  Loader2,
  History,
  Eye,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  FileText,
  Pencil,
  ExternalLink,
  X,
  MoreVertical,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { KanTrianglesSvg } from "@/components/kan-triangles-svg";
import { VagaRequisitosIaSelector } from "@/components/views/vaga-requisitos-ia-selector";
import {
  EMPRESAS_TENANT,
  DEPARTAMENTOS_OPCOES,
  KAN_OPCOES,
  PERFIS_OPCOES,
  CATEGORIAS_OPCOES,
  QUALIDADES_OPCOES,
  SOFT_SKILLS_OPCOES,
  getScoresEixos,
  type VagaData,
  type AnaliseHarmoniaItem,
  type TalentoProfile,
  type EquipeData,
} from "@/lib/mock-data";

const normText = (s?: string | null) =>
  (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

function getHeatTierStyle(pts: number): {
  bg: string;
  text: string;
  label: string;
} {
  if (pts >= 600) return { bg: "#009e3c", text: "#ffffff", label: "Muito Alto" };
  if (pts >= 450) return { bg: "#42d374", text: "#052e16", label: "Alto" };
  if (pts >= 300) return { bg: "#8ce2ad", text: "#064e3b", label: "Médio" };
  if (pts >= 150) return { bg: "#c3eed4", text: "#065f46", label: "Discreto" };
  return { bg: "#e6f7ed", text: "#065f46", label: "Inicial" };
}

interface MatchRankServerItem {
  talento_id: string;
  aderenciaPct: number;
  totalPts: number;
  tierLabel: string;
  tierBadgeVariant: "secondary" | "orange" | "success";
  ptsKan: number;
  ptsPerfil: number;
  ptsSoft: number;
  ptsQual: number;
  kanStatus: string;
  perfilStatus: string;
  softStatus: string;
  catStatus: string;
  qualStatus: string;
  scoresEixos: Record<string, number>;
}

interface HarmoniaAlerta {
  severidade: "critico" | "atencao";
  talentoA?: string;
  talentoB?: string;
  mesmoKan?: boolean;
  texto: string;
}

interface HarmoniaCriterio {
  titulo: string;
  nota: string;
  pts?: number;
  sub: string;
}

interface HarmoniaResultado {
  totalPts: number;
  maxPts: number;
  scorePct: number;
  classificacao: string;
  alertas: HarmoniaAlerta[];
  temSobreposicaoTotal: boolean;
  temSobreposicaoMesmoKan: boolean;
  criterios: HarmoniaCriterio[];
}

export function ProcessoSeletivoView({
  vagas,
  setVagas,
  talentos,
  equipes,
  selectedVagaId,
  setSelectedVagaId,
  onInspectTalento,
  onGoToVagas,
}: {
  vagas: VagaData[];
  setVagas: React.Dispatch<React.SetStateAction<VagaData[]>>;
  talentos: TalentoProfile[];
  equipes: EquipeData[];
  selectedVagaId: number;
  setSelectedVagaId: (id: number) => void;
  onInspectTalento: (t: TalentoProfile) => void;
  onGoToVagas: () => void;
}) {
  // Navegação em 3 telas: Hub Resumido -> Detalhes do Processo -> Workspace do Processo
  const [screen, setScreen] = useState<"hub" | "detalhes" | "processo">("hub");
  const [activeMode, setActiveMode] = useState<
    "ranking" | "harmonia" | "shortlist_final"
  >("ranking");

  // Estado da tela de Detalhes & Edição (Gaveta Lateral + Edição Inline)
  const [isEditingDetalhes, setIsEditingDetalhes] = useState(false);
  const [editPerfis, setEditPerfis] = useState<string[]>([]);
  const [editSkills, setEditSkills] = useState<string[]>([]);
  const [editKans, setEditKans] = useState<string[]>([]);
  const [editEquipe, setEditEquipe] = useState<string>("");
  const [novaEditSkill, setNovaEditSkill] = useState("");
  const [isSavingDetalhes, setIsSavingDetalhes] = useState(false);
  const [recalculoConcluidoBanner, setRecalculoConcluidoBanner] =
    useState(false);
  const [detalhesMenuOpen, setDetalhesMenuOpen] = useState(false);
  const [inlineEditEquipe, setInlineEditEquipe] = useState(false);
  const [showAllDetalhesSkills, setShowAllDetalhesSkills] = useState(false);

  useEffect(() => {
    if (!detalhesMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-detalhes-menu-root]")) return;
      setDetalhesMenuOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetalhesMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [detalhesMenuOpen]);

  // Estado do Modo 3 (Shortlist Final — Seleção e Fechamento/Reabertura)
  const [candidatoEmSelecao, setCandidatoEmSelecao] = useState<string>("");
  const [isSavingCandidatoSelecionado, setIsSavingCandidatoSelecionado] =
    useState(false);
  const [showAlvoMembros, setShowAlvoMembros] = useState(false);

  // Filtros do Hub
  const [hubBusca, setHubBusca] = useState("");
  const [hubEmpresa, setHubEmpresa] = useState("Todas");
  const [hubStatusTab, setHubStatusTab] = useState<
    "ativos" | "concluidos" | "todos"
  >("ativos");

  // Modal Novo Processo Seletivo (com Sugestão de IA preditiva)
  const [showNovoProcessoModal, setShowNovoProcessoModal] = useState(false);
  const [npNome, setNpNome] = useState("");
  const [npEmpresa, setNpEmpresa] = useState(EMPRESAS_TENANT[0].nome);
  const [npSenioridade, setNpSenioridade] = useState<
    "Junior" | "Pleno" | "Senior" | "Executivo"
  >("Senior");
  const [npDepto, setNpDepto] = useState(DEPARTAMENTOS_OPCOES[1]);
  const [npLink, setNpLink] = useState("");
  const [npDescricao, setNpDescricao] = useState("");
  const [npKanIdeal, setNpKanIdeal] = useState<string[]>([]);
  const [npPerfisIdeais, setNpPerfisIdeais] = useState<string[]>([]);
  const [npCategoriasIdeais, setNpCategoriasIdeais] = useState<string[]>([]);
  const [npSoftSkillsIdeais, setNpSoftSkillsIdeais] = useState<string[]>([]);
  const [npIaRevealed, setNpIaRevealed] = useState(false);
  const [isSavingNovoProcesso, setIsSavingNovoProcesso] = useState(false);

  const openNovoProcessoModal = () => {
    setNpNome("");
    setNpEmpresa(hubEmpresa !== "Todas" ? hubEmpresa : EMPRESAS_TENANT[0].nome);
    setNpSenioridade("Senior");
    setNpDepto(DEPARTAMENTOS_OPCOES[1]);
    setNpLink("");
    setNpDescricao("");
    setNpKanIdeal([]);
    setNpPerfisIdeais([]);
    setNpCategoriasIdeais([]);
    setNpSoftSkillsIdeais([]);
    setNpIaRevealed(false);
    setShowNovoProcessoModal(true);
  };

  const handleCriarNovoProcesso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!npNome.trim()) {
      showToast("⚠️ O nome da vaga é obrigatório.");
      return;
    }
    setIsSavingNovoProcesso(true);
    try {
      const res = await fetch("/api/vagas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome_vaga: npNome.trim(),
          senioridade: npSenioridade,
          link_vaga: npLink.trim() || undefined,
          empresa: npEmpresa || EMPRESAS_TENANT[0].nome,
          departamento: npDepto,
          kan_ideal: npKanIdeal,
          perfis_ideais: npPerfisIdeais,
          categorias_ideais: npCategoriasIdeais,
          qualidades_ideais: [],
          soft_skills_ideais: npSoftSkillsIdeais,
          descricao_vaga: npDescricao.trim(),
          candidatos_associados: [],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.vaga) {
        throw new Error(data.error || "Erro ao criar processo seletivo.");
      }
      const createdVaga: VagaData = data.vaga;
      setVagas((prev) => [
        createdVaga,
        ...prev.filter((v) => v.id !== createdVaga.id),
      ]);
      setHubStatusTab("ativos");
      setShowNovoProcessoModal(false);
      showToast(
        `✅ Processo "${createdVaga.nome_vaga}" criado com sucesso!`
      );
    } catch (err) {
      showToast(
        `❌ ${err instanceof Error ? err.message : "Erro ao salvar processo."}`
      );
    } finally {
      setIsSavingNovoProcesso(false);
    }
  };

  // Estado do Modo 1 (Ranking — Pontuação Mapa de Calor)
  const [minPontos, setMinPontos] = useState<number>(300);
  const [buscaRanking, setBuscaRanking] = useState("");
  const [visibleRankingCount, setVisibleRankingCount] = useState(10);
  const [matchResultsMap, setMatchResultsMap] = useState<
    Record<string, MatchRankServerItem>
  >({});
  const [loadingMatch, setLoadingMatch] = useState(false);

  // Estado de Ajustes de Requisitos (recolhível)
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [novaQualidade, setNovaQualidade] = useState("");
  const [novaSoftSkill, setNovaSoftSkill] = useState("");
  const [isSavingRequisitos, setIsSavingRequisitos] = useState(false);

  // Estado do Modo 2 (Harmonia de Equipe — Short List 1 a 1)
  const [harmoniaTargetMode, setHarmoniaTargetMode] = useState<
    "equipe" | "departamento"
  >("equipe");
  const [selectedEquipeNome, setSelectedEquipeNome] = useState<string>(
    equipes[0]?.nome || ""
  );
  const [selectedDeptNome, setSelectedDeptNome] = useState<string>(
    DEPARTAMENTOS_OPCOES[0]
  );
  const [departamentosHierarquia, setDepartamentosHierarquia] = useState<
    { departamento_id: string; nome: string; empresa?: string }[]
  >([]);
  const [shortlistHarmoniaMap, setShortlistHarmoniaMap] = useState<
    Record<string, HarmoniaResultado>
  >({});
  const [loadingHarmonia, setLoadingHarmonia] = useState(false);
  const [activeHarmoniaIdx, setActiveHarmoniaIdx] = useState(0);
  const [obsAnalista, setObsAnalista] = useState("");
  const [showHistorico, setShowHistorico] = useState(false);
  const [isSavingHarmonia, setIsSavingHarmonia] = useState(false);
  const [isAllocatingCandidato, setIsAllocatingCandidato] = useState(false);

  // Feedbacks
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const vagaAtiva = useMemo(
    () => vagas.find((v) => v.id === selectedVagaId) || vagas[0] || null,
    [vagas, selectedVagaId]
  );

  // Carregar departamentos reais do organograma
  useEffect(() => {
    fetch("/api/empresas")
      .then((r) => r.json())
      .then((res) => {
        if (Array.isArray(res.hierarquia)) {
          setDepartamentosHierarquia(res.hierarquia);
        }
      })
      .catch(() => {});
  }, []);

  // Sincronizar equipe/departamento padrão quando muda a vaga ativa
  useEffect(() => {
    if (!vagaAtiva) return;
    setVisibleRankingCount(10);
    setActiveHarmoniaIdx(0);
    setCandidatoEmSelecao(vagaAtiva.candidato_selecionado || "");
    const eqAssociada = equipes.find(
      (e) => e.nome === vagaAtiva.equipe_associada
    );
    const eqPadrao = eqAssociada?.nome || equipes[0]?.nome || "";
    setSelectedEquipeNome(eqPadrao);
    if (vagaAtiva.departamento) {
      setSelectedDeptNome(vagaAtiva.departamento);
    }
    if (!vagaAtiva.equipe_associada && vagaAtiva.departamento) {
      setHarmoniaTargetMode("departamento");
    } else if (vagaAtiva.equipe_associada) {
      setHarmoniaTargetMode("equipe");
    }
  }, [vagaAtiva?.id, vagaAtiva?.candidato_selecionado, equipes]);

  // Calcular Ranking (Mapa de Calor) exclusivamente no container mam-kantechrh
  useEffect(() => {
    let active = true;
    if (
      (screen !== "processo" && screen !== "detalhes") ||
      !vagaAtiva ||
      talentos.length === 0
    ) {
      return;
    }

    setLoadingMatch(true);
    fetch("/api/calculos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "calcular-match-vaga",
        payload: {
          vaga: {
            id: vagaAtiva.id,
            kan_ideal: vagaAtiva.kan_ideal || [],
            perfis_ideais: vagaAtiva.perfis_ideais || [],
            soft_skills_ideais: vagaAtiva.soft_skills_ideais || [],
            qualidades_ideais: vagaAtiva.qualidades_ideais || [],
            categorias_ideais: vagaAtiva.categorias_ideais || [],
          },
          talentos: talentos.map((t) => ({
            id: t.id,
            nome: t.nome,
            kan_nome: t.kan_nome,
            perfis_lista: t.perfis_lista,
            qualidades_lista: t.qualidades_lista,
            categorias_lista: t.categorias_lista,
            scores_eixos: t.scores_eixos,
          })),
        },
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (active && res.success && Array.isArray(res.result?.resultados)) {
          const map: Record<string, MatchRankServerItem> = {};
          for (const item of res.result.resultados) {
            map[item.talento_id] = item;
          }
          setMatchResultsMap(map);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMatch(false);
      });

    return () => {
      active = false;
    };
  }, [
    screen,
    vagaAtiva?.id,
    vagaAtiva?.kan_ideal,
    vagaAtiva?.perfis_ideais,
    vagaAtiva?.soft_skills_ideais,
    vagaAtiva?.qualidades_ideais,
    vagaAtiva?.categorias_ideais,
    talentos,
  ]);

  // Opções unificadas de Departamentos
  const opcoesDepartamentos = useMemo(
    () =>
      Array.from(
        new Set(
          [
            vagaAtiva?.departamento,
            ...departamentosHierarquia.map((d) => d.nome),
            ...DEPARTAMENTOS_OPCOES,
            ...talentos
              .map((t) => (t.departamento || "").trim())
              .filter((d) => d && !d.startsWith("dept-")),
          ].filter(Boolean) as string[]
        )
      ),
    [vagaAtiva?.departamento, departamentosHierarquia, talentos]
  );

  // Resolver membros do Alvo da Harmonia (Equipe ou Departamento)
  const equipeSelecionadaObj = useMemo(
    () =>
      equipes.find((e) => e.nome === selectedEquipeNome) || equipes[0] || null,
    [equipes, selectedEquipeNome]
  );

  const deptoHierarquiaAtivo = useMemo(
    () =>
      departamentosHierarquia.find(
        (d) =>
          normText(d.nome) === normText(selectedDeptNome) ||
          normText(d.departamento_id) === normText(selectedDeptNome)
      ),
    [departamentosHierarquia, selectedDeptNome]
  );

  const membrosDaEquipe = useMemo(() => {
    return (equipeSelecionadaObj?.membros || [])
      .map((m) => {
        const info = talentos.find((t) => t.nome === m.nome);
        if (!info) return null;
        return { talento: info, isLider: Boolean(m.lider) };
      })
      .filter(Boolean) as { talento: TalentoProfile; isLider: boolean }[];
  }, [equipeSelecionadaObj, talentos]);

  const membrosDoDepartamento = useMemo(() => {
    return talentos
      .filter((t) => {
        const tDept = normText(t.departamento);
        if (!tDept) return false;
        if (tDept === normText(selectedDeptNome)) return true;
        if (
          deptoHierarquiaAtivo &&
          (tDept === normText(deptoHierarquiaAtivo.departamento_id) ||
            tDept === normText(deptoHierarquiaAtivo.nome))
        ) {
          return true;
        }
        return false;
      })
      .map((t, idx) => {
        const cNorm = normText(`${t.cargo || ""} ${t.profissao || ""}`);
        const isLider =
          cNorm.includes("diretor") ||
          cNorm.includes("head") ||
          cNorm.includes("gerente") ||
          cNorm.includes("ceo") ||
          cNorm.includes("coordenador") ||
          t.perfis_lista.includes("Lider") ||
          idx === 0;
        return { talento: t, isLider };
      });
  }, [talentos, selectedDeptNome, deptoHierarquiaAtivo]);

  const alvoMembrosAtuais =
    harmoniaTargetMode === "departamento"
      ? membrosDoDepartamento
      : membrosDaEquipe;

  const alvoNomeExibicao =
    harmoniaTargetMode === "departamento"
      ? selectedDeptNome
      : equipeSelecionadaObj?.nome || "Selecione uma Equipe";

  const alvoRotuloSalvo =
    harmoniaTargetMode === "departamento"
      ? `Depto: ${selectedDeptNome}`
      : `Equipe: ${equipeSelecionadaObj?.nome || "Geral"}`;

  // Talentos do Short List da vaga ativa
  const shortlistTalentos = useMemo(() => {
    if (!vagaAtiva) return [];
    const nomes = vagaAtiva.candidatos_associados || [];
    return talentos.filter((t) => nomes.includes(t.nome));
  }, [vagaAtiva, talentos]);

  // Ranking ordenado (Modo 1)
  const todosRankeados = useMemo(() => {
    return talentos
      .map((t) => {
        const m = matchResultsMap[t.id];
        return {
          talento: t,
          aderenciaPct: m?.aderenciaPct ?? 0,
          totalPts: m?.totalPts ?? 0,
          tierLabel: m?.tierLabel ?? (loadingMatch ? "Calculando..." : "Inicial"),
          kanStatus: m?.kanStatus ?? "—",
          perfilStatus: m?.perfilStatus ?? "—",
          softStatus: m?.softStatus ?? "—",
          qualStatus: m?.qualStatus ?? "—",
          scoresEixos: m?.scoresEixos ?? getScoresEixos(t),
        };
      })
      .sort((a, b) => b.totalPts - a.totalPts);
  }, [talentos, matchResultsMap, loadingMatch]);

  // Candidatos base para o Shortlist Final (usa Short List marcado ou Top 10 do Ranking se nenhum marcado)
  const shortlistFinalCandidatosBase = useMemo(() => {
    if (shortlistTalentos.length > 0) {
      return shortlistTalentos;
    }
    return todosRankeados.slice(0, 10).map((r) => r.talento);
  }, [shortlistTalentos, todosRankeados]);

  // Lista unificada de candidatos para cálculo de Harmonia (Modo 2 + Modo 3 + Detalhes)
  const candidatosParaCalculoHarmonia = useMemo(() => {
    if (activeMode === "shortlist_final" || screen === "detalhes") {
      return shortlistFinalCandidatosBase;
    }
    return shortlistTalentos;
  }, [activeMode, screen, shortlistFinalCandidatosBase, shortlistTalentos]);

  const alvoMembrosKey = alvoMembrosAtuais.map((m) => m.talento.id).join(",");
  const shortlistKey = candidatosParaCalculoHarmonia
    .map((t) => t.id)
    .join(",");

  // Calcular Harmonia de toda a Short List em lote no container mam-kantechrh
  useEffect(() => {
    let active = true;
    const precisaHarmonia =
      screen === "detalhes" ||
      (screen === "processo" &&
        (activeMode === "harmonia" || activeMode === "shortlist_final"));
    if (!precisaHarmonia || candidatosParaCalculoHarmonia.length === 0) {
      return;
    }

    setLoadingHarmonia(true);
    fetch("/api/calculos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "calcular-harmonia-shortlist",
        payload: {
          membros_atuais: alvoMembrosAtuais.map((m) => ({
            id: m.talento.id,
            nome: m.talento.nome,
            kan_nome: m.talento.kan_nome,
            vertices_triangulo: m.talento.vertices_triangulo,
            scores_eixos: m.talento.scores_eixos,
          })),
          candidatos: candidatosParaCalculoHarmonia.map((t) => ({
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
        if (active && res.success && Array.isArray(res.result?.resultados)) {
          const map: Record<string, HarmoniaResultado> = {};
          for (const item of res.result.resultados) {
            if (item.id && item.harmonia) {
              map[item.id] = item.harmonia as HarmoniaResultado;
            }
          }
          setShortlistHarmoniaMap((prev) => ({ ...prev, ...map }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHarmonia(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, activeMode, alvoMembrosKey, shortlistKey]);

  const rankingFiltrado = useMemo(() => {
    const q = normText(buscaRanking);
    return todosRankeados.filter((r) => {
      if (r.totalPts < minPontos) return false;
      if (!q) return true;
      const tokens = q.split(/\s+/).filter(Boolean);
      const searchable = normText(
        `${r.talento.nome} ${r.talento.cargo} ${r.talento.profissao} ${r.talento.departamento} ${r.talento.kan_nome}`
      );
      return tokens.every((tk) => searchable.includes(tk));
    });
  }, [todosRankeados, minPontos, buscaRanking]);

  // Short List ranqueada por Harmonia (Modo 2)
  const shortlistOrdenada = useMemo(() => {
    return shortlistTalentos
      .map((t) => {
        const harm = shortlistHarmoniaMap[t.id];
        const rank = matchResultsMap[t.id];
        return {
          talento: t,
          rankingPts: rank?.totalPts ?? 0,
          harmonia: harm || {
            totalPts: 0,
            maxPts: 550,
            scorePct: 0,
            classificacao: loadingHarmonia ? "Calculando..." : "Aguardando",
            alertas: [],
            temSobreposicaoTotal: false,
            temSobreposicaoMesmoKan: false,
            criterios: [
              { titulo: "Complementariedade", nota: "—", pts: 0, sub: "Calculando..." },
              { titulo: "Integração Geométrica", nota: "—", pts: 0, sub: "Calculando..." },
              { titulo: "Balanceamento", nota: "—", pts: 0, sub: "Calculando..." },
              { titulo: "Tração Operacional", nota: "—", pts: 0, sub: "Calculando..." },
              { titulo: "Segurança Relacional", nota: "—", pts: 0, sub: "Calculando..." },
            ],
          },
        };
      })
      .sort((a, b) => {
        if (b.harmonia.totalPts !== a.harmonia.totalPts) {
          return b.harmonia.totalPts - a.harmonia.totalPts;
        }
        if (b.rankingPts !== a.rankingPts) {
          return b.rankingPts - a.rankingPts;
        }
        return a.talento.nome.localeCompare(b.talento.nome);
      });
  }, [shortlistTalentos, shortlistHarmoniaMap, matchResultsMap, loadingHarmonia]);

  const safeHarmoniaIdx =
    shortlistOrdenada.length > 0
      ? Math.min(activeHarmoniaIdx, shortlistOrdenada.length - 1)
      : 0;
  const candAtualItem = shortlistOrdenada[safeHarmoniaIdx] || null;
  const melhorHarmoniaId =
    shortlistOrdenada[0] && shortlistOrdenada[0].harmonia.totalPts > 0
      ? shortlistOrdenada[0].talento.id
      : null;

  // Indica se há Equipe ou Departamento com integrantes associado para compor o Shortlist Final
  const temGrupoAssociado = alvoMembrosAtuais.length > 0;

  // Shortlist Final consolidada: maiores pontuadores no Ranking + Harmonia de Equipe/Departamento (quando houver)
  const shortlistFinalOrdenada = useMemo(() => {
    return shortlistFinalCandidatosBase
      .map((t) => {
        const rank = matchResultsMap[t.id];
        const harm = shortlistHarmoniaMap[t.id];
        const rankingPts = rank?.totalPts ?? 0;
        const harmoniaObj: HarmoniaResultado = harm || {
          totalPts: 0,
          maxPts: 550,
          scorePct: 0,
          classificacao: loadingHarmonia ? "Calculando..." : "Aguardando",
          alertas: [],
          temSobreposicaoTotal: false,
          temSobreposicaoMesmoKan: false,
          criterios: [],
        };
        const harmoniaPts = temGrupoAssociado ? harmoniaObj.totalPts : 0;
        const totalCombinadoPts = temGrupoAssociado
          ? rankingPts + harmoniaPts
          : rankingPts;

        return {
          talento: t,
          rankingPts,
          aderenciaPct: rank?.aderenciaPct ?? 0,
          tierLabel: rank?.tierLabel ?? "Inicial",
          perfilStatus: rank?.perfilStatus ?? "—",
          softStatus: rank?.softStatus ?? "—",
          harmonia: harmoniaObj,
          harmoniaPts,
          totalCombinadoPts,
          inShortlistManual: (vagaAtiva?.candidatos_associados || []).includes(
            t.nome
          ),
        };
      })
      .sort((a, b) => {
        if (b.totalCombinadoPts !== a.totalCombinadoPts) {
          return b.totalCombinadoPts - a.totalCombinadoPts;
        }
        if (b.rankingPts !== a.rankingPts) {
          return b.rankingPts - a.rankingPts;
        }
        if (b.harmoniaPts !== a.harmoniaPts) {
          return b.harmoniaPts - a.harmoniaPts;
        }
        return a.talento.nome.localeCompare(b.talento.nome);
      });
  }, [
    shortlistFinalCandidatosBase,
    matchResultsMap,
    shortlistHarmoniaMap,
    loadingHarmonia,
    temGrupoAssociado,
    vagaAtiva?.candidatos_associados,
  ]);

  const melhorRankingFinalId = useMemo(() => {
    if (shortlistFinalOrdenada.length === 0) return null;
    const sorted = [...shortlistFinalOrdenada].sort((a, b) => {
      if (b.rankingPts !== a.rankingPts) return b.rankingPts - a.rankingPts;
      return b.totalCombinadoPts - a.totalCombinadoPts;
    });
    return sorted[0]?.rankingPts > 0 ? sorted[0].talento.id : null;
  }, [shortlistFinalOrdenada]);

  const melhorHarmoniaFinalId = useMemo(() => {
    if (!temGrupoAssociado || shortlistFinalOrdenada.length === 0) return null;
    const valid = shortlistFinalOrdenada.filter((i) => i.harmoniaPts > 0);
    const sorted = [...valid].sort((a, b) => {
      if (b.harmoniaPts !== a.harmoniaPts) return b.harmoniaPts - a.harmoniaPts;
      return b.totalCombinadoPts - a.totalCombinadoPts;
    });
    return sorted[0]?.talento.id || null;
  }, [shortlistFinalOrdenada, temGrupoAssociado]);

  // Helpers de persistência
  const showToast = (msg: string, ms = 4000) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), ms);
  };

  const persistirVagaNoBanco = async (
    vagaAtualizada: VagaData,
    silent = false
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/vagas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(vagaAtualizada),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Erro ao salvar alterações da vaga.");
      }
      if (!silent) {
        showToast("💾 Alterações salvas no Supabase com sucesso!");
      }
      return true;
    } catch (err) {
      console.error(err);
      if (!silent) {
        showToast("❌ Erro ao salvar alterações no banco.");
      }
      return false;
    }
  };

  const handleToggleShortlist = (nomeTalento: string) => {
    if (!vagaAtiva) return;
    const exists = (vagaAtiva.candidatos_associados || []).includes(nomeTalento);
    const updatedLista = exists
      ? vagaAtiva.candidatos_associados.filter((n) => n !== nomeTalento)
      : [...(vagaAtiva.candidatos_associados || []), nomeTalento];
    const updatedVaga: VagaData = {
      ...vagaAtiva,
      candidatos_associados: updatedLista,
      updated_at: new Date().toISOString(),
    };
    setVagas((prev) =>
      prev.map((v) => (v.id === vagaAtiva.id ? updatedVaga : v))
    );
    void persistirVagaNoBanco(updatedVaga, true);
  };

  const handleOpenProcesso = (
    vagaId: number,
    mode: "ranking" | "harmonia" | "shortlist_final"
  ) => {
    const targetVaga = vagas.find((v) => v.id === vagaId);
    setSelectedVagaId(vagaId);
    setActiveMode(mode);
    setScreen("processo");
    setIsEditingDetalhes(false);
    setRecalculoConcluidoBanner(false);
    setActiveHarmoniaIdx(0);
    setCustomizeOpen(false);
    if (targetVaga) {
      setCandidatoEmSelecao(targetVaga.candidato_selecionado || "");
    }
  };

  const handleOpenDetalhes = (vagaId: number) => {
    const targetVaga = vagas.find((v) => v.id === vagaId);
    setSelectedVagaId(vagaId);
    setScreen("detalhes");
    setIsEditingDetalhes(false);
    setRecalculoConcluidoBanner(false);
    setNovaEditSkill("");
    if (targetVaga) {
      setEditPerfis([...(targetVaga.perfis_ideais || [])]);
      setEditSkills([...(targetVaga.soft_skills_ideais || [])]);
      setEditKans([...(targetVaga.kan_ideal || [])]);
      setCandidatoEmSelecao(targetVaga.candidato_selecionado || "");
    }
  };

  const handleStartEditingDetalhes = () => {
    if (!vagaAtiva) return;
    setEditPerfis([...(vagaAtiva.perfis_ideais || [])]);
    setEditSkills([...(vagaAtiva.soft_skills_ideais || [])]);
    setEditKans([...(vagaAtiva.kan_ideal || [])]);
    setEditEquipe(vagaAtiva.equipe_associada || "");
    setNovaEditSkill("");
    setRecalculoConcluidoBanner(false);
    setDetalhesMenuOpen(false);
    setIsEditingDetalhes(true);
  };

  const handleCancelEditingDetalhes = () => {
    if (vagaAtiva) {
      setEditPerfis([...(vagaAtiva.perfis_ideais || [])]);
      setEditSkills([...(vagaAtiva.soft_skills_ideais || [])]);
      setEditKans([...(vagaAtiva.kan_ideal || [])]);
      setEditEquipe(vagaAtiva.equipe_associada || "");
    }
    setNovaEditSkill("");
    setIsEditingDetalhes(false);
  };

  const handleQuickSaveEquipe = async (novaEquipe: string) => {
    if (!vagaAtiva) return;
    setInlineEditEquipe(false);
    const val = novaEquipe.trim();
    if ((vagaAtiva.equipe_associada || "") === val) return;
    const updatedVaga: VagaData = {
      ...vagaAtiva,
      equipe_associada: val || undefined,
      updated_at: new Date().toISOString(),
    };
    setVagas((prev) =>
      prev.map((v) => (v.id === vagaAtiva.id ? updatedVaga : v))
    );
    const ok = await persistirVagaNoBanco(updatedVaga, true);
    if (ok) {
      showToast(
        val
          ? `✅ Equipe "${val}" vinculada ao processo!`
          : "✅ Vínculo de equipe removido do processo."
      );
    }
  };

  const handleDuplicarProcesso = async () => {
    if (!vagaAtiva) return;
    setDetalhesMenuOpen(false);
    try {
      const res = await fetch("/api/vagas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome_vaga: `${vagaAtiva.nome_vaga} (Cópia)`,
          senioridade: vagaAtiva.senioridade,
          link_vaga: vagaAtiva.link_vaga,
          empresa: vagaAtiva.empresa,
          departamento: vagaAtiva.departamento,
          kan_ideal: vagaAtiva.kan_ideal || [],
          perfis_ideais: vagaAtiva.perfis_ideais || [],
          categorias_ideais: vagaAtiva.categorias_ideais || [],
          qualidades_ideais: vagaAtiva.qualidades_ideais || [],
          soft_skills_ideais: vagaAtiva.soft_skills_ideais || [],
          descricao_vaga: vagaAtiva.descricao_vaga || "",
          candidatos_associados: [],
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        throw new Error(json.error || "Erro ao duplicar processo.");
      }
      const novaVaga: VagaData = json.savedRecord || {
        ...vagaAtiva,
        id: Date.now(),
        nome_vaga: `${vagaAtiva.nome_vaga} (Cópia)`,
        candidatos_associados: [],
        candidato_selecionado: undefined,
        historico_harmonia: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setVagas((prev) => [novaVaga, ...prev]);
      setSelectedVagaId(novaVaga.id);
      showToast(`✅ Processo duplicado como "${novaVaga.nome_vaga}"!`);
    } catch (err) {
      showToast(
        `❌ ${err instanceof Error ? err.message : "Erro ao duplicar processo."}`
      );
    }
  };

  const handleToggleDraftItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    item: string
  ) => {
    setList((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSugerirDetalhesIA = async () => {
    if (!vagaAtiva) return;
    try {
      setIsSavingDetalhes(true);
      const calcRes = await fetch("/api/calculos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sugerir-requisitos-vaga",
          payload: {
            nome_vaga: vagaAtiva.nome_vaga,
            departamento: vagaAtiva.departamento,
            descricao_vaga: vagaAtiva.descricao_vaga,
            senioridade: vagaAtiva.senioridade,
          },
        }),
      });
      const calcJson = await calcRes.json();
      if (!calcRes.ok || !calcJson.success || !calcJson.result) {
        throw new Error(calcJson.error || "Motor de sugestão indisponível");
      }
      const sug = calcJson.result as {
        kan_ideal: string[];
        perfis_ideais: string[];
        soft_skills_ideais: string[];
      };
      if (Array.isArray(sug.perfis_ideais)) setEditPerfis(sug.perfis_ideais);
      if (Array.isArray(sug.soft_skills_ideais))
        setEditSkills(sug.soft_skills_ideais);
      if (Array.isArray(sug.kan_ideal)) setEditKans(sug.kan_ideal);
      showToast(
        "✨ Perfis dominantes e Skills preenchidos pela IA! Clique em Salvar para aplicar e recalcular."
      );
    } catch {
      showToast("⚠️ Motor de cálculo indisponível para sugerir requisitos.");
    } finally {
      setIsSavingDetalhes(false);
    }
  };

  const sameStringSet = (a: string[] = [], b: string[] = []) => {
    const sa = [...a].map((s) => s.trim()).filter(Boolean).sort();
    const sb = [...b].map((s) => s.trim()).filter(Boolean).sort();
    if (sa.length !== sb.length) return false;
    return sa.every((v, idx) => v === sb[idx]);
  };

  const handleSalvarDetalhesProcesso = async () => {
    if (!vagaAtiva) return;

    const foiEditado =
      !sameStringSet(vagaAtiva.perfis_ideais || [], editPerfis) ||
      !sameStringSet(vagaAtiva.soft_skills_ideais || [], editSkills) ||
      !sameStringSet(vagaAtiva.kan_ideal || [], editKans) ||
      (vagaAtiva.equipe_associada || "") !== editEquipe.trim();

    if (!foiEditado) {
      setIsEditingDetalhes(false);
      showToast("Nenhuma alteração nos parâmetros — ranking mantido.");
      return;
    }

    setIsSavingDetalhes(true);
    setRecalculoConcluidoBanner(false);

    const updatedVaga: VagaData = {
      ...vagaAtiva,
      perfis_ideais: editPerfis,
      soft_skills_ideais: editSkills,
      kan_ideal: editKans,
      equipe_associada: editEquipe.trim() || undefined,
      updated_at: new Date().toISOString(),
    };

    try {
      const ok = await persistirVagaNoBanco(updatedVaga, true);
      if (!ok) {
        showToast("❌ Não foi possível salvar as alterações do processo.");
        return;
      }

      setVagas((prev) =>
        prev.map((v) => (v.id === vagaAtiva.id ? updatedVaga : v))
      );

      // 1. Refazer o Ranking completo no motor comportamental
      setLoadingMatch(true);
      let novoMapaRanking: Record<string, MatchRankServerItem> = {};
      if (talentos.length > 0) {
        try {
          const rankRes = await fetch("/api/calculos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "calcular-match-vaga",
              payload: {
                vaga: {
                  id: updatedVaga.id,
                  kan_ideal: updatedVaga.kan_ideal || [],
                  perfis_ideais: updatedVaga.perfis_ideais || [],
                  soft_skills_ideais: updatedVaga.soft_skills_ideais || [],
                  qualidades_ideais: updatedVaga.qualidades_ideais || [],
                  categorias_ideais: updatedVaga.categorias_ideais || [],
                },
                talentos: talentos.map((t) => ({
                  id: t.id,
                  nome: t.nome,
                  kan_nome: t.kan_nome,
                  perfis_lista: t.perfis_lista,
                  qualidades_lista: t.qualidades_lista,
                  categorias_lista: t.categorias_lista,
                  scores_eixos: t.scores_eixos,
                })),
              },
            }),
          });
          const rankJson = await rankRes.json();
          if (rankJson.success && Array.isArray(rankJson.result?.resultados)) {
            for (const item of rankJson.result.resultados) {
              novoMapaRanking[item.talento_id] = item;
            }
          }
        } catch {
          // fallback silencioso
        }
      }
      setMatchResultsMap(novoMapaRanking);
      setLoadingMatch(false);

      // 2. Recalcular o Short List (candidatos do Short List ou novo Top 10 do Ranking refeito) + Harmonia
      const nomesAssociados = updatedVaga.candidatos_associados || [];
      const candidatosShortlistRecalc =
        nomesAssociados.length > 0
          ? talentos.filter((t) => nomesAssociados.includes(t.nome))
          : [...talentos]
              .sort(
                (a, b) =>
                  (novoMapaRanking[b.id]?.totalPts ?? 0) -
                  (novoMapaRanking[a.id]?.totalPts ?? 0)
              )
              .slice(0, 10);

      if (candidatosShortlistRecalc.length > 0 && alvoMembrosAtuais.length > 0) {
        setLoadingHarmonia(true);
        try {
          const harmRes = await fetch("/api/calculos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "calcular-harmonia-shortlist",
              payload: {
                membros_atuais: alvoMembrosAtuais.map((m) => ({
                  id: m.talento.id,
                  nome: m.talento.nome,
                  kan_nome: m.talento.kan_nome,
                  vertices_triangulo: m.talento.vertices_triangulo,
                  scores_eixos: m.talento.scores_eixos,
                })),
                candidatos: candidatosShortlistRecalc.map((t) => ({
                  id: t.id,
                  nome: t.nome,
                  kan_nome: t.kan_nome,
                  vertices_triangulo: t.vertices_triangulo,
                  scores_eixos: t.scores_eixos,
                })),
              },
            }),
          });
          const harmJson = await harmRes.json();
          if (harmJson.success && Array.isArray(harmJson.result?.resultados)) {
            const novoMapaHarm: Record<string, HarmoniaResultado> = {};
            for (const item of harmJson.result.resultados) {
              if (item.id && item.harmonia) {
                novoMapaHarm[item.id] = item.harmonia as HarmoniaResultado;
              }
            }
            setShortlistHarmoniaMap(novoMapaHarm);
          }
        } catch {
          // fallback silencioso
        } finally {
          setLoadingHarmonia(false);
        }
      } else {
        setShortlistHarmoniaMap({});
      }

      setIsEditingDetalhes(false);
      setRecalculoConcluidoBanner(true);
      showToast(
        `✨ Critérios atualizados — Ranking recalculado para os ${talentos.length} perfis!`
      );
    } finally {
      setIsSavingDetalhes(false);
      setLoadingMatch(false);
    }
  };

  const handleSalvarCandidatoSelecionado = async (nomeOverride?: string) => {
    if (!vagaAtiva) return;
    const nomeEscolhido = (nomeOverride ?? candidatoEmSelecao).trim();
    if (!nomeEscolhido) {
      showToast("⚠️ Selecione um candidato no Shortlist Final antes de salvar.");
      return;
    }
    setIsSavingCandidatoSelecionado(true);
    try {
      const listaAtual = vagaAtiva.candidatos_associados || [];
      const listaComEscolhido = listaAtual.includes(nomeEscolhido)
        ? listaAtual
        : [...listaAtual, nomeEscolhido];

      const updatedVaga: VagaData = {
        ...vagaAtiva,
        candidatos_associados: listaComEscolhido,
        candidato_selecionado: nomeEscolhido,
        updated_at: new Date().toISOString(),
      };
      setCandidatoEmSelecao(nomeEscolhido);
      setVagas((prev) =>
        prev.map((v) => (v.id === vagaAtiva.id ? updatedVaga : v))
      );
      await persistirVagaNoBanco(updatedVaga, true);
      showToast(
        `🏆 Candidato "${nomeEscolhido}" selecionado e salvo no processo "${vagaAtiva.nome_vaga}"!`
      );
    } finally {
      setIsSavingCandidatoSelecionado(false);
    }
  };

  const handleReabrirProcesso = async (vagaAlvo?: VagaData) => {
    const vg = vagaAlvo || vagaAtiva;
    if (!vg) return;
    const candidatoAnterior = vg.candidato_selecionado || "";
    const updatedVaga: VagaData = {
      ...vg,
      candidato_selecionado: undefined,
      updated_at: new Date().toISOString(),
    };
    setVagas((prev) => prev.map((v) => (v.id === vg.id ? updatedVaga : v)));
    setSelectedVagaId(vg.id);
    setCandidatoEmSelecao(candidatoAnterior);
    setActiveMode("shortlist_final");
    setScreen("processo");
    setCustomizeOpen(false);
    await persistirVagaNoBanco(updatedVaga, true);
    showToast(
      `🔄 Processo "${vg.nome_vaga}" reaberto! Apresentando o Shortlist Final para nova decisão.`
    );
  };

  const handleSugerirRequisitosIA = async () => {
    if (!vagaAtiva) return;
    try {
      setIsSavingRequisitos(true);
      const calcRes = await fetch("/api/calculos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sugerir-requisitos-vaga",
          payload: {
            nome_vaga: vagaAtiva.nome_vaga,
            departamento: vagaAtiva.departamento,
            descricao_vaga: vagaAtiva.descricao_vaga,
            senioridade: vagaAtiva.senioridade,
          },
        }),
      });
      const calcJson = await calcRes.json();
      if (!calcRes.ok || !calcJson.success || !calcJson.result) {
        throw new Error(calcJson.error || "Motor de sugestão indisponível");
      }
      const sug = calcJson.result as {
        kan_ideal: string[];
        perfis_ideais: string[];
        categorias_ideais: string[];
        qualidades_ideais: string[];
        soft_skills_ideais: string[];
      };
      const updatedVaga: VagaData = {
        ...vagaAtiva,
        kan_ideal: sug.kan_ideal,
        perfis_ideais: sug.perfis_ideais,
        categorias_ideais: sug.categorias_ideais,
        qualidades_ideais: sug.qualidades_ideais,
        soft_skills_ideais: sug.soft_skills_ideais,
      };
      setVagas((prev) =>
        prev.map((v) => (v.id === vagaAtiva.id ? updatedVaga : v))
      );
      await persistirVagaNoBanco(updatedVaga, true);
      showToast("✨ Requisitos comportamentais e Soft Skills sugeridos pela IA e salvos!");
    } catch {
      showToast("⚠️ Motor de cálculo indisponível para sugerir requisitos.");
    } finally {
      setIsSavingRequisitos(false);
    }
  };

  const handleToggleReqField = (
    field:
      | "kan_ideal"
      | "perfis_ideais"
      | "categorias_ideais"
      | "qualidades_ideais"
      | "soft_skills_ideais",
    value: string
  ) => {
    if (!vagaAtiva) return;
    const current = vagaAtiva[field] || [];
    const next = current.includes(value)
      ? current.filter((x) => x !== value)
      : [...current, value];
    const updatedVaga = { ...vagaAtiva, [field]: next };
    setVagas((prev) =>
      prev.map((v) => (v.id === vagaAtiva.id ? updatedVaga : v))
    );
  };

  const handleConfirmarSalvarHarmonia = async () => {
    if (!vagaAtiva || !candAtualItem) return;
    setIsSavingHarmonia(true);
    const agora = new Date();
    const dataFormatada = agora.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const novaAnalise: AnaliseHarmoniaItem = {
      id: `harmonia-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      data: dataFormatada,
      candidato: candAtualItem.talento.nome,
      candidato_kan: `KAN ${candAtualItem.talento.kan_nome}`,
      equipe: alvoRotuloSalvo,
      harmonia_score: candAtualItem.harmonia.totalPts,
      classificacao: candAtualItem.harmonia.classificacao,
      criterios: candAtualItem.harmonia.criterios.map((c) => ({
        titulo: c.titulo,
        nota: c.nota,
        sub: c.sub,
      })),
      observacoes: obsAnalista.trim(),
      salvo_em: agora.toISOString(),
    };

    try {
      const res = await fetch("/api/vagas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "salvar_analise_harmonia",
          vaga_id: vagaAtiva.id,
          analise: novaAnalise,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Erro ao salvar análise de harmonia.");
      }
      const updatedHist = (data.historico_harmonia as AnaliseHarmoniaItem[]) || [
        novaAnalise,
        ...(vagaAtiva.historico_harmonia || []),
      ];
      setVagas((prev) =>
        prev.map((v) =>
          v.id === vagaAtiva.id ? { ...v, historico_harmonia: updatedHist } : v
        )
      );
      showToast(
        `💾 Análise de ${candAtualItem.talento.nome} com ${alvoRotuloSalvo} (${candAtualItem.harmonia.totalPts} pts) salva no histórico!`
      );
    } catch (err) {
      showToast(
        `❌ ${err instanceof Error ? err.message : "Erro ao salvar análise."}`
      );
    } finally {
      setIsSavingHarmonia(false);
    }
  };

  const handleSelecionarEAlocarCandidato = async () => {
    if (!candAtualItem) return;
    setIsAllocatingCandidato(true);
    const cand = candAtualItem.talento;
    try {
      if (harmoniaTargetMode === "departamento") {
        const deptValueToSave =
          deptoHierarquiaAtivo?.departamento_id || selectedDeptNome;
        const res = await fetch("/api/talentos", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: cand.id,
            departamento: deptValueToSave,
          }),
        });
        if (!res.ok) {
          throw new Error("Não foi possível alocar o talento no departamento.");
        }
        cand.departamento = deptValueToSave;
        showToast(
          `🎉 "${cand.nome}" alocado com sucesso no departamento "${selectedDeptNome}"!`
        );
      } else if (equipeSelecionadaObj) {
        const jaMembro = equipeSelecionadaObj.membros.some(
          (m) => m.nome === cand.nome
        );
        if (!jaMembro) {
          const novosMembros = [
            ...equipeSelecionadaObj.membros,
            { nome: cand.nome, lider: false },
          ];
          const res = await fetch("/api/equipes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...equipeSelecionadaObj,
              membros: novosMembros,
            }),
          });
          if (!res.ok) {
            throw new Error("Não foi possível incluir o candidato na equipe.");
          }
          equipeSelecionadaObj.membros = novosMembros;
        }
        showToast(
          `🎉 "${cand.nome}" integrado com sucesso à equipe "${equipeSelecionadaObj.nome}"!`
        );
      }
    } catch (err) {
      showToast(
        `❌ ${err instanceof Error ? err.message : "Erro ao alocar candidato."}`
      );
    } finally {
      setIsAllocatingCandidato(false);
    }
  };

  const handleExcluirAnaliseHarmonia = async (analiseId: string) => {
    if (!vagaAtiva) return;
    try {
      const res = await fetch("/api/vagas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "excluir_analise_harmonia",
          vaga_id: vagaAtiva.id,
          analise_id: analiseId,
        }),
      });
      const data = await res.json();
      const updatedHist =
        (data.historico_harmonia as AnaliseHarmoniaItem[]) ||
        (vagaAtiva.historico_harmonia || []).filter((i) => i.id !== analiseId);
      setVagas((prev) =>
        prev.map((v) =>
          v.id === vagaAtiva.id ? { ...v, historico_harmonia: updatedHist } : v
        )
      );
      showToast("Registro removido do histórico da vaga.");
    } catch {
      showToast("Erro ao remover registro do histórico.");
    }
  };

  // ============================================================================
  // TELA 1: HUB RESUMIDO DE PROCESSOS SELETIVOS (UX/UI Padrão Linear / Stripe)
  // ============================================================================
  if (screen === "hub" || !vagaAtiva) {
    const qHub = normText(hubBusca);
    const matchesSearchAndCompany = (vg: VagaData) => {
      if (
        hubEmpresa !== "Todas" &&
        normText(vg.empresa) !== normText(hubEmpresa)
      ) {
        return false;
      }
      if (!qHub) return true;
      const searchable = normText(
        `${vg.nome_vaga} ${vg.empresa} ${vg.departamento} ${vg.senioridade} ${vg.candidato_selecionado || ""} ${(vg.kan_ideal || []).join(" ")} ${(vg.perfis_ideais || []).join(" ")} ${(vg.soft_skills_ideais || []).join(" ")}`
      );
      return qHub
        .split(/\s+/)
        .filter(Boolean)
        .every((tk) => searchable.includes(tk));
    };

    const vagasBase = vagas.filter(matchesSearchAndCompany);
    const ativosCount = vagasBase.filter((v) => !v.candidato_selecionado).length;
    const concluidosCount = vagasBase.filter((v) =>
      Boolean(v.candidato_selecionado)
    ).length;

    const vagasHubFiltradas = vagasBase.filter((vg) => {
      if (hubStatusTab === "ativos") return !vg.candidato_selecionado;
      if (hubStatusTab === "concluidos") return Boolean(vg.candidato_selecionado);
      return true;
    });

    return (
      <div className="space-y-5">
        {/* Cabeçalho limpo sem controles disputando espaço no topo */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Processos Seletivos
            </h1>
            <span className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {vagas.length} {vagas.length === 1 ? "vaga" : "vagas"}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Escolha um processo para analisar o <strong>Ranking Comportamental</strong>, simular <strong>Harmonia de Equipe</strong> ou fechar a <strong>Shortlist Final</strong>.
          </p>
        </div>

        {/* Abas de Status (Ativos | Concluídos | Todos) + Barra Unificada de Busca e Filtros */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100/80 dark:bg-slate-900 p-1">
              {(
                [
                  { id: "ativos", label: "Ativos", count: ativosCount },
                  { id: "concluidos", label: "Concluídos", count: concluidosCount },
                  { id: "todos", label: "Todos", count: vagasBase.length },
                ] as const
              ).map((tab) => {
                const isActive = hubStatusTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHubStatusTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                      isActive
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        isActive
                          ? "bg-slate-900 text-white dark:bg-blue-600"
                          : "bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Barra Única: Busca + Filtro Empresa + Gerenciar Vagas */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={hubBusca}
                onChange={(e) => setHubBusca(e.target.value)}
                placeholder="Buscar por cargo, departamento, KAN, perfil ou soft skill..."
                className="h-9 pl-9 pr-8 text-xs bg-white dark:bg-slate-950"
              />
              {hubBusca && (
                <button
                  type="button"
                  onClick={() => setHubBusca("")}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={hubEmpresa}
                onChange={(e) => setHubEmpresa(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="Todas">Empresa: Todas</option>
                {EMPRESAS_TENANT.map((emp) => (
                  <option key={emp.id} value={emp.nome}>
                    {emp.nome}
                  </option>
                ))}
              </select>

              <Button
                variant="outline"
                size="sm"
                onClick={onGoToVagas}
                className="h-9 gap-1.5 text-xs font-semibold shrink-0"
              >
                <Briefcase className="h-3.5 w-3.5" />
                Gerenciar Vagas
              </Button>

              <Button
                size="sm"
                onClick={openNovoProcessoModal}
                className="h-9 gap-1.5 bg-[#0B0F19] hover:bg-[#18345B] dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Processo
              </Button>
            </div>
          </div>
        </div>

        {vagasHubFiltradas.length === 0 ? (
          <Card className="p-10 text-center space-y-3 border-dashed">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {hubStatusTab === "ativos" && concluidosCount > 0
                ? "Nenhum processo ativo encontrado com os filtros atuais."
                : hubStatusTab === "concluidos"
                ? "Nenhum processo concluído ainda."
                : "Nenhum processo seletivo encontrado."}
            </p>
            <div className="flex items-center justify-center gap-2">
              {hubStatusTab !== "todos" && vagasBase.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setHubStatusTab("todos")}
                >
                  Ver todos os processos ({vagasBase.length})
                </Button>
              )}
              <Button size="sm" onClick={onGoToVagas}>
                <Plus className="h-4 w-4" />
                Gerenciar Vagas
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
            {vagasHubFiltradas.map((vg) => {
              const shortListCount = (vg.candidatos_associados || []).length;
              const histCount = (vg.historico_harmonia || []).length;
              const skills = vg.soft_skills_ideais || [];
              const visibleSkills = skills.slice(0, 2);
              const extraSkillsCount = Math.max(0, skills.length - visibleSkills.length);
              const isConcluido = Boolean(vg.candidato_selecionado);

              return (
                <Card
                  key={vg.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenDetalhes(vg.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleOpenDetalhes(vg.id);
                    }
                  }}
                  className="group relative flex flex-col justify-between gap-4 p-4 sm:p-5 cursor-pointer border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md transition-all"
                >
                  <div className="space-y-3.5">
                    {/* Topo do card: Depto/Senioridade + Badge discreto de Shortlist */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                          {vg.departamento} · {vg.senioridade}
                        </div>
                        <h2 className="mt-0.5 text-[15px] font-bold text-slate-900 dark:text-white leading-snug group-hover:text-[#18345B] dark:group-hover:text-blue-400 transition-colors">
                          {vg.nome_vaga}
                        </h2>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                          {vg.empresa}
                          {vg.equipe_associada
                            ? ` · Equipe: ${vg.equipe_associada}`
                            : ""}
                        </div>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isConcluido ? "bg-emerald-500" : "bg-[#ea580c]"
                          }`}
                        />
                        {shortListCount} Short
                      </span>
                    </div>

                    {/* Matriz compacta neutra (KAN, Perfil, Skills em 1 linha cada) */}
                    <div className="space-y-2 border-t border-slate-100 dark:border-slate-800/80 pt-3 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-12 shrink-0 text-[11px] font-semibold text-slate-400">
                          KAN:
                        </span>
                        <div className="flex flex-wrap items-center gap-1 min-w-0">
                          {(vg.kan_ideal || []).length > 0 ? (
                            vg.kan_ideal.map((k) => (
                              <span
                                key={k}
                                className="inline-flex items-center rounded-md border border-slate-200/90 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                              >
                                {k}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Não definido
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="w-12 shrink-0 text-[11px] font-semibold text-slate-400">
                          Perfil:
                        </span>
                        <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-300">
                          {(vg.perfis_ideais || []).length > 0
                            ? vg.perfis_ideais.join(" · ")
                            : "Não definido"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-12 shrink-0 text-[11px] font-semibold text-slate-400">
                          Skills:
                        </span>
                        <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                          {visibleSkills.length > 0 ? (
                            <>
                              {visibleSkills.map((sk) => (
                                <span
                                  key={sk}
                                  className="inline-flex items-center gap-1 truncate max-w-[130px] rounded-md border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                                  title={sk}
                                >
                                  <span className="h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                                  <span className="truncate">{sk}</span>
                                </span>
                              ))}
                              {extraSkillsCount > 0 && (
                                <span className="shrink-0 rounded-md border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                  +{extraSkillsCount}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Definir nos detalhes
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bloco de Concluído (aparece somente na aba Concluídos ou Todos) */}
                    {vg.candidato_selecionado && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Selecionado
                          </span>
                          <Badge variant="success" className="text-[10px]">
                            Concluído
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {vg.candidato_selecionado}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-[11px] font-semibold border-emerald-500/35 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/15 shrink-0"
                            onClick={() => void handleReabrirProcesso(vg)}
                          >
                            <RotateCcw className="h-3 w-3 mr-1" />
                            Reabrir
                          </Button>
                        </div>
                      </div>
                    )}

                    {histCount > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <History className="h-3 w-3 text-slate-400" />
                          Análises de harmonia salvas
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {histCount}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Rodapé limpo em 1 linha: 1 Primário + 1 Secundário + Ícone Bookmark (Shortlist) */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-800/80 pt-3"
                  >
                    <Button
                      size="sm"
                      className="h-8 flex-1 bg-[#0B0F19] hover:bg-[#18345B] dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs"
                      onClick={() => handleOpenProcesso(vg.id, "ranking")}
                    >
                      Analisar Ranking
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      onClick={() => handleOpenProcesso(vg.id, "harmonia")}
                    >
                      Harmonia ({shortListCount})
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      title="Abrir Shortlist Final"
                      aria-label="Abrir Shortlist Final"
                      className="h-8 w-8 shrink-0 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-500/10"
                      onClick={() =>
                        handleOpenProcesso(vg.id, "shortlist_final")
                      }
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* MODAL: NOVO PROCESSO SELETIVO COM SUGESTÃO DE IA PREDITIVA */}
        {showNovoProcessoModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onClick={() => !isSavingNovoProcesso && setShowNovoProcessoModal(false)}
          >
            <div
              className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Novo Processo Seletivo
                  </h3>
                  <p className="text-xs text-slate-500">
                    Cole o texto da vaga e clique em <strong>Sugestão de IA</strong> para mapear automaticamente os atributos ideais.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    !isSavingNovoProcesso && setShowNovoProcessoModal(false)
                  }
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={handleCriarNovoProcesso}
                className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs font-semibold">
                      Nome da Vaga / Processo *
                    </label>
                    <Input
                      required
                      value={npNome}
                      onChange={(e) => setNpNome(e.target.value)}
                      placeholder="Ex.: Gerente de Controladoria e Finanças"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Empresa *</label>
                    <select
                      value={npEmpresa}
                      onChange={(e) => setNpEmpresa(e.target.value)}
                      className="flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-xs"
                    >
                      {EMPRESAS_TENANT.map((emp) => (
                        <option key={emp.id} value={emp.nome}>
                          {emp.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Senioridade *</label>
                    <select
                      value={npSenioridade}
                      onChange={(e) =>
                        setNpSenioridade(
                          e.target.value as
                            | "Junior"
                            | "Pleno"
                            | "Senior"
                            | "Executivo"
                        )
                      }
                      className="flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-xs"
                    >
                      <option value="Junior">Junior</option>
                      <option value="Pleno">Pleno</option>
                      <option value="Senior">Senior</option>
                      <option value="Executivo">Executivo</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Departamento *</label>
                    <select
                      value={npDepto}
                      onChange={(e) => setNpDepto(e.target.value)}
                      className="flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-xs"
                    >
                      {DEPARTAMENTOS_OPCOES.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">
                      Link da Vaga (opcional)
                    </label>
                    <Input
                      value={npLink}
                      onChange={(e) => setNpLink(e.target.value)}
                      placeholder="https://..."
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Texto / Descrição Completa da Vaga
                  </label>
                  <textarea
                    rows={4}
                    value={npDescricao}
                    onChange={(e) => setNpDescricao(e.target.value)}
                    placeholder="Cole aqui as responsabilidades, desafios, requisitos e competências desejadas para a vaga..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card p-3 text-xs leading-relaxed"
                  />
                </div>

                {/* Botão Sugestão de IA + Campos Editáveis */}
                <VagaRequisitosIaSelector
                  nomeVaga={npNome}
                  departamento={npDepto}
                  senioridade={npSenioridade}
                  descricaoVaga={npDescricao}
                  kanIdeal={npKanIdeal}
                  setKanIdeal={setNpKanIdeal}
                  perfisIdeais={npPerfisIdeais}
                  setPerfisIdeais={setNpPerfisIdeais}
                  categoriasIdeais={npCategoriasIdeais}
                  setCategoriasIdeais={setNpCategoriasIdeais}
                  softSkillsIdeais={npSoftSkillsIdeais}
                  setSoftSkillsIdeais={setNpSoftSkillsIdeais}
                  revealed={npIaRevealed}
                  setRevealed={setNpIaRevealed}
                />

                <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSavingNovoProcesso}
                    onClick={() => setShowNovoProcessoModal(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSavingNovoProcesso}
                    className="bg-[#0B0F19] hover:bg-[#18345B] dark:bg-blue-600 text-white text-xs font-bold"
                  >
                    {isSavingNovoProcesso ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      "Criar Processo Seletivo"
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

  // ============================================================================
  // TELA 1.5: DETALHES DO PROCESSO SELETIVO (UX/UI PADRÃO LINEAR / NOTION / GREENHOUSE)
  // ============================================================================
  if (screen === "detalhes") {
    const todasPerfisOpcoesDetalhes = Array.from(
      new Set([
        ...PERFIS_OPCOES,
        ...(vagaAtiva.perfis_ideais || []),
        ...editPerfis,
      ])
    );
    const todasSkillsOpcoesDetalhes = Array.from(
      new Set([
        ...SOFT_SKILLS_OPCOES,
        ...(vagaAtiva.soft_skills_ideais || []),
        ...editSkills,
      ])
    );
    const dataAtualizacaoFmt = (() => {
      const raw = vagaAtiva.updated_at || vagaAtiva.created_at;
      if (!raw) return "—";
      const d = new Date(raw);
      return Number.isNaN(d.getTime())
        ? raw
        : d.toLocaleDateString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          });
    })();

    const top5Shortlist = shortlistFinalOrdenada.slice(0, 5);
    const temEmpateTecnicoTopo =
      top5Shortlist.length >= 2 &&
      top5Shortlist[0].totalCombinadoPts === top5Shortlist[1].totalCombinadoPts;
    const skillsList = vagaAtiva.soft_skills_ideais || [];
    const skillsVisiveis = showAllDetalhesSkills
      ? skillsList
      : skillsList.slice(0, 5);
    const skillsOcultasCount = Math.max(0, skillsList.length - 5);

    return (
      <div className="space-y-5">
        {toastMsg && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-xs flex items-center justify-between">
            <span>{toastMsg}</span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="ml-3 text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          </div>
        )}

        {/* CABEÇALHO LIMPO: VOLTAR + TÍTULO + BADGES DISCRETOS | 1 SECUNDÁRIO + 1 PRIMÁRIO + MENU ⋮ */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] px-4 py-3.5 sm:px-5 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setIsEditingDetalhes(false);
                  setInlineEditEquipe(false);
                  setScreen("hub");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Processos</span>
              </button>

              <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0B0F19] dark:text-white leading-tight truncate">
                  {vagaAtiva.nome_vaga}
                </h1>
                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  #{vagaAtiva.processo_id || vagaAtiva.id}
                </span>
                {vagaAtiva.candidato_selecionado ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Concluído
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Em Andamento
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenProcesso(vagaAtiva.id, "ranking")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <span>Ver Ranking</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() =>
                  handleOpenProcesso(vagaAtiva.id, "shortlist_final")
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B0F19] hover:bg-[#1E293B] dark:bg-slate-100 dark:hover:bg-white dark:text-[#0B0F19] px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors"
              >
                <Award className="h-3.5 w-3.5" />
                <span>Shortlist Final ({shortlistFinalOrdenada.length})</span>
              </button>

              <div className="relative" data-detalhes-menu-root>
                <button
                  type="button"
                  onClick={() => setDetalhesMenuOpen((prev) => !prev)}
                  title="Mais ações do processo"
                  aria-label="Mais ações do processo"
                  aria-expanded={detalhesMenuOpen}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                    detalhesMenuOpen
                      ? "border-slate-400 bg-slate-100 dark:border-slate-600 dark:bg-slate-800"
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
                  } text-slate-600 dark:text-slate-300`}
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {detalhesMenuOpen && (
                  <div className="absolute right-0 top-10 z-40 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl text-xs">
                    <button
                      type="button"
                      onClick={handleStartEditingDetalhes}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5 text-slate-500" />
                      <span>Editar Dados do Processo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicarProcesso()}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5 text-slate-500" />
                      <span>Duplicar Processo</span>
                    </button>
                    {vagaAtiva.candidato_selecionado && (
                      <button
                        type="button"
                        onClick={() => {
                          setDetalhesMenuOpen(false);
                          void handleReabrirProcesso(vagaAtiva);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reabrir Processo</span>
                      </button>
                    )}
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      onClick={() => {
                        setDetalhesMenuOpen(false);
                        onGoToVagas();
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                        <span>Gerenciar Vagas</span>
                      </span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {recalculoConcluidoBanner && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Critérios atualizados!</strong> Ranking e Shortlist
                  recalculados para os {talentos.length} perfis.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenProcesso(vagaAtiva.id, "ranking")}
                  className="font-semibold text-emerald-800 dark:text-emerald-300 hover:underline"
                >
                  Ver Ranking →
                </button>
                <button
                  type="button"
                  onClick={() => setRecalculoConcluidoBanner(false)}
                  className="text-emerald-600/70 hover:text-emerald-900 ml-1"
                >
                  ✕
                </button>
              </div>
            </div>
          )}
        </div>

        {/* GRID PRINCIPAL: RESUMO DA VAGA (ESQUERDA) + PARÂMETROS & SHORTLIST (DIREITA) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* COLUNA ESQUERDA: METADADOS COMPACTOS (2x3 SEM CAIXAS) + DESCRIÇÃO LEGÍVEL */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] p-5 shadow-2xs space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Resumo da Vaga
              </h2>
              <button
                type="button"
                onClick={onGoToVagas}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
              >
                <span>Gerenciar</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>

            {/* Grade limpa 2x3 estilo Notion/Linear (sem caixas pesadas) */}
            <dl className="grid grid-cols-2 gap-x-5 gap-y-4 text-xs">
              <div>
                <dt className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Empresa
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white truncate">
                  {vagaAtiva.empresa || "—"}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Departamento
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white truncate">
                  {vagaAtiva.departamento || "—"}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Senioridade
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {vagaAtiva.senioridade || "—"}
                </dd>
              </div>

              <div className="group">
                <dt className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Equipe Associada
                </dt>
                <dd className="mt-0.5">
                  {inlineEditEquipe ? (
                    <select
                      autoFocus
                      defaultValue={vagaAtiva.equipe_associada || ""}
                      onChange={(e) => void handleQuickSaveEquipe(e.target.value)}
                      onBlur={() => setInlineEditEquipe(false)}
                      className="h-7 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B0F19]"
                    >
                      <option value="">Não vinculada</option>
                      {equipes.map((eq) => (
                        <option key={eq.id} value={eq.nome}>
                          {eq.nome}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setInlineEditEquipe(true)}
                      title="Clique para vincular ou alterar equipe"
                      className="inline-flex items-center gap-1.5 text-left font-semibold text-slate-900 dark:text-white hover:text-[#0B0F19] dark:hover:text-sky-400"
                    >
                      <span
                        className={
                          vagaAtiva.equipe_associada
                            ? ""
                            : "text-slate-400 font-medium"
                        }
                      >
                        {vagaAtiva.equipe_associada || "Não vinculada"}
                      </span>
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-400 group-hover:border-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors">
                        {vagaAtiva.equipe_associada ? (
                          <Pencil className="h-2.5 w-2.5" />
                        ) : (
                          "+"
                        )}
                      </span>
                    </button>
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Atualizado em
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {dataAtualizacaoFmt}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Vaga Vinculada
                </dt>
                <dd
                  className="mt-0.5 font-semibold text-slate-900 dark:text-white truncate"
                  title={`#${vagaAtiva.id} · ${vagaAtiva.nome_vaga}`}
                >
                  #{vagaAtiva.id} · {vagaAtiva.nome_vaga}
                </dd>
              </div>
            </dl>

            {vagaAtiva.link_vaga && (
              <div>
                <a
                  href={vagaAtiva.link_vaga}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0369A1] dark:text-sky-400 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Abrir Link Externo da Vaga</span>
                </a>
              </div>
            )}

            {/* Descrição da Vaga acima da dobra, limpa e legível */}
            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Descrição da Vaga
              </div>
              <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {vagaAtiva.descricao_vaga && vagaAtiva.descricao_vaga.trim()
                  ? vagaAtiva.descricao_vaga
                  : "Nenhuma descrição detalhada cadastrada para esta vaga."}
              </div>
            </div>
          </div>

          {/* COLUNA DIREITA: PARÂMETROS EDITÁVEIS EM CONTEXTO + SHORTLIST DE ALTA LEITURA */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] p-5 shadow-2xs space-y-5">
            {/* Bloco 1: Parâmetros Comportamentais */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Parâmetros Comportamentais
                </h2>
                <button
                  type="button"
                  onClick={handleStartEditingDetalhes}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Pencil className="h-3 w-3 text-slate-500" />
                  <span>Editar</span>
                </button>
              </div>

              {/* KAN Ideal */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                  KAN Ideal
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(vagaAtiva.kan_ideal || []).length > 0 ? (
                    vagaAtiva.kan_ideal.map((k) => (
                      <span
                        key={k}
                        className="rounded-md border border-sky-200/80 dark:border-sky-800/60 bg-sky-50/70 dark:bg-sky-950/40 px-2.5 py-0.5 text-xs font-semibold text-sky-800 dark:text-sky-300"
                      >
                        {k}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">
                      Nenhum KAN definido
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleStartEditingDetalhes}
                    title="Editar KAN Ideal"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-400 hover:border-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Perfis Dominantes */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                  Perfis Dominantes
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(vagaAtiva.perfis_ideais || []).length > 0 ? (
                    vagaAtiva.perfis_ideais.map((pf) => (
                      <span
                        key={pf}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        {pf}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">
                      Nenhum perfil definido
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleStartEditingDetalhes}
                    title="Editar Perfis Dominantes"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-400 hover:border-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Soft Skills */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                  Soft Skills
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {skillsVisiveis.length > 0 ? (
                    skillsVisiveis.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/90 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/70 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        {sk}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">
                      Nenhuma soft skill definida
                    </span>
                  )}
                  {skillsOcultasCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllDetalhesSkills((p) => !p)}
                      className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                    >
                      {showAllDetalhesSkills
                        ? "Mostrar menos"
                        : `+${skillsOcultasCount}`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleStartEditingDetalhes}
                    title="Editar Soft Skills"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-400 hover:border-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Bloco 2: Top Shortlist Consolidado (Limpo, com foto, clicável e destaque de Empate Técnico) */}
            <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Top Shortlist Consolidado ({shortlistFinalOrdenada.length})
                  </span>
                  {temEmpateTecnicoTopo && (
                    <span
                      title="Os primeiros colocados possuem a mesma pontuação consolidada — compare o triângulo de harmonia ou o diagnóstico rápido para desempatar."
                      className="inline-flex items-center gap-1 rounded-full border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300"
                    >
                      Empate Técnico
                    </span>
                  )}
                  {(loadingMatch || loadingHarmonia) && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Recalculando...
                    </span>
                  )}
                </div>

                {shortlistFinalOrdenada.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenProcesso(vagaAtiva.id, "shortlist_final")
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
                  >
                    <span>Ver Todos</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                )}
              </div>

              {top5Shortlist.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-4 text-center">
                  Nenhum talento disponível para cálculo no momento.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                  {top5Shortlist.map((item, idx) => (
                    <button
                      key={item.talento.id}
                      type="button"
                      onClick={() => onInspectTalento(item.talento)}
                      title={`Abrir Diagnóstico Rápido de ${item.talento.nome}`}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left bg-white dark:bg-slate-900/30 hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-5 shrink-0 text-xs font-bold text-slate-400 dark:text-slate-500">
                          {idx + 1}º
                        </span>
                        {item.talento.avatar ? (
                          <img
                            src={item.talento.avatar}
                            alt={item.talento.nome}
                            width={34}
                            height={34}
                            className="h-8.5 w-8.5 shrink-0 rounded-full border border-slate-200 dark:border-slate-700 object-cover bg-slate-100 dark:bg-slate-800"
                          />
                        ) : (
                          <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                            {item.talento.nome.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs sm:text-[13px] font-bold text-[#0B0F19] dark:text-white truncate group-hover:text-[#0369A1] dark:group-hover:text-sky-400 transition-colors">
                            {item.talento.nome}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            KAN {item.talento.kan_nome} ·{" "}
                            {item.talento.perfis_lista.slice(0, 2).join(", ")}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-extrabold tracking-tight text-[#0B0F19] dark:text-white">
                          {item.totalCombinadoPts.toLocaleString("pt-BR")} pts
                        </div>
                        <div className="text-[10.5px] font-medium text-slate-400 dark:text-slate-500">
                          {item.rankingPts} Rank
                          {temGrupoAssociado
                            ? ` · +${item.harmoniaPts} Harm.`
                            : ""}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* GAVETA LATERAL (SLIDE-OVER DRAWER) PARA EDIÇÃO DE PARÂMETROS & EQUIPE */}
        {isEditingDetalhes && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
              onClick={() => {
                if (!isSavingDetalhes) handleCancelEditingDetalhes();
              }}
            />
            <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] shadow-2xl">
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Editar Parâmetros do Processo
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[320px]">
                    {vagaAtiva.nome_vaga}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSugerirDetalhesIA}
                    disabled={isSavingDetalhes}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#ea580c]" />
                    <span>Sugestão IA</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEditingDetalhes}
                    disabled={isSavingDetalhes}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700"
                    aria-label="Fechar gaveta de edição"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                {/* Equipe Associada */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    Equipe Associada (Harmonia)
                  </label>
                  <select
                    value={editEquipe}
                    onChange={(e) => setEditEquipe(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B0F19]"
                  >
                    <option value="">Não vinculada</option>
                    {equipes.map((eq) => (
                      <option key={eq.id} value={eq.nome}>
                        {eq.nome}
                      </option>
                    ))}
                  </select>
                </div>

                {/* KAN Ideal */}
                <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    KAN Ideal
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {KAN_OPCOES.map((opt) => {
                      const active = editKans.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            handleToggleDraftItem(editKans, setEditKans, opt)
                          }
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            active
                              ? "bg-[#0B0F19] text-white border-[#0B0F19] dark:bg-sky-600 dark:border-sky-600"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-400"
                          }`}
                        >
                          {active ? `✓ ${opt}` : opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Perfis Dominantes */}
                <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    Perfis Dominantes ({editPerfis.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {todasPerfisOpcoesDetalhes.map((opt) => {
                      const active = editPerfis.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            handleToggleDraftItem(
                              editPerfis,
                              setEditPerfis,
                              opt
                            )
                          }
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            active
                              ? "bg-[#0B0F19] text-white border-[#0B0F19] dark:bg-slate-100 dark:text-[#0B0F19]"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-400"
                          }`}
                        >
                          {active ? `✓ ${opt}` : opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Soft Skills */}
                <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    Soft Skills ({editSkills.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {todasSkillsOpcoesDetalhes.map((opt) => {
                      const active = editSkills.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            handleToggleDraftItem(
                              editSkills,
                              setEditSkills,
                              opt
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                            active
                              ? "bg-amber-600 text-white border-amber-600"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-amber-500"
                          }`}
                        >
                          {active ? `✓ ${opt}` : opt}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <Input
                      value={novaEditSkill}
                      onChange={(e) => setNovaEditSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const v = novaEditSkill.trim();
                          if (v && !editSkills.includes(v)) {
                            setEditSkills((prev) => [...prev, v]);
                          }
                          setNovaEditSkill("");
                        }
                      }}
                      placeholder="Adicionar nova Soft Skill..."
                      className="h-9 text-xs bg-white dark:bg-slate-900"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const v = novaEditSkill.trim();
                        if (v && !editSkills.includes(v)) {
                          setEditSkills((prev) => [...prev, v]);
                        }
                        setNovaEditSkill("");
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar
                    </Button>
                  </div>
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/50">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCancelEditingDetalhes}
                  disabled={isSavingDetalhes}
                >
                  Cancelar
                </Button>
                <button
                  type="button"
                  onClick={() => void handleSalvarDetalhesProcesso()}
                  disabled={isSavingDetalhes}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B0F19] hover:bg-[#1E293B] dark:bg-slate-100 dark:hover:bg-white dark:text-[#0B0F19] px-4 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                >
                  {isSavingDetalhes ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Recalculando...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      <span>Salvar e Recalcular</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // TELA 2: WORKSPACE DO PROCESSO (MODO 1: RANKING | MODO 2: HARMONIA)
  // ============================================================================
  const minTierStyle = getHeatTierStyle(minPontos);
  const todasQualidadesOpcoes = Array.from(
    new Set([...QUALIDADES_OPCOES, ...(vagaAtiva.qualidades_ideais || [])])
  );
  const todasSoftSkillsOpcoes = Array.from(
    new Set([...SOFT_SKILLS_OPCOES, ...(vagaAtiva.soft_skills_ideais || [])])
  );

  // Triângulos para plotagem sobre o Plano de Tesla (Candidato laranja + Equipe/Depto)
  const triangleMembersWithCandidate = candAtualItem
    ? ([
        ...alvoMembrosAtuais
          .filter((m) => m.talento.nome !== candAtualItem.talento.nome)
          .map((m) => ({
            nome: m.talento.nome,
            vertices: m.talento.vertices_triangulo,
            isLider: m.isLider,
            isCandidatoDestaque: false,
          })),
        {
          nome: candAtualItem.talento.nome,
          vertices: candAtualItem.talento.vertices_triangulo,
          isLider: false,
          isCandidatoDestaque: true,
        },
      ] as {
        nome: string;
        vertices: [number, number, number];
        isLider?: boolean;
        isCandidatoDestaque?: boolean;
      }[])
    : [];

  return (
    <div className="space-y-4 pt-2 pb-20">
      {toastMsg && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-semibold flex items-center justify-between shadow-sm">
          <span>{toastMsg}</span>
          <button onClick={() => setToastMsg(null)} className="ml-3 opacity-75 hover:opacity-100 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Cabeçalho Compacto do Processo + Stepper Minimalista */}
      <Card className="overflow-hidden border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="px-4 pt-3.5 pb-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setScreen("hub")}
                className="h-8 px-2.5 text-xs font-semibold border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Processos
              </Button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-extrabold leading-snug text-slate-900 dark:text-white truncate">
                    {vagaAtiva.nome_vaga}
                  </h1>
                  <span className="hidden sm:inline text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {vagaAtiva.empresa} · {vagaAtiva.departamento} · {vagaAtiva.senioridade}
                  </span>
                </div>
                {((vagaAtiva.kan_ideal || []).length > 0 || (vagaAtiva.perfis_ideais || []).length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    {(vagaAtiva.kan_ideal || []).map((k) => (
                      <span
                        key={k}
                        className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300"
                      >
                        KAN: {k}
                      </span>
                    ))}
                    {(vagaAtiva.perfis_ideais || []).map((pf) => (
                      <span
                        key={pf}
                        className="inline-flex items-center rounded-md bg-slate-100/80 dark:bg-slate-800/80 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300"
                      >
                        {pf}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleOpenDetalhes(vagaAtiva.id)}
                className="h-8 px-2.5 text-xs font-semibold border-slate-200 dark:border-slate-700"
              >
                <FileText className="h-3.5 w-3.5" />
                Detalhes
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCustomizeOpen(!customizeOpen)}
                className={`h-8 px-2.5 text-xs font-semibold border-slate-200 dark:border-slate-700 ${
                  customizeOpen ? "bg-slate-100 dark:bg-slate-800" : ""
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                IA / Critérios
                {customizeOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>

        {/* Painel Recolhível de Ajuste de Requisitos & IA */}
        {customizeOpen && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Ajustar Matriz Comportamental da Vaga
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSugerirRequisitosIA}
                  disabled={isSavingRequisitos}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#ea580c]" />
                  Sugerir com IA
                </Button>
                <Button
                  size="sm"
                  onClick={() => persistirVagaNoBanco(vagaAtiva)}
                  disabled={isSavingRequisitos}
                >
                  <Save className="h-3.5 w-3.5" />
                  Salvar Requisitos
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5">
                <span className="font-bold text-slate-500 uppercase text-[10px]">
                  KAN Ideal
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {KAN_OPCOES.map((opt) => {
                    const active = (vagaAtiva.kan_ideal || []).includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleToggleReqField("kan_ideal", opt)}
                        className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                          active
                            ? "bg-[#18345B] text-white border-[#18345B]"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        }`}
                      >
                        {active ? `✓ ${opt}` : opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-bold text-slate-500 uppercase text-[10px]">
                  Perfis Ideais
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PERFIS_OPCOES.map((opt) => {
                    const active = (vagaAtiva.perfis_ideais || []).includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          handleToggleReqField("perfis_ideais", opt)
                        }
                        className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                          active
                            ? "bg-[#ea580c] text-white border-[#ea580c]"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        }`}
                      >
                        {active ? `✓ ${opt}` : opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <span className="font-bold text-slate-500 uppercase text-[10px]">
                  Soft Skills Ideais
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {todasSoftSkillsOpcoes.map((opt) => {
                    const active = (vagaAtiva.soft_skills_ideais || []).includes(
                      opt
                    );
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          handleToggleReqField("soft_skills_ideais", opt)
                        }
                        className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                          active
                            ? "bg-amber-600 text-white border-amber-600"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        }`}
                      >
                        {active ? `✓ ${opt}` : opt}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-1 max-w-sm">
                  <Input
                    value={novaSoftSkill}
                    onChange={(e) => setNovaSoftSkill(e.target.value)}
                    placeholder="Adicionar Soft Skill personalizada..."
                    className="h-8 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const v = novaSoftSkill.trim();
                      if (v) {
                        handleToggleReqField("soft_skills_ideais", v);
                        setNovaSoftSkill("");
                      }
                    }}
                  >
                    +
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-bold text-slate-500 uppercase text-[10px]">
                  Categorias Ideais
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIAS_OPCOES.map((opt) => {
                    const active = (vagaAtiva.categorias_ideais || []).includes(
                      opt
                    );
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          handleToggleReqField("categorias_ideais", opt)
                        }
                        className={`rounded-lg border px-2 py-0.5 font-semibold transition ${
                          active
                            ? "bg-[#18345B] text-white border-[#18345B]"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        }`}
                      >
                        {active ? `✓ ${opt}` : opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-bold text-slate-500 uppercase text-[10px]">
                  Qualidades Ideais
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {todasQualidadesOpcoes.slice(0, 14).map((opt) => {
                    const active = (vagaAtiva.qualidades_ideais || []).includes(
                      opt
                    );
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          handleToggleReqField("qualidades_ideais", opt)
                        }
                        className={`rounded-lg border px-2 py-0.5 font-semibold transition ${
                          active
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        }`}
                      >
                        {active ? `✓ ${opt}` : opt}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-1 max-w-sm">
                  <Input
                    value={novaQualidade}
                    onChange={(e) => setNovaQualidade(e.target.value)}
                    placeholder="Adicionar qualidade..."
                    className="h-8 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const v = novaQualidade.trim();
                      if (v) {
                        handleToggleReqField("qualidades_ideais", v);
                        setNovaQualidade("");
                      }
                    }}
                  >
                    +
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Banner de Candidato Selecionado no Processo (com opção de Reabrir) */}
        {vagaAtiva.candidato_selecionado && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 p-1.5">
                <Award className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Processo Concluído · Candidato Selecionado
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {vagaAtiva.candidato_selecionado}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-8 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 font-semibold text-xs"
                onClick={() => void handleReabrirProcesso(vagaAtiva)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reabrir Processo
              </Button>
            </div>
          </div>
        )}
        </div>

        {/* Stepper Minimalista Linear (Regra 90/10 — Deep Blue #0B0F19 ativo) */}
        <div
          role="tablist"
          aria-label="Etapas do Processo Seletivo"
          className="flex items-center gap-1 sm:gap-6 px-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 overflow-x-auto"
        >
          {[
            {
              id: "ranking" as const,
              step: "1",
              label: "Ranking",
              count: rankingFiltrado.length,
            },
            {
              id: "harmonia" as const,
              step: "2",
              label: "Harmonia",
              count: shortlistTalentos.length,
            },
            {
              id: "shortlist_final" as const,
              step: "3",
              label: "Shortlist Final",
              count: shortlistFinalOrdenada.length,
            },
          ].map((tab) => {
            const isActive = activeMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveMode(tab.id)}
                className={`relative flex items-center gap-2 py-3 px-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer border-b-2 -mb-px ${
                  isActive
                    ? "border-[#0B0F19] dark:border-white text-[#0B0F19] dark:text-white"
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? "bg-[#0B0F19] text-white dark:bg-white dark:text-slate-950"
                      : "border border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {tab.step}
                </span>
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    isActive
                      ? "bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white"
                      : "bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* ====================================================================
          MODO 1: SELEÇÃO POR RANKING (PONTUAÇÃO MAPA DE CALOR + FINE-TUNE PTS)
      ==================================================================== */}
      {activeMode === "ranking" && (
        <Card className="p-4 sm:p-5 space-y-4 border-slate-200/90 dark:border-slate-800">
          {/* Barra de Filtro Única e Limpa (sem botões duplicados de navegação) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 px-3.5 py-2.5">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={buscaRanking}
                onChange={(e) => setBuscaRanking(e.target.value)}
                placeholder="Filtrar talento..."
                className="h-8 pl-8 text-xs bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Corte: <strong className="text-slate-900 dark:text-white tabular-nums">≥ {minPontos} pts</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={750}
                  step={10}
                  value={minPontos}
                  onChange={(e) => setMinPontos(Number(e.target.value))}
                  className="w-28 sm:w-36 accent-[#0B0F19] dark:accent-white cursor-pointer"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {[
                  { pts: 0, lbl: "Todos" },
                  { pts: 150, lbl: "150+" },
                  { pts: 300, lbl: "300+" },
                  { pts: 450, lbl: "450+" },
                  { pts: 600, lbl: "600+" },
                ].map((preset) => (
                  <button
                    key={preset.pts}
                    type="button"
                    onClick={() => setMinPontos(preset.pts)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      minPontos === preset.pts
                        ? "bg-[#0B0F19] text-white border-[#0B0F19] dark:bg-white dark:text-slate-950 dark:border-white"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600"
                    }`}
                  >
                    {preset.lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {loadingMatch
                ? "Calculando pontuação no motor mam-kantechrh..."
                : `Exibindo ${Math.min(visibleRankingCount, rankingFiltrado.length)} de ${rankingFiltrado.length} talento(s) com ≥ ${minPontos} pts`}
            </span>
            <span className="tabular-nums">
              <strong className="text-slate-900 dark:text-white">{shortlistTalentos.length}</strong> selecionado(s) no Short List
            </span>
          </div>

          {/* Tabela de Ranking com Checkboxes -> Short List */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 px-2 w-10 text-center">Sel.</th>
                  <th className="py-2.5 px-2">Talento</th>
                  <th className="py-2.5 px-2">KAN</th>
                  <th className="py-2.5 px-2">Perfis</th>
                  <th className="py-2.5 px-2">Soft Skills</th>
                  <th className="py-2.5 px-2 text-right">Pontuação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {rankingFiltrado.slice(0, visibleRankingCount).map((row) => {
                  const inSL = (vagaAtiva.candidatos_associados || []).includes(
                    row.talento.nome
                  );
                  const tier = getHeatTierStyle(row.totalPts);
                  const pctBar = Math.min(100, Math.round((row.totalPts / 840) * 100));
                  const dotColor =
                    row.totalPts >= 600
                      ? "bg-emerald-500"
                      : row.totalPts >= 450
                      ? "bg-sky-500"
                      : row.totalPts >= 300
                      ? "bg-amber-500"
                      : "bg-slate-400";
                  const barColor =
                    row.totalPts >= 600
                      ? "bg-emerald-500"
                      : row.totalPts >= 450
                      ? "bg-sky-500"
                      : row.totalPts >= 300
                      ? "bg-amber-500"
                      : "bg-slate-400";
                  return (
                    <tr
                      key={row.talento.id}
                      onClick={() => handleToggleShortlist(row.talento.nome)}
                      className={`transition-colors cursor-pointer ${
                        inSL
                          ? "bg-slate-50/90 dark:bg-slate-900/60"
                          : "hover:bg-slate-50/60 dark:hover:bg-slate-900/30"
                      }`}
                    >
                      <td
                        className="py-2.5 px-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={inSL}
                          onChange={() =>
                            handleToggleShortlist(row.talento.nome)
                          }
                          className="h-4 w-4 accent-[#0B0F19] dark:accent-white cursor-pointer rounded"
                          aria-label={`Adicionar ${row.talento.nome} ao Short List`}
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2">
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {row.talento.nome}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {row.talento.cargo || row.talento.profissao}
                              {row.talento.departamento
                                ? ` · ${row.talento.departamento}`
                                : ""}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectTalento(row.talento);
                            }}
                            title="Abrir Diagnóstico Individual"
                            className="rounded-md p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {row.talento.kan_nome}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                        <div>{row.talento.perfis_lista.slice(0, 3).join(", ")}</div>
                        <div className="text-[10px] text-slate-400">
                          {row.perfilStatus}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 font-medium text-slate-700 dark:text-slate-300">
                        {row.softStatus}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <div className="inline-flex flex-col items-end gap-1 min-w-[116px]">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                              {row.totalPts} pts
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                              {tier.label}
                            </span>
                          </div>
                          <div className="w-24 h-1 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${pctBar}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rankingFiltrado.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-slate-400 text-xs"
                    >
                      Nenhum talento atingiu o corte de ≥ {minPontos} pts. Reduza o corte para visualizar mais talentos.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {rankingFiltrado.length > visibleRankingCount && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setVisibleRankingCount((c) => c + 40)}
              >
                Mostrar mais 40 talentos
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setVisibleRankingCount(rankingFiltrado.length)}
              >
                Ver todos ({rankingFiltrado.length})
              </Button>
            </div>
          )}

          {/* Barra de Ação Flutuante ao selecionar 1+ talentos */}
          {shortlistTalentos.length > 0 && (
            <div className="sticky bottom-4 z-30 flex justify-center pt-2 pointer-events-none">
              <div className="pointer-events-auto flex items-center gap-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-2.5 shadow-lg">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-slate-950 px-1.5 text-[11px] font-bold tabular-nums">
                    {shortlistTalentos.length}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {shortlistTalentos.length === 1
                      ? "talento selecionado"
                      : "talentos selecionados"}
                  </span>
                </div>
                <Button
                  size="sm"
                  className="h-8 bg-[#0B0F19] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-semibold text-xs cursor-pointer"
                  onClick={() => setActiveMode("harmonia")}
                >
                  Avançar para Harmonia
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* ====================================================================
          MODO 2: HARMONIA DE EQUIPE (EQUIPE/DEPTO + SHORT LIST 1 A 1 + PLANO DE TESLA)
      ==================================================================== */}
      {activeMode === "harmonia" && (
        <div className="space-y-4">
          {/* Seletor de Alvo da Harmonia: Equipe vs Departamento (com integrantes recolhíveis) */}
          <Card className="p-3.5 border-slate-200/90 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Alvo:
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setHarmoniaTargetMode("equipe");
                      setActiveHarmoniaIdx(0);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      harmoniaTargetMode === "equipe"
                        ? "bg-[#0B0F19] text-white dark:bg-white dark:text-slate-950 shadow-xs"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <UsersRound className="h-3.5 w-3.5" />
                    Equipe
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHarmoniaTargetMode("departamento");
                      setActiveHarmoniaIdx(0);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      harmoniaTargetMode === "departamento"
                        ? "bg-[#0B0F19] text-white dark:bg-white dark:text-slate-950 shadow-xs"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Departamento
                  </button>
                </div>

                {harmoniaTargetMode === "equipe" ? (
                  <SearchableSelect
                    className="w-56"
                    ariaLabel="Selecionar equipe alvo da harmonia"
                    placeholder="Buscar equipe..."
                    emptyMessage="Nenhuma equipe encontrada."
                    value={selectedEquipeNome}
                    options={equipes.map((eq) => ({
                      value: eq.nome,
                      label: eq.nome,
                      sublabel: `${eq.membros.length} membros`,
                      searchText: [eq.empresa, eq.departamento]
                        .filter(Boolean)
                        .join(" "),
                    }))}
                    onChange={(val) => {
                      setSelectedEquipeNome(val);
                      setActiveHarmoniaIdx(0);
                    }}
                  />
                ) : (
                  <select
                    value={selectedDeptNome}
                    onChange={(e) => {
                      setSelectedDeptNome(e.target.value);
                      setActiveHarmoniaIdx(0);
                    }}
                    className="h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {opcoesDepartamentos.map((dep) => (
                      <option key={dep} value={dep}>
                        {dep}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowAlvoMembros((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <UsersRound className="h-3.5 w-3.5 text-slate-500" />
                {alvoMembrosAtuais.length} integrante(s)
                {showAlvoMembros ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
            </div>

            {showAlvoMembros && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5 text-xs">
                {alvoMembrosAtuais.length === 0 ? (
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    Nenhum colaborador encontrado neste grupo
                  </span>
                ) : (
                  alvoMembrosAtuais.map((m) => (
                    <span
                      key={m.talento.id}
                      className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                    >
                      {m.isLider ? "👑 " : ""}
                      {m.talento.nome.split(" ")[0]}{" "}
                      <span className="text-slate-400">
                        ({m.talento.kan_nome})
                      </span>
                    </span>
                  ))
                )}
              </div>
            )}
          </Card>

          {shortlistOrdenada.length === 0 ? (
            <Card className="p-10 text-center space-y-3 border-slate-200/90 dark:border-slate-800">
              <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Seu Short List está vazio
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Volte à etapa <strong>1. Ranking</strong> e marque os talentos desejados na tabela para analisá-los 1 a 1 sobre o Plano de Tesla.
              </p>
              <Button
                size="sm"
                className="bg-[#0B0F19] hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white"
                onClick={() => setActiveMode("ranking")}
              >
                Ir para Ranking
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Coluna Esquerda: Short List Ranqueado por Harmonia (1 a 1) */}
              <Card className="lg:col-span-5 p-4 space-y-3 h-fit border-slate-200/90 dark:border-slate-800">
                <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Short List — {alvoNomeExibicao}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Selecione um candidato para plotar os triângulos
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() =>
                        setActiveHarmoniaIdx(
                          (i) =>
                            (i - 1 + shortlistOrdenada.length) %
                            shortlistOrdenada.length
                        )
                      }
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs font-mono px-1.5 text-slate-600 dark:text-slate-300">
                      {safeHarmoniaIdx + 1}/{shortlistOrdenada.length}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() =>
                        setActiveHarmoniaIdx(
                          (i) => (i + 1) % shortlistOrdenada.length
                        )
                      }
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {loadingHarmonia && (
                  <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-600 dark:text-slate-300" />
                    Calculando geometria de harmonia no motor mam-kantechrh...
                  </div>
                )}

                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {shortlistOrdenada.map((item, idx) => {
                    const isSelected =
                      candAtualItem?.talento.id === item.talento.id;
                    const isBest = item.talento.id === melhorHarmoniaId;
                    const h = item.harmonia;
                    const classificacaoDuplicaRepulsao =
                      h.temSobreposicaoTotal &&
                      /repuls/i.test(h.classificacao || "");
                    return (
                      <button
                        key={item.talento.id}
                        type="button"
                        onClick={() => setActiveHarmoniaIdx(idx)}
                        className={`w-full rounded-xl border p-3 text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? "border-[#0B0F19] dark:border-slate-300 bg-slate-50/90 dark:bg-slate-900/70 ring-1 ring-[#0B0F19]/20 dark:ring-slate-300/30"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold truncate text-slate-900 dark:text-white">
                              {idx + 1}º {item.talento.nome}
                            </span>
                            {isBest && (
                              <span className="rounded-full border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                                Melhor encaixe
                              </span>
                            )}
                            {h.temSobreposicaoTotal && (
                              <span className="rounded-full border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 px-2 py-0.5 text-[10px] font-semibold">
                                ⚠ Repulsão
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            KAN {item.talento.kan_nome}
                            {item.rankingPts > 0
                              ? ` · Ranking: ${item.rankingPts} pts`
                              : ""}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                            {h.totalPts} pts
                          </div>
                          {!classificacaoDuplicaRepulsao && h.classificacao && (
                            <div className="text-[10px] text-slate-500">
                              {h.classificacao}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>

              {/* Coluna Direita: Plano de Tesla + Alertas + 5 Critérios Oficiais */}
              {candAtualItem && (
                <Card className="lg:col-span-7 p-4 sm:p-5 space-y-4 border-slate-200/90 dark:border-slate-800">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Plano de Tesla: {candAtualItem.talento.nome} +{" "}
                          {harmoniaTargetMode === "departamento"
                            ? "Depto."
                            : "Equipe"}{" "}
                          {alvoNomeExibicao}
                        </h3>
                        {candAtualItem.talento.id === melhorHarmoniaId && (
                          <span className="rounded-full border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                            Melhor Encaixe
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Triângulo destaque = candidato · {alvoMembrosAtuais.length} integrante(s) no mapa
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white shrink-0">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Harmonia:</span>
                      <span className="tabular-nums">{candAtualItem.harmonia.totalPts} pts</span>
                      {(candAtualItem.harmonia.temSobreposicaoTotal ||
                        candAtualItem.harmonia.alertas.length > 0) && (
                        <span
                          title={
                            candAtualItem.harmonia.alertas
                              .map((a) => a.texto)
                              .join(" | ") ||
                            "Alerta de repulsão (sobreposição de vértices)"
                          }
                          className="inline-flex items-center text-red-600 dark:text-red-400 cursor-help"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Plotagem Oficial sobre o Plano de Tesla (plano_kan_fundo.jpg + esfera preta exclusiva no KAN) */}
                  <KanTrianglesSvg membros={triangleMembersWithCandidate} />

                  {/* Banners de Alerta de Repulsão (Sobreposição Total de Vértices) */}
                  {candAtualItem.harmonia.alertas.length > 0 && (
                    <div className="space-y-2">
                      {candAtualItem.harmonia.alertas.map((al, i) => (
                        <div
                          key={i}
                          className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2.5 ${
                            al.severidade === "critico"
                              ? "border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 text-red-800 dark:text-red-300"
                              : "border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300"
                          }`}
                        >
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                          <div>
                            <div className="font-bold uppercase tracking-wider text-[10px]">
                              {al.severidade === "critico"
                                ? "Alerta de Repulsão (Sobreposição Total + Mesmo KAN)"
                                : "Alerta de Repulsão (Sobreposição Total de Vértices)"}
                            </div>
                            <div className="mt-0.5 opacity-90">{al.texto}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 5 Critérios Oficiais da Análise de Harmonia */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {candAtualItem.harmonia.criterios.map((c) => {
                      const ptsVal = c.pts ?? 0;
                      const dotCls =
                        ptsVal >= 100
                          ? "bg-emerald-500"
                          : ptsVal === 0
                          ? "bg-red-500"
                          : "bg-amber-500";
                      return (
                        <div
                          key={c.titulo}
                          className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-2.5 text-center"
                        >
                          <div
                            className="text-[10px] font-semibold uppercase text-slate-500 truncate"
                            title={c.titulo}
                          >
                            {c.titulo}
                          </div>
                          <div className="inline-flex items-center justify-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                            <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
                            {c.nota}
                          </div>
                          <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                            {c.sub}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Observação + Ações de Salvamento e Alocação */}
                  <div className="space-y-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                    <textarea
                      value={obsAnalista}
                      onChange={(e) => setObsAnalista(e.target.value)}
                      rows={2}
                      placeholder="Observações do recrutador / gestor sobre o encaixe comportamental..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2.5 text-xs"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowHistorico(!showHistorico)}
                      >
                        <History className="h-3.5 w-3.5" />
                        Histórico ({(vagaAtiva.historico_harmonia || []).length})
                      </Button>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleSelecionarEAlocarCandidato}
                          disabled={isAllocatingCandidato}
                        >
                          <UserCheck className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                          {isAllocatingCandidato
                            ? "Alocando..."
                            : harmoniaTargetMode === "departamento"
                            ? "Alocar no Depto."
                            : "Integrar à Equipe"}
                        </Button>
                        <Button
                          size="sm"
                          className="bg-[#0B0F19] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-semibold"
                          onClick={handleConfirmarSalvarHarmonia}
                          disabled={isSavingHarmonia}
                        >
                          <Save className="h-3.5 w-3.5" />
                          {isSavingHarmonia
                            ? "Salvando..."
                            : "Confirmar e Salvar Análise"}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Histórico Recolhível de Análises Salvas */}
                  {showHistorico && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 space-y-2">
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Análises Salvas neste Processo
                      </div>
                      {(vagaAtiva.historico_harmonia || []).length === 0 ? (
                        <p className="text-xs text-slate-400">
                          Nenhuma análise salva ainda.
                        </p>
                      ) : (
                        (vagaAtiva.historico_harmonia || []).map((h) => (
                          <div
                            key={h.id}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 flex items-start justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white">
                                {h.candidato} · {h.equipe} ·{" "}
                                <span className="text-slate-700 dark:text-slate-200">
                                  {h.harmonia_score} pts ({h.classificacao})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {h.data}
                                {h.observacoes ? ` — ${h.observacoes}` : ""}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleExcluirAnaliseHarmonia(h.id)}
                              className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                              title="Remover do histórico"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          MODO 3: SHORTLIST FINAL (MAIORES PONTUADORES EM RANKING + HARMONIA E SELEÇÃO FINAL)
      ==================================================================== */}
      {activeMode === "shortlist_final" && (
        <div className="space-y-4">
          {/* Barra Superior: Contexto de Equipe/Departamento Associado e Destaques Inteligentes */}
          <Card className="p-4 sm:p-5 space-y-4 border-slate-200/90 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Shortlist Final
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {shortlistTalentos.length > 0
                      ? `${shortlistTalentos.length} candidato(s) selecionados`
                      : `Top ${shortlistFinalOrdenada.length} do Ranking Geral`}
                  </span>
                </div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                  Ranking Final de Decisão
                </h2>
                <p className="text-xs text-slate-500">
                  {temGrupoAssociado
                    ? `Consolidando Ranking da Vaga + Harmonia com ${
                        harmoniaTargetMode === "departamento"
                          ? `o Departamento "${alvoNomeExibicao}"`
                          : `a Equipe "${alvoNomeExibicao}"`
                      } (${alvoMembrosAtuais.length} integrante(s)).`
                    : "Exibindo os candidatos com maior pontuação no Ranking da Vaga."}
                </p>
              </div>

              {/* Seletor rápido de Equipe / Departamento para compor a Harmonia do Shortlist Final */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 p-0.5">
                  <button
                    type="button"
                    onClick={() => setHarmoniaTargetMode("equipe")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      harmoniaTargetMode === "equipe"
                        ? "bg-[#0B0F19] text-white dark:bg-white dark:text-slate-950"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <UsersRound className="h-3.5 w-3.5" />
                    Equipe
                  </button>
                  <button
                    type="button"
                    onClick={() => setHarmoniaTargetMode("departamento")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      harmoniaTargetMode === "departamento"
                        ? "bg-[#0B0F19] text-white dark:bg-white dark:text-slate-950"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Departamento
                  </button>
                </div>

                {harmoniaTargetMode === "equipe" ? (
                  <SearchableSelect
                    className="w-56"
                    ariaLabel="Selecionar equipe para o Shortlist Final"
                    placeholder="Buscar equipe..."
                    emptyMessage="Nenhuma equipe encontrada."
                    value={selectedEquipeNome}
                    options={equipes.map((eq) => ({
                      value: eq.nome,
                      label: eq.nome,
                      sublabel: `${eq.membros.length} membros`,
                      searchText: [eq.empresa, eq.departamento]
                        .filter(Boolean)
                        .join(" "),
                    }))}
                    onChange={(val) => setSelectedEquipeNome(val)}
                  />
                ) : (
                  <select
                    value={selectedDeptNome}
                    onChange={(e) => setSelectedDeptNome(e.target.value)}
                    className="h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {opcoesDepartamentos.map((dep) => (
                      <option key={dep} value={dep}>
                        {dep}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Cards de Resumo Inteligentes: se o mesmo candidato lidera os 3 critérios, exibe 1 único card executivo */}
            {shortlistFinalOrdenada.length > 0 && (() => {
              const lider = shortlistFinalOrdenada[0];
              const topRankItem = shortlistFinalOrdenada.find(
                (i) => i.talento.id === melhorRankingFinalId
              );
              const topHarmItem = shortlistFinalOrdenada.find(
                (i) => i.talento.id === melhorHarmoniaFinalId
              );
              const mesmoLiderNosTres =
                lider.talento.id === melhorRankingFinalId &&
                (!temGrupoAssociado || lider.talento.id === melhorHarmoniaFinalId);

              if (mesmoLiderNosTres) {
                return (
                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center rounded-full border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                            Líder Absoluto
                          </span>
                          <span className="text-[11px] text-slate-500">
                            1º Consolidado · Maior Ranking{temGrupoAssociado ? " · Maior Harmonia" : ""}
                          </span>
                        </div>
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                          {lider.talento.nome}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {lider.totalCombinadoPts.toLocaleString("pt-BR")} pts
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {lider.rankingPts} Ranking
                          {temGrupoAssociado ? ` + ${lider.harmoniaPts} Harmonia` : ""}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      1º Consolidado
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                      {lider.talento.nome}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-semibold mt-0.5 tabular-nums">
                      {lider.totalCombinadoPts.toLocaleString("pt-BR")} pts
                      {temGrupoAssociado
                        ? ` (${lider.rankingPts} Rank + ${lider.harmoniaPts} Harm.)`
                        : ""}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Maior Ranking
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                      {topRankItem?.talento.nome || "—"}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-semibold mt-0.5 tabular-nums">
                      {topRankItem
                        ? `${topRankItem.rankingPts} pts · ${topRankItem.tierLabel}`
                        : "—"}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Maior Harmonia ({alvoNomeExibicao})
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                      {temGrupoAssociado
                        ? topHarmItem?.talento.nome || "Calculando..."
                        : "Sem grupo associado"}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-semibold mt-0.5 tabular-nums">
                      {temGrupoAssociado && topHarmItem
                        ? `${topHarmItem.harmoniaPts} pts`
                        : "—"}
                    </div>
                  </div>
                </div>
              );
            })()}
          </Card>

          {/* Tabela do Shortlist Final com Seleção de Candidato e Botão Salvar */}
          <Card className="p-4 sm:p-5 space-y-4 border-slate-200/90 dark:border-slate-800">
            {(loadingMatch || (temGrupoAssociado && loadingHarmonia)) && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-600 dark:text-slate-300" />
                Atualizando pontuações de Ranking e Harmonia no motor mam-kantechrh...
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-2 w-10">Pos.</th>
                    <th className="py-2.5 px-2">Candidato</th>
                    <th className="py-2.5 px-2">KAN & Perfis</th>
                    <th className="py-2.5 px-2 text-right">Composição</th>
                    <th className="py-2.5 px-2 text-right">Total</th>
                    <th className="py-2.5 px-2 text-right">Decisão</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {shortlistFinalOrdenada.map((item, idx) => {
                    const isMarked = candidatoEmSelecao === item.talento.nome;
                    const isSavedOfficial =
                      vagaAtiva.candidato_selecionado === item.talento.nome;

                    return (
                      <tr
                        key={item.talento.id}
                        onClick={() => setCandidatoEmSelecao(item.talento.nome)}
                        className={`transition-colors cursor-pointer ${
                          isSavedOfficial
                            ? "bg-emerald-50/70 dark:bg-emerald-950/25"
                            : isMarked
                            ? "bg-slate-100/80 dark:bg-slate-800/50"
                            : "hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                        }`}
                      >
                        <td className="py-3 px-2 font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                          {idx + 1}º
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-2">
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                                <span>{item.talento.nome}</span>
                                {isSavedOfficial && (
                                  <span className="rounded-full border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                                    Selecionado
                                  </span>
                                )}
                                {temGrupoAssociado &&
                                  item.harmonia.temSobreposicaoTotal && (
                                    <span
                                      title={
                                        item.harmonia.alertas
                                          .map((a) => a.texto)
                                          .join(" | ") ||
                                        "Alerta de repulsão de vértices"
                                      }
                                      className="rounded-full border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 px-2 py-0.5 text-[10px] font-semibold"
                                    >
                                      ⚠ Repulsão
                                    </span>
                                  )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {item.talento.cargo || item.talento.profissao}
                                {item.talento.departamento
                                  ? ` · ${item.talento.departamento}`
                                  : ""}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onInspectTalento(item.talento);
                              }}
                              title="Abrir Diagnóstico Individual"
                              className="rounded-md p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                              {item.talento.kan_nome}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {item.talento.perfis_lista.slice(0, 2).join(", ")}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          <span>{item.rankingPts} Rank</span>
                          {temGrupoAssociado && (
                            <span> · +{item.harmoniaPts} Harm.</span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right whitespace-nowrap">
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                            {item.totalCombinadoPts.toLocaleString("pt-BR")} pts
                          </span>
                        </td>
                        <td
                          className="py-3 px-2 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setCandidatoEmSelecao(item.talento.nome)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                              isMarked
                                ? "bg-[#0B0F19] text-white border-[#0B0F19] dark:bg-white dark:text-slate-950 dark:border-white shadow-xs"
                                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500"
                            }`}
                          >
                            <input
                              type="radio"
                              name="shortlist-final-candidato"
                              checked={isMarked}
                              onChange={() =>
                                setCandidatoEmSelecao(item.talento.nome)
                              }
                              className="h-3.5 w-3.5 accent-[#0B0F19] dark:accent-white cursor-pointer"
                            />
                            {isMarked ? "Selecionado" : "Selecionar"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Barra de Decisão Final: Salvar Candidato Selecionado e Reabrir Processo */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4">
              <div className="text-xs">
                <span className="text-slate-500">
                  Candidato marcado para fechamento da vaga:
                </span>{" "}
                {candidatoEmSelecao ? (
                  <strong className="text-slate-900 dark:text-white text-sm ml-1">
                    {candidatoEmSelecao}
                  </strong>
                ) : (
                  <span className="italic text-slate-400 ml-1">
                    Clique em &ldquo;Selecionar&rdquo; em um candidato da lista acima
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {vagaAtiva.candidato_selecionado && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleReabrirProcesso(vagaAtiva)}
                    className="border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reabrir Processo
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={
                    !candidatoEmSelecao || isSavingCandidatoSelecionado
                  }
                  onClick={() => void handleSalvarCandidatoSelecionado()}
                  className={
                    candidatoEmSelecao
                      ? "bg-[#0B0F19] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-semibold cursor-pointer"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold"
                  }
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isSavingCandidatoSelecionado
                    ? "Salvando..."
                    : "Salvar Candidato Selecionado"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
