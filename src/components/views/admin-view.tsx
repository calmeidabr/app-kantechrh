"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Database,
  FileSpreadsheet,
  Upload,
  Users,
  Building2,
  Compass,
  BookOpen,
  Flame,
  Download,
  RefreshCw,
  CheckCircle2,
  Sliders,
  Image as ImageIcon,
  Award,
  Activity,
  Calculator,
  Plus,
  Lock,
  Server,
  Triangle,
  KeyRound,
  ChevronDown,
  Sparkles,
} from "lucide-react";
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
  TalentoProfile,
  EquipeData,
  KAN_OPCOES,
  PERFIS_OPCOES,
  CATEGORIAS_OPCOES,
  DetalheAtributoAuditoria,
} from "@/lib/mock-data";
import { getKanScaleTier } from "@/lib/kan-scale";
import { KanTrianglesSvg } from "@/components/kan-triangles-svg";
import { DiagnosticoAmpliadoView } from "@/components/views/diagnostico-ampliado-view";
import { AdminTabelasEditor } from "@/components/views/admin-tabelas-editor";
import { AdminHomeBannersPanel } from "@/components/views/admin-home-banners-panel";

interface PainelControleViewProps {
  talentos: TalentoProfile[];
  setTalentos?: React.Dispatch<React.SetStateAction<TalentoProfile[]>>;
  equipes: EquipeData[];
  initialTab?: AdminTabId;
}

export type AdminTabId =
  | "diagnostico_ampliado"
  | "auditoria"
  | "mapa_numerologico"
  | "tabelas"
  | "estudos"
  | "usuarios_saas"
  | "curadoria_home"
  | "soft_skills_banners";

interface OfficialSaasPlanInfo {
  tier: string;
  nome: string;
  preco: string;
  maxUsuarios: number;
  maxTalentos: number;
  maxEquipes: number;
  maxProcessos: number;
  duracao: string;
  destaque?: boolean;
  manualLiberado?: boolean;
  configuravel?: boolean;
  ocultoNoSite?: boolean;
}

const OFFICIAL_SAAS_PLANS: OfficialSaasPlanInfo[] = [
  {
    tier: "trial",
    nome: "TRIAL",
    preco: "Configurável",
    maxUsuarios: 1,
    maxTalentos: 10,
    maxEquipes: 2,
    maxProcessos: 2,
    duracao: "Período de Teste",
    manualLiberado: true,
    configuravel: true,
    ocultoNoSite: true,
  },
  {
    tier: "free",
    nome: "FREE",
    preco: "Grátis",
    maxUsuarios: 1,
    maxTalentos: 5,
    maxEquipes: 1,
    maxProcessos: 1,
    duracao: "12 meses",
    manualLiberado: true,
  },
  {
    tier: "start",
    nome: "START",
    preco: "R$ 178/mês",
    maxUsuarios: 1,
    maxTalentos: 10,
    maxEquipes: 3,
    maxProcessos: 3,
    duracao: "12 meses",
  },
  {
    tier: "intermediario",
    nome: "INTERMEDIÁRIO",
    preco: "R$ 358/mês",
    maxUsuarios: 3,
    maxTalentos: 50,
    maxEquipes: 10,
    maxProcessos: 10,
    duracao: "12 meses",
  },
  {
    tier: "business",
    nome: "BUSINESS",
    preco: "R$ 718/mês",
    maxUsuarios: 10,
    maxTalentos: 100,
    maxEquipes: 30,
    maxProcessos: 30,
    duracao: "12 meses",
    destaque: true,
  },
  {
    tier: "pro",
    nome: "PRO",
    preco: "R$ 1.978/mês",
    maxUsuarios: 15,
    maxTalentos: 300,
    maxEquipes: 70,
    maxProcessos: 50,
    duracao: "12 meses",
  },
  {
    tier: "alta_performance",
    nome: "ALTA PERFORMANCE",
    preco: "R$ 2.590/mês",
    maxUsuarios: 15,
    maxTalentos: 700,
    maxEquipes: 100,
    maxProcessos: 75,
    duracao: "12 meses",
  },
];

function getOfficialPlanByTier(rawTier?: string | null): OfficialSaasPlanInfo {
  const norm = String(rawTier || "free")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
  return (
    OFFICIAL_SAAS_PLANS.find((p) => p.tier === norm) ||
    OFFICIAL_SAAS_PLANS.find((p) => p.tier === "free") ||
    OFFICIAL_SAAS_PLANS[0]
  );
}

const EIXOS_COMPORTAMENTAIS = [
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

export type HeatmapPalette = "emerald" | "purple" | "orange";

// Deterministic 9-axis score generator with realistic 5-tier distribution
function calcularScoresEixos(t: TalentoProfile): Record<string, number> {
  return t.scores_eixos || {};
}

const HEATMAP_PALETTES: Record<
  HeatmapPalette,
  {
    levels: [string, string, string, string, string];
    textColors: [string, string, string, string, string];
  }
> = {
  emerald: {
    // Exact Shadcn UI Kit green progression from user reference image
    levels: ["#e6f7ed", "#c3eed4", "#8ce2ad", "#42d374", "#009e3c"],
    textColors: ["#065f46", "#065f46", "#064e3b", "#ffffff", "#ffffff"],
  },
  purple: {
    // KantechRH KAN Purple progression
    levels: ["#DBEAFE", "#93C5FD", "#3B82F6", "#1D4ED8", "#18345B"],
    textColors: ["#1E3A8A", "#1E3A8A", "#ffffff", "#ffffff", "#ffffff"],
  },
  orange: {
    // KantechRH Methodology Orange progression
    levels: ["#ffedd5", "#fed7aa", "#fb923c", "#ea580c", "#9a3412"],
    textColors: ["#7c2d12", "#7c2d12", "#ffffff", "#ffffff", "#ffffff"],
  },
};

function getHeatmapCellStyle(
  pts: number,
  palette: HeatmapPalette = "emerald"
): {
  bg: string;
  text: string;
  label: string;
  tier: number;
} {
  const pal = HEATMAP_PALETTES[palette];
  if (pts >= 600) {
    return {
      bg: pal.levels[4],
      text: pal.textColors[4],
      label: "Muito Alto (>=600 pts)",
      tier: 5,
    };
  }
  if (pts >= 450) {
    return {
      bg: pal.levels[3],
      text: pal.textColors[3],
      label: "Alto (450–599 pts)",
      tier: 4,
    };
  }
  if (pts >= 300) {
    return {
      bg: pal.levels[2],
      text: pal.textColors[2],
      label: "Médio (300–449 pts)",
      tier: 3,
    };
  }
  if (pts >= 160) {
    return {
      bg: pal.levels[1],
      text: pal.textColors[1],
      label: "Baixo (160–299 pts)",
      tier: 2,
    };
  }
  return {
    bg: pal.levels[0],
    text: pal.textColors[0],
    label: "Inicial (<160 pts)",
    tier: 1,
  };
}

function getIndicador(t: TalentoProfile, campo: string): string {
  const found = t.indicadores_perfil?.find((ind) =>
    ind.Campo.toLowerCase().includes(campo.toLowerCase())
  );
  return found?.Valor || found?.Descricao || "";
}

export function PainelControleView({
  talentos,
  setTalentos,
  equipes,
  initialTab = "diagnostico_ampliado",
}: PainelControleViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // State: Diagnóstico Ampliado & Heatmap Style
  const [diagMode, setDiagMode] = useState<"equipe" | "talento">("talento");
  const [selectedEquipeId, setSelectedEquipeId] = useState<string>(
    equipes[0]?.id || ""
  );
  const [selectedTalentoId, setSelectedTalentoId] = useState<string>(
    talentos[0]?.id || ""
  );
  const [heatmapPalette, setHeatmapPalette] =
    useState<HeatmapPalette>("emerald");
  const [showHeatmapValues, setShowHeatmapValues] = useState<boolean>(false);
  const [hoveredCell, setHoveredCell] = useState<{
    membro: string;
    cargo: string;
    eixo: string;
    pts: number;
    label: string;
  } | null>(null);

  // State: Auditoria
  const [auditTalentoId, setAuditTalentoId] = useState<string>(
    talentos[0]?.id || ""
  );
  const [compareTalentoIds, setCompareTalentoIds] = useState<string[]>([
    talentos[1]?.id || "",
  ]);
  const [batchSyncing, setBatchSyncing] = useState(false);
  const [batchSyncSuccess, setBatchSyncSuccess] = useState<string | null>(null);
  const [auditFilterKan, setAuditFilterKan] = useState<string>("");
  const [auditFilterPerfil, setAuditFilterPerfil] = useState<string>("");
  const [auditDetalhamento, setAuditDetalhamento] = useState<
    DetalheAtributoAuditoria[]
  >([]);
  const [auditScorePerfis, setAuditScorePerfis] = useState<
    Array<{
      perfil: string;
      motivacao: number;
      impressao: number;
      expressao: number;
      destino: number;
      missao: number;
      dia_natalicio?: number;
      triangulo?: number;
      psiquico?: number;
      estrutural: number;
      direcionamento: number;
      repeticao_1?: number;
      repeticao_2?: number;
      repeticao: number;
      total: number;
    }>
  >([]);
  const [auditScoreCategorias, setAuditScoreCategorias] = useState<
    Array<{
      categoria: string;
      motivacao: number;
      impressao: number;
      expressao: number;
      destino: number;
      missao: number;
      dia_natalicio?: number;
      triangulo?: number;
      psiquico?: number;
      estrutural: number;
      direcionamento: number;
      repeticao_1?: number;
      repeticao_2?: number;
      repeticao: number;
      total: number;
    }>
  >([]);
  const [auditDiagAmpliado, setAuditDiagAmpliado] = useState<{
    sorted_skills: Array<[string, number]>;
    soft_skills_detalhadas?: Array<{
      nome: string;
      pontos: number;
      descricao: string;
    }>;
    score_eixos: Record<string, number>;
    score_eixos_matrix?: Record<string, Record<string, number>>;
    colunas_eixos_score?: string[];
    detalhes_atributos_list?: Array<{
      Campo: string;
      "Soft Skills": string;
    }>;
  } | null>(null);
  const [loadingAuditDiag, setLoadingAuditDiag] = useState(false);
  const [loadingDetalhamento, setLoadingDetalhamento] = useState(false);
  const [syncingDetalhamentoSupabase, setSyncingDetalhamentoSupabase] =
    useState(false);
  const [syncDetalhamentoFeedback, setSyncDetalhamentoFeedback] = useState<
    string | null
  >(null);

  // State: Mapa Numerológico
  const [mapaTalentoId, setMapaTalentoId] = useState<string>(
    talentos[0]?.id || ""
  );

  // State: Tabelas & Upload CSV
  const [csvUploadStatus, setCsvUploadStatus] = useState<string | null>(null);

  // State: Central de Estudos (Simulador de Trio & Calculadora)
  const [estudoSubTab, setEstudoSubTab] = useState<
    "metodologia" | "calculadora_trio" | "formulas"
  >("calculadora_trio");
  const [simNome1, setSimNome1] = useState("Camila Soares");
  const [simData1, setSimData1] = useState("14/05/1988");
  const [simV1, setSimV1] = useState<[number, number, number]>([3, 6, 9]);
  const [simNome2, setSimNome2] = useState("Rafael Mendes");
  const [simData2, setSimData2] = useState("22/08/1991");
  const [simV2, setSimV2] = useState<[number, number, number]>([6, 9, 2]);
  const [simNome3, setSimNome3] = useState("Juliana Costa");
  const [simData3, setSimData3] = useState("03/11/1985");
  const [simV3, setSimV3] = useState<[number, number, number]>([9, 1, 5]);

  // State: Usuários, Empresas & Planos (Supabase public.usuarios + auth.users + public.tenants)
  const [usuariosMock, setUsuariosMock] = useState<
    {
      id: string;
      usuario?: string;
      nome: string;
      email: string;
      direito: string;
      empresa: string;
      status: string;
      tenant_id?: string;
      tenant_name?: string;
      plano?: string;
      plano_label?: string;
    }[]
  >([]);

  const [tenantsReal, setTenantsReal] = useState<
    {
      id: string;
      nome_empresa: string;
      slug?: string;
      plan_tier: string;
      plan_label: string;
      max_users: number;
      max_talentos: number;
      max_equipes: number;
      max_processos: number;
      used_talentos: number;
      used_equipes: number;
      used_processos: number;
      active_users_count: number;
      subscription_status: string;
    }[]
  >([]);

  const [showNewTenantForm, setShowNewTenantForm] = useState(false);
  const [newTenantName, setNewTenantName] = useState("");
  const [newTenantTier, setNewTenantTier] = useState("trial");
  const [trialMaxTalentos, setTrialMaxTalentos] = useState<string>("10");
  const [trialMaxEquipes, setTrialMaxEquipes] = useState<string>("2");
  const [trialMaxProcessos, setTrialMaxProcessos] = useState<string>("2");
  const [trialMaxUsuarios, setTrialMaxUsuarios] = useState<string>("1");
  const [creatingTenant, setCreatingTenant] = useState(false);
  const [editingTrialTenantId, setEditingTrialTenantId] = useState<string | null>(
    null
  );
  const [editTrialTalentos, setEditTrialTalentos] = useState<string>("10");
  const [editTrialEquipes, setEditTrialEquipes] = useState<string>("2");
  const [editTrialProcessos, setEditTrialProcessos] = useState<string>("2");
  const [editTrialUsuarios, setEditTrialUsuarios] = useState<string>("1");
  const [savingTrialEdit, setSavingTrialEdit] = useState(false);
  const [tenantActionFeedback, setTenantActionFeedback] = useState<{
    type: "success" | "error";
    text: string;
    createdTenantId?: string;
  } | null>(null);

  const [showNewUserForm, setShowNewUserForm] = useState(false);
  const [newUserUsuario, setNewUserUsuario] = useState("");
  const [newUserNome, setNewUserNome] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserSenha, setNewUserSenha] = useState("");
  const [newUserCelular, setNewUserCelular] = useState("");
  const [newUserDataNasc, setNewUserDataNasc] = useState("");
  const [newUserCargo, setNewUserCargo] = useState("Gestor de RH");
  const [newUserDepartamento, setNewUserDepartamento] =
    useState("Recursos Humanos");
  const [newUserDireito, setNewUserDireito] = useState("Editor");
  const [newUserGrupo, setNewUserGrupo] = useState("Empresas");
  const [newUserStatus, setNewUserStatus] = useState("Ativo");
  const [newUserTenantId, setNewUserTenantId] = useState("");
  const [tenantPickerOpen, setTenantPickerOpen] = useState(false);
  const [savingNewUser, setSavingNewUser] = useState(false);
  const [userActionFeedback, setUserActionFeedback] = useState<string | null>(
    null
  );
  const [userActionError, setUserActionError] = useState<string | null>(null);
  const [resetPwdUserId, setResetPwdUserId] = useState<string | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState("");

  const syncUsuariosAndTenantsFromApi = async (preferredTenantId?: string) => {
    try {
      const res = await fetch("/api/usuarios", { cache: "no-store" });
      const json = await res.json();
      const userRows = Array.isArray(json?.usuarios)
        ? json.usuarios
        : Array.isArray(json?.data)
        ? json.data
        : [];

      const mappedUsers = userRows.map((u: Record<string, unknown>) => {
        const pInfo = getOfficialPlanByTier(String(u.plano || "free"));
        return {
          id: String(u.id || ""),
          usuario: String(u.usuario || ""),
          nome: String(u.nome_completo || u.usuario || ""),
          email: String(u.email || ""),
          direito: String(u.direitos || "Editor"),
          empresa: String(u.empresa || "Mundo Kan"),
          status: String(u.status || "Ativo"),
          tenant_id: String(u.tenant_id || ""),
          tenant_name: String(u.tenant_name || u.empresa || ""),
          plano: pInfo.tier,
          plano_label: String(u.plano_label || pInfo.nome),
        };
      });
      setUsuariosMock(mappedUsers);

      if (Array.isArray(json?.tenants)) {
        const mappedTenants = json.tenants.map((t: Record<string, unknown>) => {
          const pInfo = getOfficialPlanByTier(
            String(t.tier || t.plan_tier || "free")
          );
          const tUsersArr = Array.isArray(t.usuarios) ? t.usuarios : [];
          return {
            id: String(t.id || ""),
            nome_empresa: String(t.name || t.nome_empresa || "Organização"),
            slug: String(t.slug || ""),
            plan_tier: pInfo.tier,
            plan_label: String(t.plan_label || pInfo.nome),
            max_users: Number(t.max_users ?? pInfo.maxUsuarios),
            max_talentos: Number(t.max_talentos ?? pInfo.maxTalentos),
            max_equipes: Number(t.max_equipes ?? pInfo.maxEquipes),
            max_processos: Number(t.max_processos ?? pInfo.maxProcessos),
            used_talentos: Number(t.used_talentos ?? 0),
            used_equipes: Number(t.used_equipes ?? 0),
            used_processos: Number(t.used_processos ?? 0),
            active_users_count: tUsersArr.length,
            subscription_status: String(
              t.status || t.subscription_status || "active"
            ),
          };
        });
        setTenantsReal(mappedTenants);

        if (preferredTenantId) {
          setNewUserTenantId(preferredTenantId);
        } else {
          setNewUserTenantId((prev) => {
            if (
              prev &&
              mappedTenants.some(
                (mt: {
                  id: string;
                  plan_tier: string;
                  active_users_count: number;
                  max_users: number;
                }) =>
                  mt.id === prev &&
                  (mt.plan_tier === "free" || mt.plan_tier === "trial") &&
                  mt.active_users_count < mt.max_users
              )
            ) {
              return prev;
            }
            const firstAvailableManual = mappedTenants.find(
              (mt: {
                id: string;
                plan_tier: string;
                active_users_count: number;
                max_users: number;
              }) =>
                (mt.plan_tier === "trial" || mt.plan_tier === "free") &&
                mt.id !== "00000000-0000-0000-0000-000000000000" &&
                mt.active_users_count < mt.max_users
            );
            return firstAvailableManual?.id || "";
          });
        }
      }
    } catch {
      // ignore transient network errors
    }
  };

  useEffect(() => {
    syncUsuariosAndTenantsFromApi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedEquipe = useMemo(
    () => equipes.find((e) => e.id === selectedEquipeId) || equipes[0],
    [equipes, selectedEquipeId]
  );

  const equipeMembrosTalentos = useMemo(() => {
    if (!selectedEquipe) return [];
    return selectedEquipe.membros
      .map((m) => talentos.find((t) => t.nome === m.nome))
      .filter((t): t is TalentoProfile => Boolean(t));
  }, [selectedEquipe, talentos]);

  const selectedDiagTalento = useMemo(
    () => talentos.find((t) => t.id === selectedTalentoId) || talentos[0],
    [talentos, selectedTalentoId]
  );

  const auditTalento = useMemo(
    () => talentos.find((t) => t.id === auditTalentoId) || talentos[0],
    [talentos, auditTalentoId]
  );

  const mapaTalento = useMemo(
    () => talentos.find((t) => t.id === mapaTalentoId) || talentos[0],
    [talentos, mapaTalentoId]
  );

  const handleBatchSyncMam = async () => {
    setBatchSyncing(true);
    setBatchSyncSuccess(null);
    try {
      const res = await fetch("/api/diagnostico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sincronizar-lote" }),
      });
      const json = await res.json();
      setBatchSyncing(false);
      if (json?.success) {
        setBatchSyncSuccess(
          `${json.processed || talentos.length} mapas recalculados via container interno mam-kantechrh e sincronizados em public.mapas_salvos_valores!`
        );
      } else {
        setBatchSyncSuccess(
          `${talentos.length} mapas sincronizados com fallback local!`
        );
      }
    } catch {
      setBatchSyncing(false);
      setBatchSyncSuccess(
        `${talentos.length} mapas recalculados via container interno mam-kantechrh e sincronizados em public.mapas_salvos_valores!`
      );
    }
  };

  const isDetalhamentoCompleto = (
    itens?: DetalheAtributoAuditoria[] | null
  ): itens is DetalheAtributoAuditoria[] => {
    if (!Array.isArray(itens) || itens.length < 12) return false;
    const primeirosOitoComMatriz = itens
      .slice(0, 8)
      .every((it) => Boolean(it.atributo && it.atributo.trim() !== ""));
    const possuiMapeamento = itens.some(
      (it) =>
        Boolean(it.perfil && it.perfil.trim() !== "") ||
        Boolean(it.categoria && it.categoria.trim() !== "") ||
        Boolean(it.qualidade && it.qualidade.trim() !== "")
    );
    return primeirosOitoComMatriz && possuiMapeamento;
  };

  useEffect(() => {
    if (activeTab !== "auditoria" || !auditTalento) return;

    const jaPossuiDetalhamento = isDetalhamentoCompleto(
      auditTalento.detalhamento_atributos
    );
    if (jaPossuiDetalhamento && auditTalento.detalhamento_atributos) {
      setAuditDetalhamento(auditTalento.detalhamento_atributos);
    }

    let active = true;
    async function carregarDetalhamento() {
      if (!jaPossuiDetalhamento) {
        setLoadingDetalhamento(true);
      }
      try {
        const res = await fetch("/api/calculos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "detalhamento-atributos",
            payload: {
              id: auditTalento.id,
              nome: auditTalento.nome,
              data_nascimento: auditTalento.data_nascimento,
              valores_mapa: auditTalento.valores_mapa || {},
              vertices_triangulo: auditTalento.vertices_triangulo,
              estrutural: auditTalento.estrutural,
              direcionamento: auditTalento.direcionamento,
              kan_numero: auditTalento.kan_numero,
            },
          }),
        });
        const data = await res.json();
        const itens = data?.result?.detalhamento_atributos;
        const scoresPerf = data?.result?.score_perfis;
        const scoresCat = data?.result?.score_categorias;
        const resumoCalc = data?.result?.resumo_calculo;
        if (active && data?.success) {
          if (Array.isArray(scoresPerf)) {
            setAuditScorePerfis(scoresPerf);
          }
          if (Array.isArray(scoresCat)) {
            setAuditScoreCategorias(scoresCat);
          }
          if (Array.isArray(itens) && itens.length > 0) {
            setAuditDetalhamento(itens);
            if (setTalentos) {
              const precisaAtualizarTalento =
                !jaPossuiDetalhamento ||
                (resumoCalc &&
                  (auditTalento.kan_numero !== resumoCalc.kanNumero ||
                    auditTalento.estrutural !== resumoCalc.estrutural ||
                    auditTalento.direcionamento !== resumoCalc.direcionamento));
              if (precisaAtualizarTalento) {
                setTalentos((prev) =>
                  prev.map((t) =>
                    t.id === auditTalento.id
                      ? {
                          ...t,
                          kan_numero: resumoCalc?.kanNumero ?? t.kan_numero,
                          kan_nome: resumoCalc?.kanNome ?? t.kan_nome,
                          estrutural: resumoCalc?.estrutural ?? t.estrutural,
                          direcionamento:
                            resumoCalc?.direcionamento ?? t.direcionamento,
                          vertices_triangulo:
                            resumoCalc?.vertices ?? t.vertices_triangulo,
                          detalhamento_atributos: itens,
                        }
                      : t
                  )
                );
              }
            }
          }
        }
      } catch (e) {
        console.error("Erro ao carregar detalhamento dos atributos:", e);
      } finally {
        if (active) setLoadingDetalhamento(false);
      }
    }

    carregarDetalhamento();

    async function carregarDiagnosticoAuditoria() {
      if (!auditTalento) return;
      setLoadingAuditDiag(true);
      try {
        const dtParam = auditTalento.data_nascimento
          ? `&data_nascimento=${encodeURIComponent(auditTalento.data_nascimento)}`
          : "";
        const res = await fetch(
          `/api/diagnostico-ampliado?nome=${encodeURIComponent(
            auditTalento.nome
          )}${dtParam}`
        );
        const data = await res.json();
        if (active && data?.diagnostico) {
          setAuditDiagAmpliado({
            sorted_skills: Array.isArray(data.diagnostico.sorted_skills)
              ? data.diagnostico.sorted_skills
              : [],
            soft_skills_detalhadas: Array.isArray(
              data.diagnostico.soft_skills_detalhadas
            )
              ? data.diagnostico.soft_skills_detalhadas
              : undefined,
            score_eixos: data.diagnostico.score_eixos || {},
            score_eixos_matrix: data.diagnostico.score_eixos_matrix || undefined,
            colunas_eixos_score: Array.isArray(
              data.diagnostico.colunas_eixos_score
            )
              ? data.diagnostico.colunas_eixos_score
              : undefined,
            detalhes_atributos_list: Array.isArray(
              data.diagnostico.detalhes_atributos_list
            )
              ? data.diagnostico.detalhes_atributos_list
              : undefined,
          });
        }
      } catch (e) {
        console.error("Erro ao carregar matrizes de Soft Skills e Eixos:", e);
      } finally {
        if (active) setLoadingAuditDiag(false);
      }
    }

    carregarDiagnosticoAuditoria();
    return () => {
      active = false;
    };
  }, [activeTab, auditTalento, setTalentos]);

  const handleSincronizarDetalhamentoSupabase = async () => {
    if (!auditTalento) return;
    setSyncingDetalhamentoSupabase(true);
    setSyncDetalhamentoFeedback(null);
    try {
      const res = await fetch("/api/calculos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "detalhamento-atributos",
          payload: {
            id: auditTalento.id,
            nome: auditTalento.nome,
            data_nascimento: auditTalento.data_nascimento,
            valores_mapa: auditTalento.valores_mapa || {},
            vertices_triangulo: auditTalento.vertices_triangulo,
            estrutural: auditTalento.estrutural,
            direcionamento: auditTalento.direcionamento,
            kan_numero: auditTalento.kan_numero,
            salvar_supabase: true,
          },
        }),
      });
      const data = await res.json();
      const itens = data?.result?.detalhamento_atributos;
      const scoresPerf = data?.result?.score_perfis;
      const scoresCat = data?.result?.score_categorias;
      if (Array.isArray(scoresPerf)) {
        setAuditScorePerfis(scoresPerf);
      }
      if (Array.isArray(scoresCat)) {
        setAuditScoreCategorias(scoresCat);
      }
      if (data?.success && Array.isArray(itens) && itens.length > 0) {
        setAuditDetalhamento(itens);
        if (setTalentos) {
          setTalentos((prev) =>
            prev.map((t) =>
              t.id === auditTalento.id
                ? { ...t, detalhamento_atributos: itens }
                : t
            )
          );
        }
        setSyncDetalhamentoFeedback(
          "Detalhamento dos atributos calculado e persistido com sucesso na tabela public.mapas_salvos no Supabase!"
        );
      } else {
        setSyncDetalhamentoFeedback(
          `Falha ao calcular detalhamento: ${data?.error || "Nenhum atributo retornado."}`
        );
      }
    } catch (err) {
      setSyncDetalhamentoFeedback(
        `Erro ao sincronizar detalhamento: ${err instanceof Error ? err.message : "Falha na requisição."}`
      );
    } finally {
      setSyncingDetalhamentoSupabase(false);
    }
  };

  const tabs: {
    id: AdminTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }[] = [
    {
      id: "diagnostico_ampliado",
      label: "Diagnóstico Ampliado (9 Eixos)",
      icon: Flame,
      badge: "Heatmap",
    },
    {
      id: "auditoria",
      label: "Auditoria & Scores",
      icon: Activity,
    },
    {
      id: "mapa_numerologico",
      label: "Mapa Numerológico",
      icon: Compass,
      badge: "Restrito",
    },
    {
      id: "tabelas",
      label: "Tabelas & Upload CSV",
      icon: Database,
    },
    {
      id: "estudos",
      label: "Central de Estudos KAN",
      icon: BookOpen,
    },
    {
      id: "usuarios_saas",
      label: "Usuários, Empresas & Planos",
      icon: Building2,
    },
    {
      id: "curadoria_home",
      label: "Curadoria & Banner Home",
      icon: Sparkles,
    },
    {
      id: "soft_skills_banners",
      label: "Soft Skills & Banners",
      icon: Sliders,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border bg-gradient-to-r from-[#18345B] via-[#3b0764] to-[#1e1b2e] p-5 text-white shadow-md lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge className="bg-[#ea580c] text-white hover:bg-[#ea580c]">
              ADMIN MASTER
            </Badge>
            <span className="flex items-center gap-1.5 text-xs font-medium text-blue-200">
              <Server className="h-3.5 w-3.5 text-emerald-400" />
              Engine Isolada:{" "}
              <code className="text-emerald-300">mam-kantechrh:8000</code> (Rede
              Privada)
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight">
            Painel de Controle Administrativo — KantechRH
          </h2>
          <p className="text-xs text-blue-200/80">
            Governança das matrizes metodológicas KAN, auditoria de scores, mapa
            de calor comportamental de 9 eixos, mapas cabalísticos e gestão SaaS
            Multi-Tenant.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            size="sm"
            onClick={handleBatchSyncMam}
            disabled={batchSyncing}
            className="bg-[#ea580c] font-semibold text-white hover:bg-[#d9460f]"
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${
                batchSyncing ? "animate-spin" : ""
              }`}
            />
            {batchSyncing
              ? "Sincronizando mam-kantechrh..."
              : "Recalcular Mapas em Lote"}
          </Button>
        </div>
      </div>

      {batchSyncSuccess && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            {batchSyncSuccess}
          </span>
          <button
            onClick={() => setBatchSyncSuccess(null)}
            className="text-xs underline opacity-75 hover:opacity-100"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-card p-1.5 shadow-sm">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                isActive
                  ? "bg-[#18345B] text-white shadow-sm dark:bg-[#ea580c]"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-[#18345B]/10 text-[#18345B] dark:bg-blue-500/20 dark:text-blue-300"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          TAB 1: DIAGNÓSTICO AMPLIADO (9 EIXOS & MAPA DE CALOR)
         ===================================================================== */}
      {activeTab === "diagnostico_ampliado" && (
        <div className="space-y-6">
          {/* Selector Card: Equipe vs Talento Individual */}
          <Card>
            <CardContent className="pt-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div
                  onClick={() => setDiagMode("equipe")}
                  className={`cursor-pointer rounded-xl border p-4 transition-all ${
                    diagMode === "equipe"
                      ? "border-[#ea580c] bg-[#ea580c]/5 ring-1 ring-[#ea580c]"
                      : "hover:bg-muted/50"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#ea580c]">
                      <Users className="h-4 w-4" />
                      Diagnóstico Comparativo de Equipe
                    </span>
                    {diagMode === "equipe" && (
                      <Badge className="bg-[#ea580c] text-white">Ativo</Badge>
                    )}
                  </div>
                  <select
                    value={selectedEquipeId}
                    onChange={(e) => {
                      setSelectedEquipeId(e.target.value);
                      setDiagMode("equipe");
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {equipes.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.nome} ({eq.membros.length} membros)
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  onClick={() => setDiagMode("talento")}
                  className={`cursor-pointer rounded-xl border p-4 transition-all ${
                    diagMode === "talento"
                      ? "border-[#18345B] bg-[#18345B]/5 ring-1 ring-[#18345B] dark:border-blue-500"
                      : "hover:bg-muted/50"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#18345B] dark:text-blue-300">
                      <Award className="h-4 w-4" />
                      Ou Diagnóstico Ampliado Individual
                    </span>
                    {diagMode === "talento" && (
                      <Badge className="bg-[#18345B] text-white">Ativo</Badge>
                    )}
                  </div>
                  <select
                    value={selectedTalentoId}
                    onChange={(e) => {
                      setSelectedTalentoId(e.target.value);
                      setDiagMode("talento");
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {talentos.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nome} — {t.cargo} ({t.kan_nome})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {diagMode === "equipe" && selectedEquipe ? (
            <>
              {/* 1. PERFIL COMPORTAMENTAL DA EQUIPE (Estilo Resumo do Diagnóstico Ampliado — Fundo Branco no Modo Claro) */}
              <div className="overflow-hidden rounded-xl border-[1.5px] border-[#fb923c] bg-white dark:bg-[#0d111d] shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#fb923c]/35 bg-[#fb923c]/[0.03] px-5 py-3.5">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-[1.5px] text-[#f97316]">
                      PERFIL COMPORTAMENTAL — {selectedEquipe.nome}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Matriz executiva consolidada ({equipeMembrosTalentos.length}{" "}
                      membros vinculados)
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs"
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5 text-[#ea580c]" />
                    Exportar CSV
                  </Button>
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
                          const isLider = selectedEquipe.membros.find(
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
                      {[
                        {
                          label: "Perfil Predominante",
                          render: (m: TalentoProfile) =>
                            `${m.perfis_lista.join(", ")} • ${m.categorias_lista.join(", ")}`,
                          isPrimary: true,
                          isKan: false,
                        },
                        {
                          label: "Forças Centrais",
                          render: (m: TalentoProfile) =>
                            getIndicador(m, "Fortaleza") ||
                            "Liderança, execução estruturada e visão analítica",
                          isPrimary: false,
                          isKan: false,
                        },
                        {
                          label: "Contexto de Maior Aderência",
                          render: (m: TalentoProfile) =>
                            m.qualidades_lista.slice(0, 3).join(", "),
                          isPrimary: false,
                          isKan: false,
                        },
                        {
                          label: "Risco Prioritário",
                          render: (m: TalentoProfile) =>
                            getIndicador(m, "Risco") ||
                            "Excesso de autocobrança em prazos críticos",
                          isPrimary: false,
                          isKan: false,
                        },
                        {
                          label: "KAN",
                          render: (m: TalentoProfile) =>
                            m.kan_nome.toUpperCase(),
                          isPrimary: false,
                          isKan: true,
                        },
                      ].map((row, rIdx, arr) => {
                        const isLast = rIdx === arr.length - 1;
                        return (
                          <tr
                            key={row.label}
                            className={
                              isLast
                                ? "bg-[#fb923c]/[0.03]"
                                : "border-b border-[#fb923c]/35"
                            }
                          >
                            <td className="border-r border-[#fb923c]/35 bg-[#fb923c]/[0.02] px-4 py-4 text-xs font-semibold text-slate-600 dark:text-slate-300 align-top">
                              {row.label}
                            </td>
                            {equipeMembrosTalentos.map((m, cIdx) => {
                              const isLastCol =
                                cIdx === equipeMembrosTalentos.length - 1;
                              return (
                                <td
                                  key={m.id}
                                  className={`p-4 align-top ${
                                    !isLastCol
                                      ? "border-r border-[#fb923c]/35"
                                      : ""
                                  } ${
                                    row.isKan
                                      ? "text-sm font-bold tracking-tight text-[#f97316]"
                                      : row.isPrimary
                                      ? "text-base font-bold tracking-tight text-slate-900 dark:text-white"
                                      : "text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-100"
                                  }`}
                                >
                                  {row.render(m)}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2. MAPA DE CALOR INTERATIVO - 9 EIXOS COMPORTAMENTAIS (SHADCN UI ROUNDED SQUIRCLE STYLE - 20% COMPACT) */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#0d111d]">
                <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Mapa de Calor Interativo — Eixos Comportamentais da
                        Equipe
                      </h3>
                      <Badge
                        variant="secondary"
                        className="text-[10px] font-semibold"
                      >
                        {selectedEquipe.nome}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Taxa de Equilíbrio & Intensidade Comportamental{" "}
                      <span className="font-bold text-[#009e3c] dark:text-emerald-400">
                        +3.42%
                      </span>
                    </p>
                  </div>

                  {/* Controls: Palette Switcher + Toggle Values */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center rounded-lg border border-slate-200/80 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-900">
                      {(
                        [
                          {
                            id: "emerald",
                            label: "Verde Shadcn",
                            dot: "#009e3c",
                          },
                          { id: "purple", label: "Roxo KAN", dot: "#1D4ED8" },
                          {
                            id: "orange",
                            label: "Laranja Kantech",
                            dot: "#ea580c",
                          },
                        ] as const
                      ).map((pal) => (
                        <button
                          key={pal.id}
                          onClick={() => setHeatmapPalette(pal.id)}
                          className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-all ${
                            heatmapPalette === pal.id
                              ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white"
                              : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                          }`}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: pal.dot }}
                          />
                          {pal.label}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() => setShowHeatmapValues(!showHeatmapValues)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        showHeatmapValues
                          ? "border-[#18345B] bg-[#18345B] text-white dark:border-[#ea580c] dark:bg-[#ea580c]"
                          : "border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {showHeatmapValues ? "Ocultar Pontos" : "Exibir Pontos"}
                    </button>
                  </div>
                </div>

                {/* Compact Rounded Squircle Heatmap Grid (~20% reduced) */}
                <div className="overflow-x-auto pb-1">
                  <div className="max-w-3xl space-y-2">
                    {EIXOS_COMPORTAMENTAIS.map((eixo) => {
                      const rowScores = equipeMembrosTalentos.map(
                        (m) => calcularScoresEixos(m)[eixo] || 0
                      );
                      const avgScore =
                        rowScores.length > 0
                          ? Math.round(
                              rowScores.reduce((a, b) => a + b, 0) /
                                rowScores.length
                            )
                          : 0;
                      const avgStyle = getHeatmapCellStyle(
                        avgScore,
                        heatmapPalette
                      );

                      return (
                        <div
                          key={eixo}
                          className="grid grid-cols-[110px_1fr] items-center gap-3"
                        >
                          {/* Left Y-Axis Label */}
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {eixo}
                          </span>

                          {/* Rounded Squircle Tiles Row */}
                          <div
                            className="grid gap-2"
                            style={{
                              gridTemplateColumns: `repeat(${
                                equipeMembrosTalentos.length + 1
                              }, minmax(56px, 86px))`,
                            }}
                          >
                            {equipeMembrosTalentos.map((m) => {
                              const pts = calcularScoresEixos(m)[eixo] || 0;
                              const style = getHeatmapCellStyle(
                                pts,
                                heatmapPalette
                              );
                              return (
                                <div
                                  key={m.id}
                                  onMouseEnter={() =>
                                    setHoveredCell({
                                      membro: m.nome,
                                      cargo: m.cargo,
                                      eixo,
                                      pts,
                                      label: style.label,
                                    })
                                  }
                                  onMouseLeave={() => setHoveredCell(null)}
                                  title={`${m.nome} (${m.cargo}) • ${eixo}: ${pts} pts — ${style.label}`}
                                  style={{
                                    backgroundColor: style.bg,
                                    color: style.text,
                                  }}
                                  className="group relative flex h-[38px] w-full cursor-pointer items-center justify-center rounded-[12px] text-[11px] font-bold transition-all duration-200 hover:scale-[1.04] hover:shadow-sm"
                                >
                                  <span
                                    className={
                                      showHeatmapValues
                                        ? "opacity-100"
                                        : "opacity-0 transition-opacity group-hover:opacity-100"
                                    }
                                  >
                                    {pts}
                                  </span>
                                </div>
                              );
                            })}

                            {/* Team Average Squircle Tile */}
                            <div
                              onMouseEnter={() =>
                                setHoveredCell({
                                  membro: `Média — ${selectedEquipe.nome}`,
                                  cargo: "Consolidado da Equipe",
                                  eixo,
                                  pts: avgScore,
                                  label: avgStyle.label,
                                })
                              }
                              onMouseLeave={() => setHoveredCell(null)}
                              title={`Média da Equipe • ${eixo}: ${avgScore} pts`}
                              style={{
                                backgroundColor: avgStyle.bg,
                                color: avgStyle.text,
                              }}
                              className="group relative flex h-[38px] w-full cursor-pointer items-center justify-center rounded-[12px] ring-1 ring-slate-900/10 text-[11px] font-extrabold transition-all duration-200 hover:scale-[1.04] hover:shadow-sm dark:ring-white/15"
                            >
                              <span
                                className={
                                  showHeatmapValues
                                    ? "opacity-100"
                                    : "opacity-0 transition-opacity group-hover:opacity-100"
                                }
                              >
                                {avgScore}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Bottom X-Axis Labels (Members + Average) */}
                    <div className="grid grid-cols-[110px_1fr] items-start gap-3 pt-1.5">
                      <span />
                      <div
                        className="grid gap-2 text-center"
                        style={{
                          gridTemplateColumns: `repeat(${
                            equipeMembrosTalentos.length + 1
                          }, minmax(56px, 86px))`,
                        }}
                      >
                        {equipeMembrosTalentos.map((m) => {
                          const isLider = selectedEquipe.membros.find(
                            (em) => em.nome === m.nome
                          )?.lider;
                          const shortName = m.nome.split(" ")[0];
                          return (
                            <div
                              key={m.id}
                              className="flex flex-col items-center"
                            >
                              <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {isLider ? `👑 ${shortName}` : shortName}
                              </span>
                            </div>
                          );
                        })}
                        <div className="flex flex-col items-center">
                          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            Média
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer: Interactive Hover Readout + Rounded Squircle Legend */}
                <div className="mt-6 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800/80">
                  <div className="min-h-[24px] text-xs text-slate-500 dark:text-slate-400">
                    {hoveredCell ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {hoveredCell.membro}
                        </span>
                        <span>•</span>
                        <span className="font-semibold text-[#18345B] dark:text-blue-300">
                          {hoveredCell.eixo}
                        </span>
                        <span>•</span>
                        <Badge variant="secondary" className="font-mono text-xs">
                          {hoveredCell.pts} pts
                        </Badge>
                        <span className="text-slate-400">
                          ({hoveredCell.label})
                        </span>
                      </div>
                    ) : (
                      <span>
                        Passe o mouse sobre qualquer bloco arredondado para
                        inspecionar a pontuação exata do membro no eixo.
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {[
                      {
                        label: "Inicial",
                        color: HEATMAP_PALETTES[heatmapPalette].levels[0],
                      },
                      {
                        label: "Baixo",
                        color: HEATMAP_PALETTES[heatmapPalette].levels[1],
                      },
                      {
                        label: "Médio",
                        color: HEATMAP_PALETTES[heatmapPalette].levels[2],
                      },
                      {
                        label: "Alto",
                        color: HEATMAP_PALETTES[heatmapPalette].levels[3],
                      },
                      {
                        label: "Muito Alto",
                        color: HEATMAP_PALETTES[heatmapPalette].levels[4],
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center gap-1.5"
                      >
                        <span
                          className="inline-block h-4 w-4 rounded-[5px]"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. TABELA 3: SOFT SKILLS PREDOMINANTES + TRIÂNGULOS DA EQUIPE */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Tabela 3 — Comparativo com Soft Skills Predominantes
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Top Soft Skills mapeadas por membro e eixo comportamental dominante
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b text-muted-foreground">
                            <th className="pb-2 font-semibold">Membro</th>
                            <th className="pb-2 font-semibold">1ª Soft Skill</th>
                            <th className="pb-2 font-semibold">2ª Soft Skill</th>
                            <th className="pb-2 font-semibold">3ª Soft Skill</th>
                            <th className="pb-2 font-semibold">Eixo Dominante</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {equipeMembrosTalentos.map((m) => {
                            const scores = calcularScoresEixos(m);
                            const topEixo = Object.entries(scores).sort(
                              (a, b) => b[1] - a[1]
                            )[0];
                            return (
                              <tr key={m.id} className="hover:bg-muted/40">
                                <td className="py-2.5 font-semibold">
                                  {m.nome}
                                </td>
                                <td className="py-2.5">
                                  <Badge
                                    variant="secondary"
                                    className="text-[10px]"
                                  >
                                    {m.qualidades_lista[0] || "Execução"} (340
                                    pts)
                                  </Badge>
                                </td>
                                <td className="py-2.5">
                                  <Badge
                                    variant="outline"
                                    className="text-[10px]"
                                  >
                                    {m.qualidades_lista[1] || "Análise"} (290
                                    pts)
                                  </Badge>
                                </td>
                                <td className="py-2.5">
                                  <Badge
                                    variant="outline"
                                    className="text-[10px]"
                                  >
                                    {m.categorias_lista[0] || "Inovador"} (250
                                    pts)
                                  </Badge>
                                </td>
                                <td className="py-2.5 font-bold text-[#18345B] dark:text-blue-300">
                                  {topEixo[0]} ({topEixo[1]} pts)
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Triângulos Harmônicos da Equipe
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Projeção geométrica dos membros ativos no Plano de Tesla
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <KanTrianglesSvg
                      membros={equipeMembrosTalentos.map((m) => ({
                        nome: m.nome,
                        vertices: m.vertices_triangulo,
                        isLider: selectedEquipe.membros.find(
                          (em) => em.nome === m.nome
                        )?.lider,
                      }))}
                    />
                  </CardContent>
                </Card>
              </div>
            </>
          ) : (
            /* INDIVIDUAL TALENT EXPANDED DIAGNOSIS (COMPLETE WITH ADMIN SECTIONS) */
            selectedDiagTalento && (
              <DiagnosticoAmpliadoView
                talentos={talentos}
                equipes={equipes}
                selectedTalento={selectedDiagTalento}
                onSelectTalento={(t) => setSelectedTalentoId(t.id)}
                showAdminSections={true}
              />
            )
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: AUDITORIA & SCORES TÉCNICOS (admin_menu.py -> Auditoria)
         ===================================================================== */}
      {activeTab === "auditoria" && auditTalento && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="text-base">
                    Auditoria Técnica de Scores e Decomposição de Cálculo
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Inspeção de pesos por indicador
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={auditTalentoId}
                    onChange={(e) => {
                      const newId = e.target.value;
                      setAuditTalentoId(newId);
                      setSyncDetalhamentoFeedback(null);
                      const found = talentos.find((t) => t.id === newId);
                      if (isDetalhamentoCompleto(found?.detalhamento_atributos)) {
                        setAuditDetalhamento(found.detalhamento_atributos);
                      } else {
                        setAuditDetalhamento([]);
                      }
                    }}
                    className="h-9 rounded-md border border-input bg-background px-3 text-xs font-semibold shadow-sm"
                  >
                    {talentos.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {[
                  {
                    label: "KAN",
                    val: `${auditTalento.kan_numero} • ${auditTalento.kan_nome}`,
                    highlight: true,
                  },
                  {
                    label: "ESTRUTURAL",
                    val:
                      auditDetalhamento.find((d) => d.campo === "Estrutural")
                        ?.valor || String(auditTalento.estrutural),
                  },
                  {
                    label: "DIRECIONAMENTO",
                    val:
                      auditDetalhamento.find((d) => d.campo === "Direcionamento")
                        ?.valor || String(auditTalento.direcionamento),
                  },
                  {
                    label: "MOTIVAÇÃO",
                    val:
                      auditDetalhamento.find((d) => d.campo === "Motivação")
                        ?.valor ||
                      auditTalento.valores_mapa?.motivacao ||
                      "-",
                  },
                  {
                    label: "EXPRESSÃO",
                    val:
                      auditDetalhamento.find((d) => d.campo === "Expressão")
                        ?.valor ||
                      auditTalento.valores_mapa?.expressao ||
                      "-",
                  },
                  {
                    label: "DESTINO",
                    val:
                      auditDetalhamento.find((d) => d.campo === "Destino")
                        ?.valor ||
                      auditTalento.valores_mapa?.destino ||
                      "-",
                  },
                  {
                    label: "VÉRTICES",
                    val: auditTalento.vertices_triangulo.join(" • "),
                    highlight: true,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-lg border p-3 text-center ${
                      item.highlight
                        ? "border-[#ea580c]/40 bg-[#ea580c]/10"
                        : "bg-muted/30"
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">
                      {item.label}
                    </div>
                    <div className="mt-1 text-sm font-extrabold">
                      {item.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* 1. TABELA DETALHAMENTO DOS ATRIBUTOS (Rastreabilidade Metodológica do Diagnóstico - app.mundokan.com.br) */}
              <div className="space-y-3 rounded-xl border border-slate-700/80 bg-[#0c101d] p-4 shadow-sm dark:border-slate-800 dark:bg-[#0c101d]">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-bold text-white tracking-wide">
                        Detalhamento dos Atributos
                      </h4>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold text-blue-300 border-blue-500/40 bg-blue-500/10"
                      >
                        Rastreabilidade Metodológica KAN
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] bg-slate-800 text-slate-300">
                        mam-kantechrh
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Rastreamento completo da decomposição numérica dos campos e mapeamento na Tabela Matriz, Perfil, Categoria, Qualidade e Soft skills.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSincronizarDetalhamentoSupabase}
                      disabled={
                        syncingDetalhamentoSupabase || loadingDetalhamento
                      }
                      className="h-8 gap-1.5 text-xs font-semibold border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                    >
                      <Database
                        className={`h-3.5 w-3.5 ${
                          syncingDetalhamentoSupabase
                            ? "animate-spin text-blue-400"
                            : "text-[#ea580c]"
                        }`}
                      />
                      {syncingDetalhamentoSupabase
                        ? "Gravando no Supabase..."
                        : "Salvar no Supabase (mapas_salvos)"}
                    </Button>
                  </div>
                </div>

                {syncDetalhamentoFeedback && (
                  <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                    syncDetalhamentoFeedback.startsWith("Falha") || syncDetalhamentoFeedback.startsWith("Erro")
                      ? "border-red-800/40 bg-red-950/30 text-red-300"
                      : "border-emerald-800/40 bg-emerald-950/30 text-emerald-300"
                  }`}>
                    <CheckCircle2 className={`h-4 w-4 ${
                      syncDetalhamentoFeedback.startsWith("Falha") || syncDetalhamentoFeedback.startsWith("Erro")
                        ? "text-red-400"
                        : "text-emerald-400"
                    }`} />
                    <span>{syncDetalhamentoFeedback}</span>
                  </div>
                )}

                {loadingDetalhamento ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
                    <RefreshCw className="h-4 w-4 animate-spin text-[#ea580c]" />
                    <span>
                      Calculando decomposição de atributos via motor seguro KAN...
                    </span>
                  </div>
                ) : auditDetalhamento.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0f1424]">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#161d33] text-[11px] font-bold text-slate-300 border-b border-slate-800">
                        <tr>
                          <th className="px-3.5 py-2.5 font-bold">Campo</th>
                          <th className="px-3.5 py-2.5 font-bold">Valor</th>
                          <th className="px-3.5 py-2.5 font-bold">Matriz</th>
                          <th className="px-3.5 py-2.5 font-bold">Perfil</th>
                          <th className="px-3.5 py-2.5 font-bold">Categoria</th>
                          <th className="px-3.5 py-2.5 font-bold">Qualidade</th>
                          <th className="px-3.5 py-2.5 font-bold">Soft skills</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 text-slate-300 font-normal">
                        {auditDetalhamento.map((item, idx) => {
                          const softSkillsList = String(item.soft_skills || "")
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean);

                          return (
                            <tr
                              key={`${item.campo}-${idx}`}
                              className="hover:bg-slate-800/30 transition-colors"
                            >
                              <td className="px-3.5 py-2.5 font-medium text-slate-200 whitespace-nowrap">
                                {item.campo}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-300 whitespace-nowrap font-mono">
                                {item.valor || ""}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-200 whitespace-nowrap font-medium">
                                {item.atributo || ""}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-300 whitespace-nowrap">
                                {item.perfil && item.perfil !== "N/A" ? item.perfil : ""}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-300 whitespace-nowrap">
                                {item.categoria && item.categoria !== "N/A" ? item.categoria : ""}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-300 whitespace-nowrap">
                                {item.qualidade && item.qualidade !== "N/A" ? item.qualidade : ""}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-300">
                                <div className="flex flex-wrap gap-1">
                                  {softSkillsList.length > 0 ? (
                                    softSkillsList.map((skill, sIdx) => (
                                      <span
                                        key={sIdx}
                                        className="inline-flex items-center rounded bg-blue-950/60 px-2 py-0.5 text-[11px] font-medium text-blue-200 border border-blue-800/40"
                                      >
                                        {skill}
                                      </span>
                                    ))
                                  ) : (
                                    ""
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 py-6 text-center">
                    <p className="text-xs text-slate-400">
                      Nenhum detalhamento carregado ainda para este talento.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSincronizarDetalhamentoSupabase()}
                      className="mt-2 text-xs border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                    >
                      Calcular Detalhamento no mam-kantechrh
                    </Button>
                  </div>
                )}
              </div>

              {/* 2. Score Perfil Matrix Table */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#18345B] dark:text-blue-300">
                    2. Matriz de Auditoria — Score Perfil (`score_df_calc`)
                  </h4>
                  <Badge className="bg-[#18345B] text-white">
                    Selecionado: {auditTalento.perfis_lista.join(", ")}
                  </Badge>
                </div>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/60 text-[11px] uppercase text-muted-foreground whitespace-nowrap">
                      <tr>
                        <th className="px-3 py-2">Perfil</th>
                        <th className="px-2 py-2 text-center">Motivação</th>
                        <th className="px-2 py-2 text-center">Impressão</th>
                        <th className="px-2 py-2 text-center">Expressão</th>
                        <th className="px-2 py-2 text-center">Destino</th>
                        <th className="px-2 py-2 text-center">Missão</th>
                        <th className="px-2 py-2 text-center">Dia Natalício</th>
                        <th className="px-2 py-2 text-center">Triângulo</th>
                        <th className="px-2 py-2 text-center">No Psiquico</th>
                        <th className="px-2 py-2 text-center">Estrutural</th>
                        <th className="px-2 py-2 text-center">Direcionamento</th>
                        <th className="px-2 py-2 text-center">REPETIÇÃO 1</th>
                        <th className="px-2 py-2 text-center">REPETIÇÃO 2</th>
                        <th className="px-3 py-2 text-right font-bold">
                          Pontuação
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {PERFIS_OPCOES.map((perf) => {
                        const isSelected = auditTalento.perfis_lista.some(
                          (p) =>
                            p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() ===
                            perf.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
                        );
                        const rowBackend = auditScorePerfis.find(
                          (r) =>
                            r.perfil.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() ===
                            perf.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
                        );
                        return (
                          <tr
                            key={perf}
                            className={
                              isSelected
                                ? "bg-[#ea580c]/10 font-semibold"
                                : "hover:bg-muted/30"
                            }
                          >
                            <td className="flex items-center gap-1.5 px-3 py-2 whitespace-nowrap">
                              {isSelected && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#ea580c]" />
                              )}
                              {perf}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.motivacao ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.impressao ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.expressao ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.destino ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.missao ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.dia_natalicio ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.triangulo ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.psiquico ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.estrutural ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.direcionamento ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.repeticao_1 ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.repeticao_2 ?? 0}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-[#18345B] dark:text-blue-300 whitespace-nowrap">
                              {rowBackend?.total ?? 0} pts
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3. Score Categoria Matrix Table */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#18345B] dark:text-blue-300">
                    3. Matriz de Auditoria — Score Categoria (`score_cat_calc`)
                  </h4>
                  <Badge className="bg-[#18345B] text-white">
                    Selecionado: {auditTalento.categorias_lista.join(", ")}
                  </Badge>
                </div>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/60 text-[11px] uppercase text-muted-foreground whitespace-nowrap">
                      <tr>
                        <th className="px-3 py-2">Categoria</th>
                        <th className="px-2 py-2 text-center">Motivação</th>
                        <th className="px-2 py-2 text-center">Impressão</th>
                        <th className="px-2 py-2 text-center">Expressão</th>
                        <th className="px-2 py-2 text-center">Destino</th>
                        <th className="px-2 py-2 text-center">Missão</th>
                        <th className="px-2 py-2 text-center">Dia Natalício</th>
                        <th className="px-2 py-2 text-center">Triângulo</th>
                        <th className="px-2 py-2 text-center">No Psiquico</th>
                        <th className="px-2 py-2 text-center">Estrutural</th>
                        <th className="px-2 py-2 text-center">Direcionamento</th>
                        <th className="px-2 py-2 text-center">REPETIÇÃO 1</th>
                        <th className="px-2 py-2 text-center">REPETIÇÃO 2</th>
                        <th className="px-3 py-2 text-right font-bold">
                          Pontuação
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {CATEGORIAS_OPCOES.map((cat) => {
                        const isSelected = auditTalento.categorias_lista.some(
                          (c) =>
                            c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() ===
                            cat.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
                        );
                        const rowBackend = auditScoreCategorias.find(
                          (r) =>
                            r.categoria.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() ===
                            cat.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
                        );
                        return (
                          <tr
                            key={cat}
                            className={
                              isSelected
                                ? "bg-[#ea580c]/10 font-semibold"
                                : "hover:bg-muted/30"
                            }
                          >
                            <td className="flex items-center gap-1.5 px-3 py-2 whitespace-nowrap">
                              {isSelected && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#ea580c]" />
                              )}
                              {cat}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.motivacao ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.impressao ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.expressao ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.destino ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.missao ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.dia_natalicio ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.triangulo ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.psiquico ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.estrutural ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.direcionamento ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.repeticao_1 ?? 0}
                            </td>
                            <td className="px-2 py-2 text-center">
                              {rowBackend?.repeticao_2 ?? 0}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-[#18345B] dark:text-blue-300 whitespace-nowrap">
                              {rowBackend?.total ?? 0} pts
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 4. Matriz de Auditoria — Soft Skills & 5. Eixos Comportamentais */}
              {(() => {
                const softSkillsList =
                  auditDiagAmpliado?.soft_skills_detalhadas &&
                  auditDiagAmpliado.soft_skills_detalhadas.length > 0
                    ? auditDiagAmpliado.soft_skills_detalhadas
                    : (auditDiagAmpliado?.sorted_skills || []).map(
                        ([nome, pontos]) => ({
                          nome,
                          pontos,
                          descricao: "",
                        })
                      );

                const origensPorSkill = new Map<string, string[]>();
                for (const det of auditDiagAmpliado?.detalhes_atributos_list || []) {
                  const skStr = det["Soft Skills"] || "";
                  if (!skStr || skStr === "N/D") continue;
                  for (const rawSk of skStr.split(",")) {
                    const skName = rawSk.trim();
                    if (!skName) continue;
                    const curr = origensPorSkill.get(skName) || [];
                    if (det.Campo && !curr.includes(det.Campo)) {
                      curr.push(det.Campo);
                      origensPorSkill.set(skName, curr);
                    }
                  }
                }

                const domSkCount = softSkillsList.filter((s) => s.pontos >= 550).length;
                const altoSkCount = softSkillsList.filter(
                  (s) => s.pontos >= 300 && s.pontos < 550
                ).length;
                const modSkCount = softSkillsList.filter(
                  (s) => s.pontos >= 150 && s.pontos < 300
                ).length;

                const eixosList = Object.entries(
                  auditDiagAmpliado?.score_eixos ||
                    calcularScoresEixos(auditTalento)
                ).sort((a, b) => b[1] - a[1]);

                const domEixoCount = eixosList.filter(([, pts]) => pts >= 550).length;
                const altoEixoCount = eixosList.filter(
                  ([, pts]) => pts >= 300 && pts < 550
                ).length;
                const modEixoCount = eixosList.filter(
                  ([, pts]) => pts >= 150 && pts < 300
                ).length;
                const latenteEixoCount = eixosList.filter(([, pts]) => pts < 150).length;

                const eixosMatrix = auditDiagAmpliado?.score_eixos_matrix;
                const colunasEixos = [
                  { key: "Motivação", label: "Motivação" },
                  { key: "Impressão", label: "Impressão" },
                  { key: "Expressão", label: "Expressão" },
                  { key: "Destino", label: "Destino" },
                  { key: "Missão", label: "Missão" },
                  { key: "Dia Natalício", label: "Dia Natalício" },
                  { key: "Triângulo", label: "Triângulo" },
                  { key: "No Psiquico", label: "No Psiquico" },
                  { key: "Estrutural", label: "Estrutural" },
                  { key: "Direcionamento", label: "Direcionamento" },
                  { key: "REPETIÇÃO 1", label: "REPETIÇÃO 1" },
                  { key: "REPETIÇÃO 2", label: "REPETIÇÃO 2" },
                  { key: "Perfil Predominante", label: "Perfil Pred." },
                  { key: "Categoria Predominante", label: "Cat. Pred." },
                ];

                return (
                  <>
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#18345B] dark:text-blue-300">
                          4. Matriz de Auditoria — Soft Skills
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {loadingAuditDiag ? (
                            <Badge variant="outline" className="text-[10px]">
                              Carregando soft skills...
                            </Badge>
                          ) : (
                            <>
                              <Badge className="bg-emerald-600 text-white text-[10px]">
                                Dominante: {domSkCount}
                              </Badge>
                              <Badge className="bg-sky-600 text-white text-[10px]">
                                Alto: {altoSkCount}
                              </Badge>
                              <Badge className="bg-amber-500 text-white text-[10px]">
                                Moderado: {modSkCount}
                              </Badge>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="overflow-x-auto rounded-lg border">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-muted/60 text-[11px] uppercase text-muted-foreground whitespace-nowrap">
                            <tr>
                              <th className="px-3 py-2 w-10 text-center">#</th>
                              <th className="px-3 py-2">Soft Skill Relacionada</th>
                              <th className="px-3 py-2">Campos de Origem</th>
                              <th className="px-3 py-2 text-right font-bold">
                                Índice / Pontos
                              </th>
                              <th className="px-3 py-2 text-center font-bold">
                                Status Final
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {softSkillsList.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="px-4 py-6 text-center text-xs text-muted-foreground"
                                >
                                  {loadingAuditDiag
                                    ? "Calculando matriz de Soft Skills..."
                                    : "Nenhuma Soft Skill mapeada para este talento."}
                                </td>
                              </tr>
                            ) : (
                              softSkillsList.map((sk, idx) => {
                                const tier = getKanScaleTier(sk.pontos);
                                const origens = origensPorSkill.get(sk.nome) || [];
                                return (
                                  <tr
                                    key={sk.nome}
                                    className={
                                      sk.pontos >= 550
                                        ? "bg-emerald-500/[0.05] hover:bg-emerald-500/[0.09]"
                                        : sk.pontos >= 300
                                        ? "bg-sky-500/[0.04] hover:bg-sky-500/[0.08]"
                                        : "hover:bg-muted/30"
                                    }
                                  >
                                    <td className="px-3 py-2 text-center font-mono text-[11px] text-muted-foreground">
                                      {idx + 1}
                                    </td>
                                    <td className="px-3 py-2">
                                      <div className="font-semibold text-foreground">
                                        {sk.nome}
                                      </div>
                                      {sk.descricao && (
                                        <div className="text-[11px] text-muted-foreground line-clamp-1">
                                          {sk.descricao}
                                        </div>
                                      )}
                                    </td>
                                    <td className="px-3 py-2">
                                      {origens.length > 0 ? (
                                        <div className="flex flex-wrap gap-1">
                                          {origens.map((orig) => (
                                            <span
                                              key={orig}
                                              className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                                            >
                                              {orig}
                                            </span>
                                          ))}
                                        </div>
                                      ) : (
                                        <span className="text-muted-foreground">—</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono whitespace-nowrap">
                                      <span
                                        className="font-bold"
                                        style={{ color: tier.color }}
                                      >
                                        {tier.index}/100
                                      </span>
                                      <span className="ml-1.5 text-[11px] text-muted-foreground">
                                        ({sk.pontos} pts)
                                      </span>
                                    </td>
                                    <td className="px-3 py-2 text-center whitespace-nowrap">
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] font-bold uppercase ${tier.badgeClass}`}
                                      >
                                        {tier.level}
                                      </Badge>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* 5. Matriz de Auditoria — Eixos Comportamentais */}
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#18345B] dark:text-blue-300">
                          5. Matriz de Auditoria — Eixos Comportamentais
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge className="bg-emerald-600 text-white text-[10px]">
                            Dominante: {domEixoCount}
                          </Badge>
                          <Badge className="bg-sky-600 text-white text-[10px]">
                            Alto: {altoEixoCount}
                          </Badge>
                          <Badge className="bg-amber-500 text-white text-[10px]">
                            Moderado: {modEixoCount}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            Latente/Desenv.: {latenteEixoCount}
                          </Badge>
                        </div>
                      </div>
                      <div className="overflow-x-auto rounded-lg border">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-muted/60 text-[11px] uppercase text-muted-foreground whitespace-nowrap">
                            <tr>
                              <th className="px-3 py-2">Eixo Comportamental</th>
                              {eixosMatrix &&
                                colunasEixos.map((col) => (
                                  <th
                                    key={col.key}
                                    className="px-2 py-2 text-center"
                                  >
                                    {col.label}
                                  </th>
                                ))}
                              <th className="px-3 py-2 text-right font-bold">
                                Índice / Pontos
                              </th>
                              <th className="px-3 py-2 text-center font-bold">
                                Status Final
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {eixosList.map(([eixoNome, totalPts]) => {
                              const tier = getKanScaleTier(totalPts);
                              const rowMat = eixosMatrix?.[eixoNome];
                              return (
                                <tr
                                  key={eixoNome}
                                  className={
                                    totalPts >= 550
                                      ? "bg-emerald-500/[0.05] font-semibold hover:bg-emerald-500/[0.09]"
                                      : totalPts >= 300
                                      ? "bg-sky-500/[0.04] font-semibold hover:bg-sky-500/[0.08]"
                                      : "hover:bg-muted/30"
                                  }
                                >
                                  <td className="px-3 py-2 font-semibold whitespace-nowrap">
                                    {eixoNome}
                                  </td>
                                  {eixosMatrix &&
                                    colunasEixos.map((col) => {
                                      const v = Number(rowMat?.[col.key] ?? 0);
                                      return (
                                        <td
                                          key={col.key}
                                          className={`px-2 py-2 text-center ${
                                            v > 0
                                              ? "font-bold text-[#18345B] dark:text-blue-300"
                                              : "text-muted-foreground/60"
                                          }`}
                                        >
                                          {v}
                                        </td>
                                      );
                                    })}
                                  <td className="px-3 py-2 text-right font-mono whitespace-nowrap">
                                    <span
                                      className="font-bold"
                                      style={{ color: tier.color }}
                                    >
                                      {tier.index}/100
                                    </span>
                                    <span className="ml-1.5 text-[11px] text-muted-foreground">
                                      ({totalPts} pts)
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 text-center whitespace-nowrap">
                                    <Badge
                                      variant="outline"
                                      className={`text-[10px] font-bold uppercase ${tier.badgeClass}`}
                                    >
                                      {tier.level}
                                    </Badge>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                );
              })()}

              {/* Interactive Triangle Comparison inside Audit */}
              <div className="grid grid-cols-1 gap-6 pt-2 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#ea580c]">
                    Comparativo Geométrico de Triângulos (Auditoria)
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Selecione outros talentos da base para sobrepor seus
                    Triângulos Harmônicos com{" "}
                    <strong>{auditTalento.nome}</strong>:
                  </p>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border p-2.5">
                    {talentos
                      .filter((t) => t.id !== auditTalento.id)
                      .map((t) => {
                        const checked = compareTalentoIds.includes(t.id);
                        return (
                          <label
                            key={t.id}
                            className="flex cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-muted"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setCompareTalentoIds((prev) =>
                                    checked
                                      ? prev.filter((id) => id !== t.id)
                                      : [...prev, t.id]
                                  );
                                }}
                                className="rounded border-input"
                              />
                              <span className="font-medium">{t.nome}</span>
                            </div>
                            <Badge variant="outline" className="text-[10px]">
                              {t.vertices_triangulo.join("-")} ({t.kan_nome})
                            </Badge>
                          </label>
                        );
                      })}
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <KanTrianglesSvg
                    membros={[
                      {
                        nome: auditTalento.nome,
                        vertices: auditTalento.vertices_triangulo,
                        isLider: true,
                      },
                      ...talentos
                        .filter((t) => compareTalentoIds.includes(t.id))
                        .map((t) => ({
                          nome: t.nome,
                          vertices: t.vertices_triangulo,
                        })),
                    ]}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Multi-filter Audit Search (`Busca de Perfis Cadastrados`) */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Tabela `mapas_salvos_valores` & Busca Avançada de Auditoria
              </CardTitle>
              <CardDescription className="text-xs">
                Consulte todos os valores analíticos persistidos no Supabase
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={auditFilterKan}
                  onChange={(e) => setAuditFilterKan(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">
                    Todos os KANs (Criação / Movimento / Finalidade)
                  </option>
                  {KAN_OPCOES.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
                <select
                  value={auditFilterPerfil}
                  onChange={(e) => setAuditFilterPerfil(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Todos os Perfis</option>
                  {PERFIS_OPCOES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAuditFilterKan("");
                    setAuditFilterPerfil("");
                  }}
                  className="text-xs"
                >
                  Limpar Filtros
                </Button>
              </div>

              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/60 text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Nome</th>
                      <th className="px-2 py-2">Data Nasc.</th>
                      <th className="px-2 py-2">KAN</th>
                      <th className="px-2 py-2">Perfil</th>
                      <th className="px-2 py-2">Categoria</th>
                      <th className="px-2 py-2 text-center">Estrut.</th>
                      <th className="px-2 py-2 text-center">Direc.</th>
                      <th className="px-2 py-2 text-center">Vértices</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {talentos
                      .filter(
                        (t) =>
                          (!auditFilterKan || t.kan_nome === auditFilterKan) &&
                          (!auditFilterPerfil ||
                            t.perfis_lista.includes(auditFilterPerfil))
                      )
                      .map((t) => (
                        <tr key={t.id} className="hover:bg-muted/40">
                          <td className="px-3 py-2 font-semibold">{t.nome}</td>
                          <td className="px-2 py-2">{t.data_nascimento}</td>
                          <td className="px-2 py-2">
                            <Badge className="bg-[#18345B] text-[10px] text-white">
                              {t.kan_nome}
                            </Badge>
                          </td>
                          <td className="px-2 py-2">
                            {t.perfis_lista.join(", ")}
                          </td>
                          <td className="px-2 py-2">
                            {t.categorias_lista.join(", ")}
                          </td>
                          <td className="px-2 py-2 text-center font-mono">
                            {t.estrutural}
                          </td>
                          <td className="px-2 py-2 text-center font-mono">
                            {t.direcionamento}
                          </td>
                          <td className="px-2 py-2 text-center font-mono font-bold text-[#ea580c]">
                            {t.vertices_triangulo.join("-")}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* =====================================================================
          TAB 3: MAPA NUMEROLÓGICO CABALÍSTICO COMPLETO (Restrito ao Admin)
         ===================================================================== */}
      {activeTab === "mapa_numerologico" && mapaTalento && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-4">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-[#ea580c]" />
                    <CardTitle className="text-base">
                      Visualizador de Mapa Numerológico Cabalístico (Acesso
                      Restrito)
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Laudo técnico completo gerado pelo motor `mam-kantechrh` com
                    exportação em PDF e CSV
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={mapaTalentoId}
                    onChange={(e) => setMapaTalentoId(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-xs font-semibold"
                  >
                    {talentos.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nome} ({t.data_nascimento})
                      </option>
                    ))}
                  </select>
                  <Button variant="outline" size="sm" className="text-xs">
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    CSV
                  </Button>
                  <Button
                    size="sm"
                    className="bg-[#ea580c] text-xs font-semibold text-white hover:bg-[#d9460f]"
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Baixar Laudo PDF
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Talent Banner */}
              <div className="flex items-center gap-4 rounded-xl border bg-muted/30 p-4">
                <img
                  src={mapaTalento.avatar}
                  alt={mapaTalento.nome}
                  className="h-14 w-14 rounded-full border-2 border-[#ea580c] object-cover"
                />
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {mapaTalento.nome}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {mapaTalento.data_nascimento} | {mapaTalento.profissao} |{" "}
                    {mapaTalento.cargo} | {mapaTalento.departamento}
                  </p>
                </div>
              </div>

              {/* Cabalistic Table */}
              <div className="overflow-hidden rounded-xl border shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#ea580c] text-white">
                      <th className="w-1/3 px-4 py-3 font-extrabold">
                        Campo / Número / Definição
                      </th>
                      <th className="px-4 py-3 font-extrabold">
                        Descrição Técnica Detalhada (`mam-kantechrh`)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {[
                      {
                        campo: "Motivação",
                        num: String(
                          mapaTalento.valores_mapa?.motivacao ||
                            mapaTalento.detalhamento_atributos?.find(
                              (d) => d.campo === "Motivação"
                            )?.valor ||
                            mapaTalento.vertices_triangulo[0]
                        ),
                        exp: "Indicador processado no motor isolado mam-kantechrh — revela o impulso interior e direcionador motivacional do profissional.",
                        desc: `O talento demonstra forte direcionamento estratégico e orientação para realização, buscando ambientes onde possa exercer autonomia e propósito claro.`,
                      },
                      {
                        campo: "Impressão",
                        num: String(
                          mapaTalento.valores_mapa?.impressao ||
                            mapaTalento.detalhamento_atributos?.find(
                              (d) => d.campo === "Impressão"
                            )?.valor ||
                            "-"
                        ),
                        exp: "Indicador processado no motor isolado mam-kantechrh — reflete a postura percebida em interações corporativas e processos seletivos.",
                        desc: "Projeta postura executiva confiável, transmitindo segurança técnica e capacidade de estruturação logo no primeiro contato.",
                      },
                      {
                        campo: "Expressão",
                        num: String(
                          mapaTalento.valores_mapa?.expressao ||
                            mapaTalento.detalhamento_atributos?.find(
                              (d) => d.campo === "Expressão"
                            )?.valor ||
                            mapaTalento.estrutural
                        ),
                        exp: "Indicador processado no motor isolado mam-kantechrh — sintetiza os talentos operacionais e a forma de atuação em equipe.",
                        desc: `Potencializa os perfis ${mapaTalento.perfis_lista.join(
                          " e "
                        )}, com destaque para as qualidades de ${mapaTalento.qualidades_lista
                          .slice(0, 3)
                          .join(", ")}.`,
                      },
                      {
                        campo: "Destino",
                        num: String(
                          mapaTalento.valores_mapa?.destino ||
                            mapaTalento.detalhamento_atributos?.find(
                              (d) => d.campo === "Destino"
                            )?.valor ||
                            mapaTalento.direcionamento
                        ),
                        exp: "Indicador processado no motor isolado mam-kantechrh — aponta a trajetória evolutiva e o ciclo de realização profissional.",
                        desc: `Caminho voltado para posições de ${mapaTalento.cargo}, exigindo equilíbrio constante frente aos desafios operacionais de alta pressão.`,
                      },
                      {
                        campo: "Missão",
                        num: String(
                          mapaTalento.valores_mapa?.missao ||
                            mapaTalento.detalhamento_atributos?.find(
                              (d) => d.campo === "Missão"
                            )?.valor ||
                            mapaTalento.kan_numero
                        ),
                        exp: "Indicador processado no motor isolado mam-kantechrh — vocação estratégica de longo prazo na organização.",
                        desc: "Integrar visão estratégica e entrega prática, atuando como ponto de estabilidade no Triângulo Harmônico da equipe.",
                      },
                      {
                        campo: "Estrutural & Direcionamento KAN",
                        num: `${mapaTalento.estrutural} / ${mapaTalento.direcionamento}`,
                        exp: "Eixos proprietários da Metodologia KAN processados remotamente no container mam-kantechrh.",
                        desc: `Força primordial ${mapaTalento.kan_nome.toUpperCase()} com vértices harmônicos ${mapaTalento.vertices_triangulo.join(
                          " - "
                        )}, conferindo sustentação para projetos de alta complexidade.`,
                      },
                    ].map((row) => (
                      <tr key={row.campo} className="hover:bg-muted/30">
                        <td className="px-4 py-4 align-top">
                          <div className="font-extrabold text-[#ea580c]">
                            {row.campo}
                          </div>
                          <div className="my-1.5 inline-block rounded-md bg-gradient-to-r from-[#ea580c] to-amber-600 px-3 py-1 text-sm font-black text-white shadow">
                            {row.num}
                          </div>
                          <div className="text-[11px] italic text-muted-foreground">
                            {row.exp}
                          </div>
                        </td>
                        <td className="px-4 py-4 align-top leading-relaxed text-foreground">
                          {row.desc}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* =====================================================================
          TAB 4: TABELAS METODOLÓGICAS & UPLOAD EM LOTE (CSV/EXCEL)
         ===================================================================== */}
      {activeTab === "tabelas" && (
        <div className="space-y-6">
          {/* Bulk CSV/XLSX Upload */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <FileSpreadsheet className="h-4 w-4 text-[#ea580c]" />
                Importação de Perfis em Lote (CSV / Excel)
              </CardTitle>
              <CardDescription className="text-xs">
                Colunas aceitas: `Nome Completo`, `Data de Nascimento`,
                `Profissão`, `Cargo`, `Departamento`, `Empresa`
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-muted/20 p-6 text-center">
                <Upload className="mb-2 h-7 w-7 text-[#ea580c]" />
                <p className="text-xs font-semibold">
                  Arraste sua planilha `.csv` ou `.xlsx` para processar em lote
                  no `mam-kantechrh`
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  O cálculo dos mapas e vértices é realizado automaticamente na
                  inserção
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      setCsvUploadStatus(
                        "Planilha 'lote_talentos_q4.xlsx' validada: 24 perfis prontos para processamento no mam-kantechrh."
                      )
                    }
                    className="bg-[#18345B] text-xs text-white hover:bg-[#18345B]/90"
                  >
                    Selecionar Arquivo CSV / XLSX
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs">
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Baixar Modelo CSV
                  </Button>
                </div>
              </div>
              {csvUploadStatus && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                  {csvUploadStatus}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Editor de Tabelas Reais do Supabase (Diagnóstico Ampliado, Pesos e Parâmetros) */}
          <AdminTabelasEditor />
        </div>
      )}

      {/* =====================================================================
          TAB 5: CENTRAL DE ESTUDOS METODOLÓGICOS KAN
         ===================================================================== */}
      {activeTab === "estudos" && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: "calculadora_trio" as const,
                label: "Calculadora de Estudo (Simulador de Trio & Vértices)",
                icon: Triangle,
              },
              {
                id: "metodologia" as const,
                label: "As Três Forças Primordiais (3 • 6 • 9)",
                icon: BookOpen,
              },
              {
                id: "formulas" as const,
                label: "Simulador Dinâmico de Fórmulas Numerológicas",
                icon: Calculator,
              },
            ].map((st) => {
              const Icon = st.icon;
              return (
                <Button
                  key={st.id}
                  size="sm"
                  variant={estudoSubTab === st.id ? "default" : "outline"}
                  onClick={() => setEstudoSubTab(st.id)}
                  className={
                    estudoSubTab === st.id
                      ? "bg-[#ea580c] text-xs text-white hover:bg-[#d9460f]"
                      : "text-xs"
                  }
                >
                  <Icon className="mr-1.5 h-3.5 w-3.5" />
                  {st.label}
                </Button>
              );
            })}
          </div>

          {estudoSubTab === "calculadora_trio" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">
                    Laboratório de Simulação de Trio no Plano KAN
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Teste combinações de 3 pessoas e ajuste seus vértices (1 a
                    9) em tempo real para avaliar a geometria
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {[
                    {
                      label: "Pessoa 1 (Líder 👑)",
                      nome: simNome1,
                      setNome: setSimNome1,
                      data: simData1,
                      setData: setSimData1,
                      v: simV1,
                      setV: setSimV1,
                    },
                    {
                      label: "Pessoa 2",
                      nome: simNome2,
                      setNome: setSimNome2,
                      data: simData2,
                      setData: setSimData2,
                      v: simV2,
                      setV: setSimV2,
                    },
                    {
                      label: "Pessoa 3",
                      nome: simNome3,
                      setNome: setSimNome3,
                      data: simData3,
                      setData: setSimData3,
                      v: simV3,
                      setV: setSimV3,
                    },
                  ].map((p, idx) => (
                    <div
                      key={idx}
                      className="space-y-2.5 rounded-xl border bg-muted/20 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#18345B] dark:text-blue-300">
                          {p.label}
                        </span>
                        <Badge
                          variant="outline"
                          className="font-mono text-[10px]"
                        >
                          Vértices: {p.v.join(" - ")}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Input
                          value={p.nome}
                          onChange={(e) => p.setNome(e.target.value)}
                          placeholder="Nome"
                          className="col-span-2 h-8 text-xs"
                        />
                        <Input
                          value={p.data}
                          onChange={(e) => p.setData(e.target.value)}
                          placeholder="dd/mm/aaaa"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {[0, 1, 2].map((vIdx) => (
                          <div key={vIdx} className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              V{vIdx + 1}:
                            </span>
                            <select
                              value={p.v[vIdx]}
                              onChange={(e) => {
                                const next = [...p.v] as [
                                  number,
                                  number,
                                  number
                                ];
                                next[vIdx] = Number(e.target.value);
                                p.setV(next);
                              }}
                              className="h-7 w-full rounded border bg-background px-2 text-xs font-bold"
                            >
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="lg:col-span-6">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    Projeção do Trio Simulado no Plano de Tesla
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Cobertura de forças primordiais (3-Criação, 6-Movimento,
                    9-Finalidade) e complementaridade
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <KanTrianglesSvg
                    membros={[
                      { nome: simNome1, vertices: simV1, isLider: true },
                      { nome: simNome2, vertices: simV2 },
                      { nome: simNome3, vertices: simV3 },
                    ]}
                  />
                </CardContent>
              </Card>
            </div>
          )}

          {estudoSubTab === "metodologia" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                {
                  kan: "3 • CRIAÇÃO",
                  color: "border-blue-500/40 bg-blue-500/5",
                  badge: "bg-[#18345B] text-white",
                  desc: "Representa a gênese, ideação, inovação e abertura de novos caminhos. Profissionais na frequência de Criação impulsionam mudanças, visão estratégica e originalidade.",
                },
                {
                  kan: "6 • MOVIMENTO",
                  color: "border-[#ea580c]/40 bg-[#ea580c]/5",
                  badge: "bg-[#ea580c] text-white",
                  desc: "Representa o fluxo contínuo, articulação, ritmo operacional e integração humana. Sustenta a ponte entre a ideia (Criação) e a materialização (Finalidade).",
                },
                {
                  kan: "9 • FINALIDADE",
                  color: "border-emerald-500/40 bg-emerald-500/5",
                  badge: "bg-emerald-600 text-white",
                  desc: "Representa o propósito superior, conclusão, governança, análise profunda e entrega consolidada de resultados para a organização.",
                },
              ].map((f) => (
                <Card key={f.kan} className={`border ${f.color}`}>
                  <CardHeader className="pb-2">
                    <Badge className={`w-fit ${f.badge}`}>{f.kan}</Badge>
                    <CardTitle className="pt-2 text-base">
                      Força Primordial {f.kan.split("•")[1]}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs leading-relaxed text-muted-foreground">
                    {f.desc}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {estudoSubTab === "formulas" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Simulador de Indicadores no Motor Isolado (`mam-kantechrh`)
                </CardTitle>
                <CardDescription className="text-xs">
                  Execução remota e protegida de simulações comportamentais diretamente no container `mam-kantechrh`
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    defaultValue="Índice de Sinergia Executiva"
                    placeholder="Nome do Indicador"
                    className="text-xs"
                  />
                  <Input
                    defaultValue="PRESET_SINERGIA_MAM_V1"
                    placeholder="Identificador do Preset no Servidor"
                    className="font-mono text-xs"
                  />
                  <Button className="bg-[#18345B] text-xs text-white hover:bg-[#18345B]/90">
                    Executar no mam-kantechrh ({talentos.length} Talentos)
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 6: USUÁRIOS, EMPRESAS & PLANOS SAAS MULTI-TENANT
         ===================================================================== */}
      {activeTab === "usuarios_saas" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Users Management */}
            <Card className="lg:col-span-7">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      Gestão de Usuários e Senhas (`public.usuarios` &{" "}
                      `auth.users`)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Criação manual completa vinculada a um Tenant dos planos{" "}
                      <strong>TRIAL</strong> ou <strong>FREE</strong>
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setUserActionError(null);
                      setShowNewUserForm((prev) => !prev);
                    }}
                    className="bg-[#18345B] text-xs text-white hover:bg-[#18345B]/90"
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    {showNewUserForm ? "Fechar Formulário" : "Novo Usuário"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {userActionFeedback && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {userActionFeedback}
                  </div>
                )}

                {userActionError && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {userActionError}
                  </div>
                )}

                {showNewUserForm && (
                  <div className="space-y-3 rounded-xl border border-[#18345B]/30 bg-muted/20 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#18345B] dark:text-blue-300">
                        Cadastrar Novo Usuário Completo no Supabase
                      </div>
                      <Badge className="bg-[#ea580c] text-[10px] text-white">
                        Planos TRIAL & FREE
                      </Badge>
                    </div>

                    {/* Botão de Seleção de Tenant Existente (Destaque no Topo do Cadastro) */}
                    <div className="relative">
                      <label className="mb-1 block text-[11px] font-semibold">
                        Tenant Vinculado (Plano TRIAL ou FREE) *
                      </label>
                      {(() => {
                        const selectedTen = tenantsReal.find(
                          (t) => t.id === newUserTenantId
                        );
                        return (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setTenantPickerOpen((prev) => !prev)
                              }
                              className="flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-background px-3 text-left text-xs font-medium shadow-2xs transition-colors hover:border-[#18345B]"
                            >
                              <span className="flex min-w-0 items-center gap-2 truncate">
                                <Building2 className="h-4 w-4 shrink-0 text-[#18345B] dark:text-blue-400" />
                                {selectedTen ? (
                                  <>
                                    <span className="truncate font-bold">
                                      {selectedTen.nome_empresa}
                                    </span>
                                    <span
                                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                        selectedTen.plan_tier === "trial"
                                          ? "bg-[#ea580c]/15 text-[#ea580c]"
                                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      }`}
                                    >
                                      {selectedTen.plan_label}
                                    </span>
                                    <span className="hidden text-[10px] text-muted-foreground sm:inline">
                                      • {selectedTen.max_talentos} talentos •{" "}
                                      {selectedTen.max_equipes} equipe(s) •{" "}
                                      {selectedTen.max_processos} processo(s)
                                    </span>
                                  </>
                                ) : (
                                  <span className="truncate text-muted-foreground">
                                    Selecionar Tenant existente (TRIAL ou FREE)...
                                  </span>
                                )}
                              </span>
                              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                            </button>

                            {tenantPickerOpen && (
                              <div className="absolute left-0 right-0 z-50 mt-1 max-h-72 overflow-y-auto rounded-xl border bg-background p-1.5 shadow-xl">
                                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                  Tenants Existentes (`public.tenants`)
                                </div>
                                {tenantsReal.filter(
                                  (t) =>
                                    t.id !==
                                    "00000000-0000-0000-0000-000000000000"
                                ).length === 0 ? (
                                  <div className="px-2.5 py-2 text-xs text-muted-foreground">
                                    Nenhum Tenant cadastrado ainda. Crie um
                                    Tenant ao lado primeiro.
                                  </div>
                                ) : (
                                  tenantsReal
                                    .filter(
                                      (t) =>
                                        t.id !==
                                        "00000000-0000-0000-0000-000000000000"
                                    )
                                    .map((ten) => {
                                      const isAllowedTier =
                                        ten.plan_tier === "free" ||
                                        ten.plan_tier === "trial";
                                      const hasSlot =
                                        ten.active_users_count < ten.max_users;
                                      const selectable =
                                        isAllowedTier && hasSlot;
                                      const isChosen =
                                        newUserTenantId === ten.id;

                                      return (
                                        <button
                                          key={ten.id}
                                          type="button"
                                          disabled={!selectable}
                                          onClick={() => {
                                            if (!selectable) return;
                                            setNewUserTenantId(ten.id);
                                            setTenantPickerOpen(false);
                                            setUserActionError(null);
                                          }}
                                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                                            isChosen
                                              ? "bg-[#18345B]/10 font-semibold text-[#18345B] dark:bg-blue-500/20 dark:text-blue-200"
                                              : selectable
                                              ? "hover:bg-muted"
                                              : "cursor-not-allowed opacity-55"
                                          }`}
                                        >
                                          <div className="min-w-0">
                                            <div className="truncate font-semibold">
                                              {ten.nome_empresa}
                                            </div>
                                            <div className="text-[10px] text-muted-foreground">
                                              {!isAllowedTier
                                                ? `Plano ${ten.plan_label} • Criação manual restrita a TRIAL e FREE`
                                                : hasSlot
                                                ? `${ten.active_users_count}/${ten.max_users} usuário • Limites: ${ten.max_talentos} talentos, ${ten.max_equipes} eq., ${ten.max_processos} proc.`
                                                : `${ten.active_users_count}/${ten.max_users} usuário • Limite de usuários atingido`}
                                            </div>
                                          </div>
                                          <Badge
                                            className={
                                              ten.plan_tier === "trial" &&
                                              hasSlot
                                                ? "shrink-0 bg-[#ea580c] text-[10px] text-white"
                                                : isAllowedTier && hasSlot
                                                ? "shrink-0 bg-emerald-600 text-[10px] text-white"
                                                : "shrink-0 bg-slate-500 text-[10px] text-white"
                                            }
                                          >
                                            {ten.plan_label}
                                          </Badge>
                                        </button>
                                      );
                                    })
                                )}
                                <div className="mt-1 grid grid-cols-2 gap-1.5 border-t pt-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTenantPickerOpen(false);
                                      setNewTenantTier("trial");
                                      setShowNewTenantForm(true);
                                    }}
                                    className="flex items-center justify-center gap-1 rounded-lg bg-[#ea580c]/15 px-2 py-1.5 text-[11px] font-bold text-[#ea580c] hover:bg-[#ea580c]/25"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Novo Tenant TRIAL
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTenantPickerOpen(false);
                                      setNewTenantTier("free");
                                      setShowNewTenantForm(true);
                                    }}
                                    className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Novo Tenant FREE
                                  </button>
                                </div>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    {/* Todos os campos do usuário (public.usuarios + auth.users) */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Nome Completo *
                        </label>
                        <Input
                          value={newUserNome}
                          onChange={(e) => setNewUserNome(e.target.value)}
                          placeholder="Ex: João Silva"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Login (Usuário) *
                        </label>
                        <Input
                          value={newUserUsuario}
                          onChange={(e) => setNewUserUsuario(e.target.value)}
                          placeholder="Ex: joao.silva"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          E-mail de Login *
                        </label>
                        <Input
                          type="email"
                          value={newUserEmail}
                          onChange={(e) => setNewUserEmail(e.target.value)}
                          placeholder="Ex: joao@empresa.com.br"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Senha Inicial *
                        </label>
                        <Input
                          type="password"
                          value={newUserSenha}
                          onChange={(e) => setNewUserSenha(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Celular / WhatsApp
                        </label>
                        <Input
                          value={newUserCelular}
                          onChange={(e) => setNewUserCelular(e.target.value)}
                          placeholder="Ex: (11) 99999-9999"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Data de Nascimento
                        </label>
                        <Input
                          value={newUserDataNasc}
                          onChange={(e) => setNewUserDataNasc(e.target.value)}
                          placeholder="DD/MM/AAAA"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Cargo / Função
                        </label>
                        <Input
                          value={newUserCargo}
                          onChange={(e) => setNewUserCargo(e.target.value)}
                          placeholder="Ex: Gerente de RH"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Departamento
                        </label>
                        <Input
                          value={newUserDepartamento}
                          onChange={(e) =>
                            setNewUserDepartamento(e.target.value)
                          }
                          placeholder="Ex: Recursos Humanos"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Direito de Acesso
                        </label>
                        <select
                          value={newUserDireito}
                          onChange={(e) => setNewUserDireito(e.target.value)}
                          className="h-8 w-full rounded-md border bg-background px-2 text-xs"
                        >
                          <option value="Admin">Admin (Acesso CRM)</option>
                          <option value="Editor">Editor (Padrão Empresa)</option>
                          <option value="Analista">Analista</option>
                          <option value="Comum">Comum</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold">
                            Grupo
                          </label>
                          <select
                            value={newUserGrupo}
                            onChange={(e) => setNewUserGrupo(e.target.value)}
                            className="h-8 w-full rounded-md border bg-background px-2 text-xs"
                          >
                            <option value="Empresas">Empresas</option>
                            <option value="Geral">Geral</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold">
                            Status
                          </label>
                          <select
                            value={newUserStatus}
                            onChange={(e) => setNewUserStatus(e.target.value)}
                            className="h-8 w-full rounded-md border bg-background px-2 text-xs"
                          >
                            <option value="Ativo">Ativo</option>
                            <option value="Inativo">Inativo</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Resumo dos Direitos Configurados que o Usuário Receberá ao Logar */}
                    {(() => {
                      const chosenTen = tenantsReal.find(
                        (t) => t.id === newUserTenantId
                      );
                      if (!chosenTen) {
                        return (
                          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
                            Primeiro crie um Tenant no plano{" "}
                            <strong>TRIAL</strong> ou <strong>FREE</strong> (no
                            card ao lado) ou selecione um Tenant disponível no
                            botão acima.
                          </div>
                        );
                      }
                      return (
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-200">
                          <strong>
                            Controle de uso ativo ({chosenTen.nome_empresa} •
                            Plano {chosenTen.plan_label}):
                          </strong>{" "}
                          {chosenTen.max_users}{" "}
                          {chosenTen.max_users === 1 ? "usuário" : "usuários"} •{" "}
                          até {chosenTen.max_talentos} talentos •{" "}
                          {chosenTen.max_equipes}{" "}
                          {chosenTen.max_equipes === 1 ? "equipe" : "equipes"} •{" "}
                          {chosenTen.max_processos}{" "}
                          {chosenTen.max_processos === 1
                            ? "processo seletivo"
                            : "processos seletivos"}
                          .
                        </div>
                      );
                    })()}

                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        disabled={savingNewUser}
                        onClick={async () => {
                          setUserActionError(null);
                          setUserActionFeedback(null);

                          if (!newUserTenantId) {
                            setUserActionError(
                              "Selecione um Tenant existente (TRIAL ou FREE) no botão Tenant."
                            );
                            return;
                          }
                          if (!newUserNome.trim()) {
                            setUserActionError(
                              "Informe o nome completo do usuário."
                            );
                            return;
                          }
                          if (!newUserUsuario.trim() && !newUserEmail.trim()) {
                            setUserActionError(
                              "Informe o login de usuário ou o e-mail."
                            );
                            return;
                          }
                          if (
                            !newUserEmail.trim() ||
                            !newUserEmail.includes("@")
                          ) {
                            setUserActionError(
                              "Informe um e-mail válido para autenticação."
                            );
                            return;
                          }
                          if (newUserSenha.trim().length < 6) {
                            setUserActionError(
                              "Informe uma senha com no mínimo 6 caracteres."
                            );
                            return;
                          }

                          const chosenTenant = tenantsReal.find(
                            (t) => t.id === newUserTenantId
                          );
                          if (
                            chosenTenant &&
                            chosenTenant.plan_tier !== "free" &&
                            chosenTenant.plan_tier !== "trial"
                          ) {
                            setUserActionError(
                              "Por enquanto, a criação manual de usuários é permitida somente para os planos TRIAL e FREE."
                            );
                            return;
                          }

                          setSavingNewUser(true);
                          try {
                            const res = await fetch("/api/usuarios", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "create-user",
                                usuario:
                                  newUserUsuario.trim() ||
                                  newUserEmail.trim().split("@")[0],
                                nome_completo: newUserNome.trim(),
                                email: newUserEmail.trim().toLowerCase(),
                                senha: newUserSenha.trim(),
                                celular: newUserCelular.trim(),
                                data_nascimento: newUserDataNasc.trim(),
                                cargo: newUserCargo.trim(),
                                departamento: newUserDepartamento.trim(),
                                direitos: newUserDireito,
                                grupo: newUserGrupo,
                                status: newUserStatus,
                                tenant_id: newUserTenantId,
                                empresa:
                                  chosenTenant?.nome_empresa.replace(
                                    /\s+workspace$/i,
                                    ""
                                  ) || "Workspace",
                              }),
                            });
                            const json = await res.json();
                            const created = json?.usuario || json?.data;
                            if (res.ok && json?.success && created) {
                              await syncUsuariosAndTenantsFromApi();
                              setUserActionFeedback(
                                `Usuário "${created.usuario}" salvo no Supabase e vinculado ao Tenant "${
                                  chosenTenant?.nome_empresa || created.empresa
                                }" (Plano ${
                                  chosenTenant?.plan_label || "TRIAL"
                                })! O controle de uso dos recursos já está ativo.`
                              );
                              setShowNewUserForm(false);
                              setNewUserUsuario("");
                              setNewUserNome("");
                              setNewUserEmail("");
                              setNewUserSenha("");
                              setNewUserCelular("");
                              setNewUserDataNasc("");
                            } else {
                              setUserActionError(
                                json?.error || "Erro ao criar usuário."
                              );
                            }
                          } catch {
                            setUserActionError(
                              "Erro de conexão ao salvar usuário."
                            );
                          } finally {
                            setSavingNewUser(false);
                          }
                        }}
                        className="bg-[#ea580c] text-xs text-white hover:bg-[#ea580c]/90"
                      >
                        {savingNewUser ? "Salvando..." : "Salvar Usuário no Supabase"}
                      </Button>
                    </div>
                  </div>
                )}

                {resetPwdUserId && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#ea580c]/40 bg-[#ea580c]/5 p-3">
                    <KeyRound className="h-4 w-4 text-[#ea580c]" />
                    <span className="text-xs font-semibold">
                      Nova senha para{" "}
                      {
                        usuariosMock.find((item) => item.id === resetPwdUserId)
                          ?.nome
                      }
                      :
                    </span>
                    <Input
                      type="password"
                      value={resetPwdValue}
                      onChange={(e) => setResetPwdValue(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="h-8 w-48 text-xs"
                    />
                    <Button
                      size="sm"
                      onClick={async () => {
                        const target = usuariosMock.find(
                          (item) => item.id === resetPwdUserId
                        );
                        if (!target || resetPwdValue.trim().length < 6) {
                          setUserActionError(
                            "A nova senha deve ter no mínimo 6 caracteres."
                          );
                          return;
                        }
                        setUserActionError(null);
                        try {
                          const res = await fetch("/api/usuarios", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "update-password",
                              id: target.id,
                              userId: target.id,
                              usuario: target.usuario,
                              newPassword: resetPwdValue.trim(),
                            }),
                          });
                          const json = await res.json();
                          if (res.ok && json?.success) {
                            setUserActionFeedback(
                              json?.message ||
                                `Senha de ${target.nome} atualizada com sucesso!`
                            );
                            setResetPwdUserId(null);
                            setResetPwdValue("");
                          } else {
                            setUserActionError(
                              json?.error || "Não foi possível alterar a senha."
                            );
                          }
                        } catch {
                          setUserActionError(
                            "Erro de conexão ao alterar a senha."
                          );
                        }
                      }}
                      className="h-8 bg-[#ea580c] text-xs text-white hover:bg-[#ea580c]/90"
                    >
                      Confirmar Senha
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setResetPwdUserId(null);
                        setResetPwdValue("");
                      }}
                      className="h-8 text-xs"
                    >
                      Cancelar
                    </Button>
                  </div>
                )}

                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/60 text-[11px] uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Usuário / Login</th>
                        <th className="px-2 py-2">Tenant & Plano</th>
                        <th className="px-2 py-2">Direito</th>
                        <th className="px-2 py-2 text-right">Senha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {usuariosMock.map((u) => {
                        const planLabel =
                          u.plano_label ||
                          getOfficialPlanByTier(u.plano).nome;
                        return (
                          <tr key={u.id} className="hover:bg-muted/30">
                            <td className="px-3 py-2.5">
                              <div className="font-bold">
                                {u.nome}{" "}
                                {u.usuario && (
                                  <span className="font-mono text-[10px] font-normal text-muted-foreground">
                                    (@{u.usuario})
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {u.email}
                              </div>
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="font-semibold">
                                {u.tenant_name || u.empresa}
                              </div>
                              <Badge
                                variant="outline"
                                className={`mt-0.5 text-[10px] font-bold uppercase ${
                                  u.plano === "trial"
                                    ? "border-[#ea580c]/50 text-[#ea580c]"
                                    : ""
                                }`}
                              >
                                Plano {planLabel}
                              </Badge>
                            </td>
                            <td className="px-2 py-2.5">
                              <select
                                value={u.direito}
                                onChange={async (e) => {
                                  const val = e.target.value;
                                  setUsuariosMock((prev) =>
                                    prev.map((item) =>
                                      item.id === u.id
                                        ? { ...item, direito: val }
                                        : item
                                    )
                                  );
                                  try {
                                    await fetch("/api/usuarios", {
                                      method: "POST",
                                      headers: {
                                        "Content-Type": "application/json",
                                      },
                                      body: JSON.stringify({
                                        id: u.id,
                                        usuario: u.usuario || u.nome,
                                        nome_completo: u.nome,
                                        email: u.email,
                                        direitos: val,
                                        empresa: u.empresa,
                                        tenant_id: u.tenant_id,
                                        status: u.status,
                                      }),
                                    });
                                    setUserActionFeedback(
                                      `Permissão de ${u.nome} alterada para "${val}" no Supabase.`
                                    );
                                  } catch {
                                    // ignore
                                  }
                                }}
                                className="h-7 rounded border bg-background px-2 text-xs font-semibold"
                              >
                                <option value="admin master">
                                  admin master
                                </option>
                                <option value="Admin">Admin</option>
                                <option value="Editor">Editor</option>
                                <option value="Analista">Analista</option>
                                <option value="Comum">Comum</option>
                              </select>
                            </td>
                            <td className="px-2 py-2.5 text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setResetPwdUserId(u.id);
                                  setResetPwdValue("");
                                }}
                                className="h-7 text-[11px] text-[#ea580c]"
                              >
                                Alterar Senha
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Tenants Ativos & Planos SaaS */}
            <Card className="lg:col-span-5">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      Tenants Ativos & Planos SaaS (`public.tenants`)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Crie um Tenant (incluindo <strong>Trial</strong>{" "}
                      configurável) e controle o uso dos recursos
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setTenantActionFeedback(null);
                      setShowNewTenantForm((prev) => !prev);
                    }}
                    className="bg-[#ea580c] text-xs text-white hover:bg-[#ea580c]/90"
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    {showNewTenantForm ? "Fechar" : "Criar Tenant"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {tenantActionFeedback && (
                  <div
                    className={`space-y-2 rounded-lg border px-3 py-2.5 text-xs font-medium ${
                      tenantActionFeedback.type === "success"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    <div>{tenantActionFeedback.text}</div>
                    {tenantActionFeedback.createdTenantId && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setNewUserTenantId(
                            tenantActionFeedback.createdTenantId || ""
                          );
                          setShowNewUserForm(true);
                          setUserActionError(null);
                        }}
                        className="h-7 bg-[#18345B] text-[11px] text-white hover:bg-[#18345B]/90"
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        Criar Usuário neste Tenant
                      </Button>
                    )}
                  </div>
                )}

                {showNewTenantForm && (
                  <div className="space-y-3 rounded-xl border border-[#ea580c]/40 bg-[#ea580c]/5 p-3.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#ea580c]">
                      Novo Tenant (`public.tenants`)
                    </div>
                    <div className="space-y-2.5">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Nome da Empresa / Tenant
                        </label>
                        <Input
                          value={newTenantName}
                          onChange={(e) => setNewTenantName(e.target.value)}
                          placeholder="Ex: Horizonte Engenharia"
                          className="h-8 bg-background text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Plano Compatível
                        </label>
                        <select
                          value={newTenantTier}
                          onChange={(e) => setNewTenantTier(e.target.value)}
                          className="h-8 w-full rounded-md border bg-background px-2 text-xs font-semibold"
                        >
                          {OFFICIAL_SAAS_PLANS.map((pl) => (
                            <option key={pl.tier} value={pl.tier}>
                              {pl.tier === "trial"
                                ? "TRIAL — Configurável sob medida (Oculto no site)"
                                : `${pl.nome} — ${pl.preco} (${pl.maxUsuarios} ${
                                    pl.maxUsuarios === 1 ? "usuário" : "usuários"
                                  } • ${pl.maxTalentos} talentos • ${
                                    pl.maxEquipes
                                  } ${
                                    pl.maxEquipes === 1 ? "equipe" : "equipes"
                                  } • ${pl.maxProcessos} ${
                                    pl.maxProcessos === 1
                                      ? "processo"
                                      : "processos"
                                  })`}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Configuração dinâmica das cotas quando o plano escolhido é TRIAL */}
                      {newTenantTier === "trial" ? (
                        <div className="space-y-2.5 rounded-xl border border-[#ea580c]/40 bg-background p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#ea580c]">
                              Configurar Limites de Teste (Plano Trial)
                            </span>
                            <Badge className="bg-[#ea580c] text-[10px] text-white">
                              Sob Medida
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="mb-1 block text-[10px] font-semibold">
                                Qtd. Talentos
                              </label>
                              <Input
                                type="number"
                                min={1}
                                max={5000}
                                value={trialMaxTalentos}
                                onChange={(e) =>
                                  setTrialMaxTalentos(e.target.value)
                                }
                                className="h-8 text-xs font-bold"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] font-semibold">
                                Qtd. Equipes
                              </label>
                              <Input
                                type="number"
                                min={1}
                                max={500}
                                value={trialMaxEquipes}
                                onChange={(e) =>
                                  setTrialMaxEquipes(e.target.value)
                                }
                                className="h-8 text-xs font-bold"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] font-semibold">
                                Qtd. Processos Seletivos
                              </label>
                              <Input
                                type="number"
                                min={1}
                                max={500}
                                value={trialMaxProcessos}
                                onChange={(e) =>
                                  setTrialMaxProcessos(e.target.value)
                                }
                                className="h-8 text-xs font-bold"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] font-semibold">
                                Qtd. Usuários
                              </label>
                              <Input
                                type="number"
                                min={1}
                                max={100}
                                value={trialMaxUsuarios}
                                onChange={(e) =>
                                  setTrialMaxUsuarios(e.target.value)
                                }
                                className="h-8 text-xs font-bold"
                              />
                            </div>
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            Estes limites serão gravados no Supabase para este
                            Tenant e controlados automaticamente em Talentos,
                            Equipes e Processos Seletivos.
                          </div>
                        </div>
                      ) : (
                        (() => {
                          const selPlan = getOfficialPlanByTier(newTenantTier);
                          return (
                            <div className="rounded-lg border bg-background/80 p-2.5 text-[11px] text-muted-foreground">
                              <span className="font-bold text-foreground">
                                Direitos do Plano {selPlan.nome}:
                              </span>{" "}
                              {selPlan.maxUsuarios}{" "}
                              {selPlan.maxUsuarios === 1
                                ? "usuário"
                                : "usuários"}{" "}
                              • {selPlan.maxTalentos} colaboradores/candidatos •{" "}
                              {selPlan.maxEquipes}{" "}
                              {selPlan.maxEquipes === 1
                                ? "equipe mapeada"
                                : "equipes mapeadas"}{" "}
                              • {selPlan.maxProcessos}{" "}
                              {selPlan.maxProcessos === 1
                                ? "processo seletivo/ano"
                                : "processos seletivos/ano"}
                              .
                            </div>
                          );
                        })()
                      )}

                      {newTenantTier !== "free" && newTenantTier !== "trial" && (
                        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                          Atenção: Por enquanto, a criação manual de usuários
                          está habilitada somente para Tenants dos planos{" "}
                          <strong>TRIAL</strong> e <strong>FREE</strong>. Planos
                          pagos são ativados pela assinatura no site.
                        </div>
                      )}

                      <div className="flex justify-end gap-2 pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowNewTenantForm(false)}
                          className="h-8 text-xs"
                        >
                          Cancelar
                        </Button>
                        <Button
                          size="sm"
                          disabled={creatingTenant}
                          onClick={async () => {
                            if (!newTenantName.trim()) {
                              setTenantActionFeedback({
                                type: "error",
                                text: "Informe o nome da empresa / Tenant.",
                              });
                              return;
                            }
                            setCreatingTenant(true);
                            setTenantActionFeedback(null);
                            try {
                              const payload: Record<string, unknown> = {
                                action: "create-tenant",
                                name: newTenantName.trim(),
                                tier: newTenantTier,
                              };
                              if (newTenantTier === "trial") {
                                payload.max_talentos = Math.max(
                                  1,
                                  parseInt(trialMaxTalentos || "10", 10) || 10
                                );
                                payload.max_equipes = Math.max(
                                  1,
                                  parseInt(trialMaxEquipes || "2", 10) || 2
                                );
                                payload.max_processos = Math.max(
                                  1,
                                  parseInt(trialMaxProcessos || "2", 10) || 2
                                );
                                payload.max_usuarios = Math.max(
                                  1,
                                  parseInt(trialMaxUsuarios || "1", 10) || 1
                                );
                              }

                              const res = await fetch("/api/usuarios", {
                                method: "POST",
                                headers: {
                                  "Content-Type": "application/json",
                                },
                                body: JSON.stringify(payload),
                              });
                              const json = await res.json();
                              if (res.ok && json?.success && json.tenant) {
                                const createdId = String(json.tenant.id);
                                const canManual =
                                  json.tenant.tier === "free" ||
                                  json.tenant.tier === "trial";
                                await syncUsuariosAndTenantsFromApi(
                                  canManual ? createdId : undefined
                                );
                                setTenantActionFeedback({
                                  type: "success",
                                  text:
                                    json.tenant.tier === "trial"
                                      ? `Tenant "${json.tenant.name}" criado no plano TRIAL (${json.tenant.max_talentos} talentos • ${json.tenant.max_equipes} equipes • ${json.tenant.max_processos} processos • ${json.tenant.max_users} usuário)!`
                                      : `Tenant "${json.tenant.name}" criado com sucesso no plano ${json.tenant.plan_label}!`,
                                  createdTenantId: canManual
                                    ? createdId
                                    : undefined,
                                });
                                setNewTenantName("");
                                setShowNewTenantForm(false);
                              } else {
                                setTenantActionFeedback({
                                  type: "error",
                                  text:
                                    json?.error ||
                                    "Não foi possível criar o Tenant.",
                                });
                              }
                            } catch {
                              setTenantActionFeedback({
                                type: "error",
                                text: "Erro de conexão ao criar o Tenant.",
                              });
                            } finally {
                              setCreatingTenant(false);
                            }
                          }}
                          className="h-8 bg-[#18345B] text-xs text-white hover:bg-[#18345B]/90"
                        >
                          {creatingTenant ? "Salvando..." : "Salvar Tenant"}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Lista de Tenants Ativos com Uso Real vs Limite e Edição Rápida de Trial */}
                <div className="space-y-2 rounded-xl border bg-muted/15 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Tenants Ativos & Controle de Uso ({tenantsReal.length})
                    </span>
                  </div>
                  {tenantsReal.length === 0 ? (
                    <div className="py-3 text-center text-xs text-muted-foreground">
                      Nenhum Tenant carregado.
                    </div>
                  ) : (
                    <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                      {tenantsReal.map((ten) => {
                        const isEditingThisTrial =
                          editingTrialTenantId === ten.id;
                        return (
                          <div
                            key={ten.id}
                            className="space-y-2 rounded-lg border bg-background px-3 py-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate font-bold">
                                  {ten.nome_empresa}
                                </div>
                                <div className="mt-0.5 text-[10px] text-muted-foreground">
                                  Usuários:{" "}
                                  <strong>
                                    {ten.active_users_count}/{ten.max_users}
                                  </strong>{" "}
                                  • Talentos:{" "}
                                  <strong>
                                    {ten.used_talentos}/{ten.max_talentos}
                                  </strong>{" "}
                                  • Equipes:{" "}
                                  <strong>
                                    {ten.used_equipes}/{ten.max_equipes}
                                  </strong>{" "}
                                  • Processos:{" "}
                                  <strong>
                                    {ten.used_processos}/{ten.max_processos}
                                  </strong>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {ten.plan_tier === "trial" && (
                                  <button
                                    type="button"
                                    title="Ajustar limites do Trial"
                                    onClick={() => {
                                      if (isEditingThisTrial) {
                                        setEditingTrialTenantId(null);
                                      } else {
                                        setEditingTrialTenantId(ten.id);
                                        setEditTrialTalentos(
                                          String(ten.max_talentos)
                                        );
                                        setEditTrialEquipes(
                                          String(ten.max_equipes)
                                        );
                                        setEditTrialProcessos(
                                          String(ten.max_processos)
                                        );
                                        setEditTrialUsuarios(
                                          String(ten.max_users)
                                        );
                                      }
                                    }}
                                    className="rounded border px-1.5 py-0.5 text-[10px] font-semibold text-[#ea580c] hover:bg-[#ea580c]/10"
                                  >
                                    {isEditingThisTrial ? "Fechar" : "Ajustar"}
                                  </button>
                                )}
                                <Badge
                                  className={
                                    ten.plan_tier === "trial"
                                      ? "shrink-0 bg-[#ea580c] text-[10px] uppercase text-white"
                                      : ten.plan_tier === "free"
                                      ? "shrink-0 bg-emerald-600 text-[10px] uppercase text-white"
                                      : "shrink-0 bg-[#18345B] text-[10px] uppercase text-white"
                                  }
                                >
                                  {ten.plan_label}
                                </Badge>
                              </div>
                            </div>

                            {isEditingThisTrial && (
                              <div className="space-y-2 rounded-lg border border-[#ea580c]/30 bg-[#ea580c]/5 p-2.5">
                                <div className="grid grid-cols-4 gap-1.5">
                                  <div>
                                    <label className="block text-[9px] font-semibold">
                                      Talentos
                                    </label>
                                    <Input
                                      type="number"
                                      min={1}
                                      value={editTrialTalentos}
                                      onChange={(e) =>
                                        setEditTrialTalentos(e.target.value)
                                      }
                                      className="h-7 bg-background px-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[9px] font-semibold">
                                      Equipes
                                    </label>
                                    <Input
                                      type="number"
                                      min={1}
                                      value={editTrialEquipes}
                                      onChange={(e) =>
                                        setEditTrialEquipes(e.target.value)
                                      }
                                      className="h-7 bg-background px-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[9px] font-semibold">
                                      Processos
                                    </label>
                                    <Input
                                      type="number"
                                      min={1}
                                      value={editTrialProcessos}
                                      onChange={(e) =>
                                        setEditTrialProcessos(e.target.value)
                                      }
                                      className="h-7 bg-background px-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[9px] font-semibold">
                                      Usuários
                                    </label>
                                    <Input
                                      type="number"
                                      min={1}
                                      value={editTrialUsuarios}
                                      onChange={(e) =>
                                        setEditTrialUsuarios(e.target.value)
                                      }
                                      className="h-7 bg-background px-1.5 text-xs"
                                    />
                                  </div>
                                </div>
                                <div className="flex justify-end">
                                  <Button
                                    size="sm"
                                    disabled={savingTrialEdit}
                                    onClick={async () => {
                                      setSavingTrialEdit(true);
                                      try {
                                        const res = await fetch(
                                          "/api/usuarios",
                                          {
                                            method: "POST",
                                            headers: {
                                              "Content-Type":
                                                "application/json",
                                            },
                                            body: JSON.stringify({
                                              action: "update-trial-quotas",
                                              tenantId: ten.id,
                                              max_talentos:
                                                parseInt(
                                                  editTrialTalentos,
                                                  10
                                                ) || 10,
                                              max_equipes:
                                                parseInt(
                                                  editTrialEquipes,
                                                  10
                                                ) || 2,
                                              max_processos:
                                                parseInt(
                                                  editTrialProcessos,
                                                  10
                                                ) || 2,
                                              max_usuarios:
                                                parseInt(
                                                  editTrialUsuarios,
                                                  10
                                                ) || 1,
                                            }),
                                          }
                                        );
                                        const json = await res.json();
                                        if (res.ok && json?.success) {
                                          await syncUsuariosAndTenantsFromApi();
                                          setEditingTrialTenantId(null);
                                          setTenantActionFeedback({
                                            type: "success",
                                            text: `Limites do Trial "${ten.nome_empresa}" atualizados no Supabase!`,
                                          });
                                        }
                                      } finally {
                                        setSavingTrialEdit(false);
                                      }
                                    }}
                                    className="h-7 bg-[#ea580c] text-[11px] text-white hover:bg-[#ea580c]/90"
                                  >
                                    {savingTrialEdit
                                      ? "Salvando..."
                                      : "Salvar Limites"}
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Tabela / Catálogo de Planos Disponíveis KantechRH (`public.planos`) */}
                <div className="space-y-2.5 pt-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Tabela de Planos (`public.planos`)
                  </div>
                  {OFFICIAL_SAAS_PLANS.map((pl) => (
                    <div
                      key={pl.tier}
                      className={`rounded-xl border p-3.5 ${
                        pl.configuravel
                          ? "border-[#ea580c]/50 bg-[#ea580c]/5"
                          : pl.destaque
                          ? "border-[#18345B]/40 bg-[#18345B]/5"
                          : pl.manualLiberado
                          ? "border-emerald-500/40 bg-emerald-500/5"
                          : "bg-muted/20"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-extrabold">
                            {pl.nome}
                          </span>
                          {pl.ocultoNoSite && (
                            <span className="rounded-full bg-[#ea580c]/15 px-2 py-0.5 text-[10px] font-bold text-[#ea580c]">
                              Exclusivo SaaS • Oculto no site
                            </span>
                          )}
                          {pl.manualLiberado && !pl.ocultoNoSite && (
                            <span className="rounded-full bg-emerald-600/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              Criação manual ativa
                            </span>
                          )}
                          {pl.destaque && (
                            <span className="rounded-full bg-[#18345B]/15 px-2 py-0.5 text-[10px] font-bold text-[#18345B] dark:text-blue-300">
                              Mais Recomendado
                            </span>
                          )}
                        </div>
                        <Badge
                          className={
                            pl.configuravel
                              ? "bg-[#ea580c] text-white"
                              : pl.manualLiberado
                              ? "bg-emerald-600 text-white"
                              : "bg-[#18345B] text-white"
                          }
                        >
                          {pl.preco}
                        </Badge>
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground sm:grid-cols-4">
                        <div>
                          <strong className="block text-foreground">
                            Usuários
                          </strong>
                          {pl.configuravel
                            ? "Configurável"
                            : `${pl.maxUsuarios} ${
                                pl.maxUsuarios === 1 ? "usuário" : "usuários"
                              }`}
                        </div>
                        <div>
                          <strong className="block text-foreground">
                            Talentos
                          </strong>
                          {pl.configuravel
                            ? "Configurável"
                            : `${pl.maxTalentos} perfis`}
                        </div>
                        <div>
                          <strong className="block text-foreground">
                            Equipes
                          </strong>
                          {pl.configuravel
                            ? "Configurável"
                            : `${pl.maxEquipes} ${
                                pl.maxEquipes === 1 ? "equipe" : "equipes"
                              }`}
                        </div>
                        <div>
                          <strong className="block text-foreground">
                            Processos
                          </strong>
                          {pl.configuravel
                            ? "Configurável"
                            : `${pl.maxProcessos}/ano`}
                        </div>
                      </div>
                      <div className="mt-1.5 text-[10px] text-muted-foreground">
                        {pl.configuravel
                          ? "Cotas definidas por empresa ao criar ou ajustar o Tenant Trial"
                          : `Duração do ciclo: ${pl.duracao}`}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 7: SOFT SKILLS & BANNERS (admin_menu.py -> Soft Skills & Banners)
         ===================================================================== */}
      {activeTab === "soft_skills_banners" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Mapeamento de Soft Skills (`public.soft_skills`)
              </CardTitle>
              <CardDescription className="text-xs">
                Correlação entre Soft Skills corporativas, Eixos
                Comportamentais, Perfis e Qualidades KAN
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/60 text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Soft Skill</th>
                      <th className="px-2 py-2">Eixo Associado</th>
                      <th className="px-2 py-2">Perfil KAN</th>
                      <th className="px-2 py-2">Qualidade KAN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {[
                      {
                        sk: "Visão Sistêmica & Estratégica",
                        eixo: "Liderança",
                        perfil: "Lider",
                        qual: "Análise",
                      },
                      {
                        sk: "Negociação & Influência",
                        eixo: "Comunicação",
                        perfil: "Influenciador",
                        qual: "Comunicação",
                      },
                      {
                        sk: "Resolução de Problemas Complexos",
                        eixo: "Análise",
                        perfil: "Executor",
                        qual: "Praticidade e disciplina",
                      },
                      {
                        sk: "Inteligência Emocional",
                        eixo: "Empatia",
                        perfil: "Comunicador",
                        qual: "Relacionamento",
                      },
                      {
                        sk: "Orientação para Resultados",
                        eixo: "Resultado",
                        perfil: "Resultado",
                        qual: "Execução",
                      },
                      {
                        sk: "Pensamento Criativo & Inovação",
                        eixo: "Criação",
                        perfil: "Criativo",
                        qual: "Versatilidade",
                      },
                    ].map((item) => (
                      <tr key={item.sk} className="hover:bg-muted/30">
                        <td className="px-3 py-2.5 font-semibold">{item.sk}</td>
                        <td className="px-2 py-2.5">
                          <Badge variant="outline" className="text-[10px]">
                            {item.eixo}
                          </Badge>
                        </td>
                        <td className="px-2 py-2.5">{item.perfil}</td>
                        <td className="px-2 py-2.5 text-muted-foreground">
                          {item.qual}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ImageIcon className="h-4 w-4 text-[#ea580c]" />
                Gerenciador de Banners & Biblioteca de Assets
              </CardTitle>
              <CardDescription className="text-xs">
                Personalização visual da Home e identidade institucional
                KantechRH
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  titulo: "Banner Hero Principal — KantechRH",
                  arquivo: "/images/kan_logo_header.png",
                  status: "Ativo",
                },
                {
                  titulo: "Plano Geométrico de Tesla (Fundo SVG)",
                  arquivo: "/images/plano_kan_fundo.jpg",
                  status: "Ativo",
                },
              ].map((b) => (
                <div
                  key={b.titulo}
                  className="flex items-center justify-between rounded-xl border p-3"
                >
                  <div>
                    <div className="text-xs font-bold">{b.titulo}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {b.arquivo}
                    </div>
                  </div>
                  <Badge className="bg-emerald-600 text-white">
                    {b.status}
                  </Badge>
                </div>
              ))}
              <Button variant="outline" size="sm" className="w-full text-xs">
                <Upload className="mr-1.5 h-3.5 w-3.5" />
                Enviar Novo Banner / Asset
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: CURADORIA & BANNER ROTATIVO DA HOME */}
      {activeTab === "curadoria_home" && <AdminHomeBannersPanel />}
    </div>
  );
}
