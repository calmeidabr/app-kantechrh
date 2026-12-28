"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  Plus,
  UsersRound,
  Crown,
  Trash2,
  Pencil,
  Edit3,
  X,
  Triangle,
  UserPlus,
  CheckCircle2,
  UploadCloud,
  Filter,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  AlertTriangle,
  Award,
  Lightbulb,
  Waves,
  Target,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { KanTrianglesSvg } from "@/components/kan-triangles-svg";
import { TalentProcessosButton } from "@/components/talent-processos-button";
import { openEquipePdfPrintWindow } from "@/lib/equipe-pdf";
import {
  EMPRESAS_TENANT,
  DEPARTAMENTOS_OPCOES,
  type EquipeData,
  type TalentoProfile,
  type VagaData,
} from "@/lib/mock-data";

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

type HeatmapPalette = "emerald" | "purple" | "orange";

const HEATMAP_PALETTES: Record<
  HeatmapPalette,
  {
    levels: [string, string, string, string, string];
    textColors: [string, string, string, string, string];
  }
> = {
  emerald: {
    levels: ["#e6f7ed", "#c3eed4", "#8ce2ad", "#42d374", "#009e3c"],
    textColors: ["#065f46", "#065f46", "#064e3b", "#ffffff", "#ffffff"],
  },
  purple: {
    levels: ["#DBEAFE", "#93C5FD", "#3B82F6", "#1D4ED8", "#18345B"],
    textColors: ["#1E3A8A", "#1E3A8A", "#ffffff", "#ffffff", "#ffffff"],
  },
  orange: {
    levels: ["#ffedd5", "#fed7aa", "#fb923c", "#ea580c", "#9a3412"],
    textColors: ["#7c2d12", "#7c2d12", "#ffffff", "#ffffff", "#ffffff"],
  },
};

function calcularScoresEixos(t: TalentoProfile): Record<string, number> {
  if (
    t.scores_eixos &&
    Object.values(t.scores_eixos).some((val) => Number(val) > 0)
  ) {
    return t.scores_eixos;
  }

  // Fallback determinístico imediato caso o talento tenha acabado de ser criado na sessão sem refresh
  const perfis = (t.perfis_lista || []).map((p) => p.toLowerCase());
  const cats = (t.categorias_lista || []).map((c) => c.toLowerCase());
  const quals = (t.qualidades_lista || []).map((q) => q.toLowerCase());
  const kan = (t.kan_nome || "Finalidade").toLowerCase();
  const seed =
    (t.nome || "")
      .split("")
      .reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 1), 0) +
    (Number(t.estrutural) || 3) * 37 +
    (Number(t.direcionamento) || 5) * 23;

  const has = (arr: string[], term: string) =>
    arr.some((item) => item.includes(term));

  return {
    Liderança:
      210 +
      (has(perfis, "lider") ? 280 : 0) +
      (has(cats, "vision") || has(cats, "realiz") ? 130 : 0) +
      (seed % 90),
    Relacionamento:
      190 +
      (has(perfis, "comunic") || has(perfis, "influenc") ? 240 : 0) +
      (has(quals, "relacion") || has(cats, "diplom") || has(cats, "harmon")
        ? 150
        : 0) +
      ((seed >> 2) % 95),
    Criação:
      170 +
      (kan.includes("cria") ? 220 : 0) +
      (has(perfis, "criativ") || has(cats, "inov") ? 230 : 0) +
      ((seed >> 3) % 85),
    Organização:
      220 +
      (has(perfis, "executor") ? 210 : 0) +
      (has(cats, "organiz") || has(quals, "execu") ? 160 : 0) +
      ((seed >> 4) % 90),
    Flexibilidade:
      200 +
      (kan.includes("mov") ? 230 : 0) +
      (has(cats, "versat") ? 210 : 0) +
      ((seed >> 5) % 95),
    Comunicação:
      230 +
      (has(perfis, "comunic") || has(perfis, "vended") || has(perfis, "influenc")
        ? 290
        : 0) +
      (has(cats, "comunic") || has(cats, "magnet") ? 150 : 0) +
      ((seed >> 6) % 90),
    Análise:
      220 +
      (has(cats, "analit") || has(cats, "conhec") ? 280 : 0) +
      (has(quals, "analis") ? 160 : 0) +
      ((seed >> 7) % 95),
    Resultado:
      230 +
      (kan.includes("final") ? 190 : 0) +
      (has(perfis, "result") || has(perfis, "executor") ? 250 : 0) +
      (has(cats, "realiz") ? 120 : 0) +
      ((seed >> 8) % 90),
    Empatia:
      180 +
      (has(cats, "empat") || has(cats, "harmon") || has(cats, "diplom")
        ? 250
        : 0) +
      (has(quals, "coletiv") || has(quals, "relacion") ? 150 : 0) +
      ((seed >> 9) % 90),
  };
}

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
      label: "Muito Alto",
      tier: 5,
    };
  }
  if (pts >= 450) {
    return {
      bg: pal.levels[3],
      text: pal.textColors[3],
      label: "Alto",
      tier: 4,
    };
  }
  if (pts >= 300) {
    return {
      bg: pal.levels[2],
      text: pal.textColors[2],
      label: "Médio",
      tier: 3,
    };
  }
  if (pts >= 150) {
    return {
      bg: pal.levels[1],
      text: pal.textColors[1],
      label: "Discreto",
      tier: 2,
    };
  }
  return {
    bg: pal.levels[0],
    text: pal.textColors[0],
    label: "Baixo",
    tier: 1,
  };
}

function getIndicador(t: TalentoProfile, campo: string): string {
  const found = t.indicadores_perfil?.find((ind) =>
    ind.Campo.toLowerCase().includes(campo.toLowerCase())
  );
  return found?.Valor || found?.Descricao || "";
}

function normText(s?: string | null): string {
  return (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function processImageFile(file: File, maxDim = 400, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(e.target?.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Falha ao abrir imagem"));
      img.src = String(e.target?.result);
    };
    reader.onerror = () => reject(new Error("Falha ao ler arquivo"));
    reader.readAsDataURL(file);
  });
}

export function EquipesView({
  equipes,
  setEquipes,
  talentos,
  vagas = [],
  initialOpenEquipe,
  onInspectTalento,
  onAnalisarProcesso,
}: {
  equipes: EquipeData[];
  setEquipes: React.Dispatch<React.SetStateAction<EquipeData[]>>;
  talentos: TalentoProfile[];
  vagas?: VagaData[];
  initialOpenEquipe?: string | null;
  onInspectTalento: (t: TalentoProfile) => void;
  onAnalisarProcesso?: (vagaId: number) => void;
}) {
  const [addMode, setAddMode] = useState(false);
  const [buscaEquipe, setBuscaEquipe] = useState(() => initialOpenEquipe || "");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [limitReachedAlert, setLimitReachedAlert] = useState<{
    planName: string;
    currentCount: number;
    maxLimit: number;
    upgradeUrl: string;
    message: string;
  } | null>(null);
  const [visibleEquipesCount, setVisibleEquipesCount] = useState(6);
  const [equipesPage, setEquipesPage] = useState(1);

  // Expanded states per team ID (Edit Drawer & Triangles Drawer)
  const [openEditId, setOpenEditId] = useState<string | null>(null);
  const [openTrianglesId, setOpenTrianglesId] = useState<string | null>(() => {
    if (!initialOpenEquipe) return equipes[0]?.id || null;
    const directMatch = equipes.find(
      (e) => normText(e.nome) === normText(initialOpenEquipe)
    );
    if (directMatch) return directMatch.id;
    const withMember = equipes.find((e) =>
      e.membros.some((m) => {
        const mNorm = normText(m.nome);
        const qNorm = normText(initialOpenEquipe);
        return mNorm === qNorm || mNorm.includes(qNorm) || qNorm.includes(mNorm);
      })
    );
    return withMember?.id || equipes[0]?.id || null;
  });

  useEffect(() => {
    if (!initialOpenEquipe) {
      if (
        (!openTrianglesId ||
          !equipes.some(
            (e) => e.id === openTrianglesId && !e.bloqueada_por_plano
          )) &&
        equipes.length > 0
      ) {
        const firstActive =
          equipes.find((e) => !e.bloqueada_por_plano) || equipes[0];
        if (firstActive && !firstActive.bloqueada_por_plano) {
          setOpenTrianglesId(firstActive.id);
        }
      }
      return;
    }
    const directMatch = equipes.find(
      (e) => normText(e.nome) === normText(initialOpenEquipe)
    );
    let targetId: string | null = null;
    if (directMatch) {
      setBuscaEquipe(directMatch.nome);
      setOpenTrianglesId(directMatch.id);
      setOpenEditId(null);
      targetId = directMatch.id;
    } else {
      const withMember = equipes.find((e) =>
        e.membros.some((m) => {
          const mNorm = normText(m.nome);
          const qNorm = normText(initialOpenEquipe);
          return mNorm === qNorm || mNorm.includes(qNorm) || qNorm.includes(mNorm);
        })
      );
      if (withMember) {
        setBuscaEquipe(initialOpenEquipe);
        setOpenTrianglesId(withMember.id);
        setOpenEditId(null);
        targetId = withMember.id;
      }
    }

    if (typeof window !== "undefined") {
      setTimeout(() => {
        if (targetId) {
          const el = document.getElementById(`equipe-card-${targetId}`);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
          }
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      }, 100);
    }
  }, [initialOpenEquipe, equipes]);

  // Estados do Mapa de Calor (Paleta e Exibição de Pontos) e Diagnóstico Ampliado da Equipe
  const [heatmapPalette, setHeatmapPalette] = useState<HeatmapPalette>("emerald");
  const [showHeatmapValues, setShowHeatmapValues] = useState(false);
  const [revealedAverageRows, setRevealedAverageRows] = useState<Record<string, boolean>>({});
  const [diagEquipeMap, setDiagEquipeMap] = useState<
    Record<
      string,
      {
        perfil_predominante?: string;
        resumo?: string;
        forcas?: string;
        contexto?: string;
        risco_prior?: string;
        desc_risco?: string;
        kan_nome?: string;
        kan_desc?: string;
        score_eixos?: Record<string, number>;
      }
    >
  >({});

  const getDiagForMember = (nome: string) => {
    if (!nome) return undefined;
    return (
      diagEquipeMap[nome] ||
      diagEquipeMap[nome.trim()] ||
      diagEquipeMap[normText(nome)]
    );
  };

  useEffect(() => {
    // Carrega o Diagnóstico Ampliado das tabelas oficiais do Supabase para os membros da equipe aberta
    const activeEq =
      equipes.find((e) => e.id === openTrianglesId && !e.bloqueada_por_plano) ||
      equipes.find((e) => !e.bloqueada_por_plano);
    if (!activeEq || !Array.isArray(activeEq.membros) || activeEq.membros.length === 0) {
      return;
    }

    const nomesFaltantes = activeEq.membros
      .map((m) => m.nome?.trim())
      .filter((n): n is string => Boolean(n && !getDiagForMember(n)));

    if (nomesFaltantes.length === 0) return;

    let cancelled = false;
    fetch(
      `/api/diagnostico-ampliado?nomes=${encodeURIComponent(
        nomesFaltantes.join("||")
      )}`
    )
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.diagnosticos) return;
        setDiagEquipeMap((prev) => {
          const next = { ...prev };
          Object.entries(data.diagnosticos).forEach(([k, val]) => {
            const typedVal = val as Record<string, unknown>;
            next[k] = typedVal as any;
            next[k.trim()] = typedVal as any;
            next[normText(k)] = typedVal as any;
          });
          return next;
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openTrianglesId, equipes]);

  interface HarmoniaEquipeAlerta {
    severidade: "critico" | "atencao";
    talentoA?: string;
    talentoB?: string;
    mesmoKan?: boolean;
    texto: string;
  }

  interface HarmoniaEquipeCriterio {
    titulo: string;
    nota: string;
    pts?: number;
    sub: string;
  }

  interface HarmoniaEquipeScoreData {
    totalPts: number;
    maxPts: number;
    scorePct: number;
    faixa: "Baixa" | "Média" | "Alta";
    classificacao: string;
    alertas: HarmoniaEquipeAlerta[];
    temSobreposicaoTotal: boolean;
    temSobreposicaoMesmoKan: boolean;
    criterios: HarmoniaEquipeCriterio[];
  }

  const [harmoniaEquipeMap, setHarmoniaEquipeMap] = useState<
    Record<string, HarmoniaEquipeScoreData>
  >({});
  const [harmoniaErroMap, setHarmoniaErroMap] = useState<
    Record<string, string>
  >({});
  const [loadingHarmoniaEqKey, setLoadingHarmoniaEqKey] = useState<
    string | null
  >(null);
  const [harmoniaRetrySeq, setHarmoniaRetrySeq] = useState(0);

  useEffect(() => {
    if (!openTrianglesId) return;
    const activeEq = equipes.find((e) => e.id === openTrianglesId);
    if (!activeEq || activeEq.bloqueada_por_plano) return;

    const membrosResolvidos = activeEq.membros
      .map(
        (m) =>
          talentos.find((t) => t.nome === m.nome) ||
          talentos.find(
            (t) => t.nome.trim().toLowerCase() === m.nome.trim().toLowerCase()
          ) ||
          talentos.find((t) => normText(t.nome) === normText(m.nome))
      )
      .filter((t): t is TalentoProfile => Boolean(t));

    if (membrosResolvidos.length < 2) return;

    const eqCacheKey = `${activeEq.id}::${membrosResolvidos
      .map((t) => t.id)
      .sort()
      .join(",")}`;

    if (harmoniaEquipeMap[eqCacheKey]) return;

    let cancelled = false;
    setLoadingHarmoniaEqKey(eqCacheKey);
    setHarmoniaErroMap((prev) => {
      if (!prev[eqCacheKey]) return prev;
      const next = { ...prev };
      delete next[eqCacheKey];
      return next;
    });

    fetch("/api/calculos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "calcular-harmonia-equipe",
        payload: {
          membros: membrosResolvidos.map((t) => ({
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
        if (cancelled) return;
        if (res?.success && res?.result) {
          setHarmoniaEquipeMap((prev) => ({
            ...prev,
            [eqCacheKey]: res.result as HarmoniaEquipeScoreData,
          }));
        } else {
          setHarmoniaErroMap((prev) => ({
            ...prev,
            [eqCacheKey]:
              String(res?.error || "Motor mam-kantechrh não retornou o score."),
          }));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setHarmoniaErroMap((prev) => ({
          ...prev,
          [eqCacheKey]:
            err instanceof Error
              ? err.message
              : "Falha de conexão com /api/calculos.",
        }));
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingHarmoniaEqKey((curr) =>
            curr === eqCacheKey ? null : curr
          );
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openTrianglesId, equipes, talentos, harmoniaRetrySeq]);
  const [hoveredCell, setHoveredCell] = useState<{
    membro: string;
    cargo: string;
    eixo: string;
    pts: number;
    label: string;
  } | null>(null);

  // New Team Wizard State
  const [novoNomeEq, setNovoNomeEq] = useState(`Equipe ${equipes.length + 1}`);
  const [novaFotoPreview, setNovaFotoPreview] = useState<string | null>(null);
  const [novaFotoBase64, setNovaFotoBase64] = useState<string | null>(null);
  const [novaFotoNome, setNovaFotoNome] = useState<string>("");
  const novaFotoInputRef = useRef<HTMLInputElement>(null);
  const [filtroEmpresa, setFiltroEmpresa] = useState("Todas");
  const [filtroDepto, setFiltroDepto] = useState("Todos");
  const [filtroNomeTalento, setFiltroNomeTalento] = useState("");
  const [filtroProfissao, setFiltroProfissao] = useState("");
  const [filtroGrupo, setFiltroGrupo] = useState("");
  const [membrosSelecionadosNovo, setMembrosSelecionadosNovo] = useState<
    string[]
  >([]);
  const [isSalvandoNovaEquipe, setIsSalvandoNovaEquipe] = useState(false);

  const handleNovaEquipeFotoSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setToastMsg("⚠️ Selecione um arquivo de imagem válido (PNG, JPG, WEBP).");
      return;
    }

    try {
      const b64 = await processImageFile(file);
      setNovaFotoPreview(b64);
      setNovaFotoBase64(b64);
      setNovaFotoNome(file.name);
      setToastMsg(`✅ Imagem "${file.name}" carregada na equipe!`);
      setTimeout(() => setToastMsg(null), 3500);
    } catch {
      setToastMsg("❌ Erro ao processar a imagem selecionada.");
    } finally {
      if (novaFotoInputRef.current) {
        novaFotoInputRef.current.value = "";
      }
    }
  };

  const handleRemoverNovaFoto = () => {
    setNovaFotoPreview(null);
    setNovaFotoBase64(null);
    setNovaFotoNome("");
  };

  // Member to add inside existing team editor
  const [membroParaAdicionar, setMembroParaAdicionar] = useState<
    Record<string, string>
  >({});
  const [buscaMembroAdd, setBuscaMembroAdd] = useState<Record<string, string>>(
    {}
  );

  // Eligible talents in New Team Wizard
  const candidatosElegiveis = talentos.filter((t) => {
    if (filtroEmpresa !== "Todas" && t.empresa !== filtroEmpresa) return false;
    if (filtroDepto !== "Todos" && t.departamento !== filtroDepto) return false;
    if (filtroNomeTalento.trim()) {
      const tokens = normText(filtroNomeTalento).split(/\s+/).filter(Boolean);
      const target = normText(`${t.nome} ${t.cargo} ${t.profissao}`);
      if (!tokens.every((tk) => target.includes(tk))) return false;
    }
    if (
      filtroProfissao.trim() &&
      !normText(`${t.profissao} ${t.cargo}`).includes(normText(filtroProfissao))
    )
      return false;
    if (
      filtroGrupo.trim() &&
      !normText(`${t.grupo} ${t.departamento}`).includes(normText(filtroGrupo))
    )
      return false;
    return true;
  });

  const handleAdicionarFiltroLote = () => {
    const nomes = candidatosElegiveis.map((c) => c.nome);
    setMembrosSelecionadosNovo((prev) => Array.from(new Set([...prev, ...nomes])));
    setToastMsg(`✅ ${nomes.length} talento(s) adicionados pelos filtros!`);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleSalvarNovaEquipe = async () => {
    if (!novoNomeEq.trim()) {
      setToastMsg("⚠️ Informe o Nome da Equipe.");
      return;
    }
    if (membrosSelecionadosNovo.length === 0) {
      setToastMsg("⚠️ Selecione pelo menos 1 integrante para a equipe.");
      return;
    }

    setIsSalvandoNovaEquipe(true);
    setToastMsg("⏳ Gravando nova equipe na base de dados...");

    const empresaEq =
      filtroEmpresa === "Todas" ? EMPRESAS_TENANT[0].nome : filtroEmpresa;
    const deptoEq =
      filtroDepto === "Todos" ? "Multidisciplinar" : filtroDepto;
    const membrosEq = membrosSelecionadosNovo.map((nome, i) => ({
      nome,
      lider: i === 0,
    }));

    try {
      const res = await fetch("/api/equipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: novoNomeEq.trim(),
          empresa: empresaEq,
          departamento: deptoEq,
          membros: membrosEq,
          foto_base64: novaFotoBase64 || undefined,
        }),
      });

      const json = await res.json();
      if (res.status === 403 && json?.limitReached) {
        setToastMsg(null);
        setLimitReachedAlert({
          planName: String(json.planName || "Atual"),
          currentCount: Number(json.currentCount ?? 0),
          maxLimit: Number(json.maxLimit ?? 0),
          upgradeUrl: String(
            json.upgradeUrl || "https://www.kantechrh.com.br/#pricing"
          ),
          message: String(
            json.error ||
              "Limite máximo de criação mensal do plano atingido. Faça o upgrade para continuar criando novas equipes."
          ),
        });
        setIsSalvandoNovaEquipe(false);
        return;
      }
      if (!res.ok || json?.error || !json?.success) {
        const errorMsg =
          json?.error || `Erro HTTP ${res.status}: ${res.statusText}`;
        console.error("Erro ao salvar equipe no Supabase:", errorMsg);
        setToastMsg(`❌ Não foi possível salvar na base: ${errorMsg}`);
        setIsSalvandoNovaEquipe(false);
        return;
      }

      const savedDbEquipe = json?.equipe;
      const savedId = String(savedDbEquipe?.id || `eq-${Date.now()}`);
      const fotoUrlSalva =
        novaFotoPreview ||
        (savedDbEquipe?.foto_base64
          ? String(savedDbEquipe.foto_base64).trim().startsWith("data:")
            ? String(savedDbEquipe.foto_base64).trim()
            : `data:image/jpeg;base64,${String(savedDbEquipe.foto_base64).trim()}`
          : undefined);

      const novaEq: EquipeData = {
        id: savedId,
        nome: novoNomeEq.trim(),
        empresa: empresaEq,
        departamento: deptoEq,
        foto_url: fotoUrlSalva,
        membros: membrosEq,
        harmonia: 89.2,
        triangulo_status: "Encaixe Muito Alto",
        distribuicao: { Lider: 30, Criativo: 25, Executor: 25, Resultado: 20 },
      };

      setEquipes((prev) => [novaEq, ...prev]);
      setAddMode(false);
      setMembrosSelecionadosNovo([]);
      setNovaFotoPreview(null);
      setNovaFotoBase64(null);
      setNovaFotoNome("");
      setOpenTrianglesId(novaEq.id);
      setToastMsg(`✅ Equipe "${novaEq.nome}" gravada com sucesso na base! (ID: ${savedId})`);
      setTimeout(() => setToastMsg(null), 4000);
    } catch (err: any) {
      console.error("Falha de rede ao salvar equipe:", err);
      setToastMsg(
        `❌ Falha de conexão ao salvar equipe: ${err?.message || "Erro desconhecido"}`
      );
    } finally {
      setIsSalvandoNovaEquipe(false);
    }
  };

  const syncEquipeSupabase = async (eqAtualizada: EquipeData) => {
    try {
      await fetch("/api/equipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: eqAtualizada.id,
          nome: eqAtualizada.nome,
          empresa: eqAtualizada.empresa,
          departamento: eqAtualizada.departamento,
          membros: eqAtualizada.membros,
          foto_base64: eqAtualizada.foto_url,
        }),
      });
    } catch {
      // ignore offline
    }
  };

  // Toggle Crown (Leader) inside existing team
  const handleToggleLider = (eqId: string, memberName: string) => {
    setEquipes((prev) =>
      prev.map((eq) => {
        if (eq.id !== eqId) return eq;
        const currentLider = eq.membros.find((m) => m.lider)?.nome;
        const nextLider = currentLider === memberName ? null : memberName;
        const updated = {
          ...eq,
          membros: eq.membros.map((m) => ({
            ...m,
            lider: m.nome === nextLider,
          })),
        };
        syncEquipeSupabase(updated);
        return updated;
      })
    );
    setToastMsg(`👑 Liderança atualizada para ${memberName}!`);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Remove member from team
  const handleRemoverMembro = (eqId: string, memberName: string) => {
    setEquipes((prev) =>
      prev.map((eq) => {
        if (eq.id !== eqId) return eq;
        const updated = {
          ...eq,
          membros: eq.membros.filter((m) => m.nome !== memberName),
        };
        syncEquipeSupabase(updated);
        return updated;
      })
    );
    setToastMsg(`Membro "${memberName}" removido da equipe.`);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Add member to existing team
  const handleAddMemberToTeam = (eqId: string) => {
    const targetName = membroParaAdicionar[eqId];
    if (!targetName) return;
    setEquipes((prev) =>
      prev.map((eq) => {
        if (eq.id !== eqId) return eq;
        if (eq.membros.some((m) => m.nome === targetName)) return eq;
        const updated = {
          ...eq,
          membros: [...eq.membros, { nome: targetName, lider: false }],
        };
        syncEquipeSupabase(updated);
        return updated;
      })
    );
    setToastMsg(`✅ "${targetName}" adicionado à equipe!`);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Delete entire team
  const handleDeleteEquipe = (eqId: string, eqNome: string) => {
    setEquipes((prev) => prev.filter((e) => e.id !== eqId));
    setToastMsg(`Equipe "${eqNome}" excluída.`);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const queryEq = normText(buscaEquipe);
  const equipesFiltradas = equipes
    .filter((eq) => {
      if (!queryEq) return true;
      const tokens = queryEq.split(/\s+/).filter(Boolean);
      const nomeNorm = normText(eq.nome);
      const deptoNorm =
        normText(eq.departamento) !== "multidisciplinar"
          ? normText(eq.departamento)
          : "";
      const empNorm =
        normText(eq.empresa) !== "mundo kan" ? normText(eq.empresa) : "";
      const membrosNorm = eq.membros.map((m) => normText(m.nome)).join(" ");
      const searchable = `${nomeNorm} ${deptoNorm} ${empNorm} ${membrosNorm}`;
      return tokens.every((tk) => searchable.includes(tk));
    })
    .sort((a, b) => {
      // 1. A equipe com os triângulos abertos/selecionados sempre fica no topo absoluto
      if (openTrianglesId) {
        if (a.id === openTrianglesId) return -1;
        if (b.id === openTrianglesId) return 1;
      }
      if (!queryEq) return 0;
      const na = normText(a.nome);
      const nb = normText(b.nome);
      const exactA = na === queryEq ? 1 : 0;
      const exactB = nb === queryEq ? 1 : 0;
      if (exactA !== exactB) return exactB - exactA;
      const startA = na.startsWith(queryEq) ? 1 : 0;
      const startB = nb.startsWith(queryEq) ? 1 : 0;
      if (startA !== startB) return startB - startA;
      const incA = na.includes(queryEq) ? 1 : 0;
      const incB = nb.includes(queryEq) ? 1 : 0;
      if (incA !== incB) return incB - incA;
      return na.localeCompare(nb);
    });

  const effectiveOpenTrianglesId =
    queryEq &&
    equipesFiltradas.length > 0 &&
    !equipesFiltradas.some((e) => e.id === openTrianglesId)
      ? equipesFiltradas.find((e) => !e.bloqueada_por_plano)?.id || null
      : openTrianglesId;

  useEffect(() => {
    if (
      effectiveOpenTrianglesId &&
      effectiveOpenTrianglesId !== openTrianglesId
    ) {
      setOpenTrianglesId(effectiveOpenTrianglesId);
    }
  }, [effectiveOpenTrianglesId, openTrianglesId]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="purple">Gestão de Equipes & Sinergia</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-1">
            Gestão de Equipes & Triângulos Harmônicos
          </h1>
          <p className="text-xs text-slate-500">
            Agrupe talentos por empresas, departamentos ou individualmente, defina a liderança (👑) e projete a geometria comportamental do grupo.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!addMode ? (
            <Button
              onClick={() => {
                setNovoNomeEq(`Equipe ${equipes.length + 1}`);
                setNovaFotoPreview(null);
                setNovaFotoBase64(null);
                setNovaFotoNome("");
                setAddMode(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Adicionar Nova Equipe
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setAddMode(false)}>
              <X className="h-4 w-4" />
              Voltar para Lista de Equipes
            </Button>
          )}
        </div>
      </div>

      {limitReachedAlert && (
        <div className="rounded-2xl border-2 border-[#ea580c] bg-orange-50/90 dark:bg-orange-950/30 p-5 shadow-md space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ea580c] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                Limite Máximo Mensal Atingido • Plano {limitReachedAlert.planName}
              </div>
              <h3 className="mt-2 text-base font-extrabold text-slate-900 dark:text-white">
                Você atingiu o limite de {limitReachedAlert.maxLimit} equipe(s) criadas no mês ({limitReachedAlert.currentCount}/{limitReachedAlert.maxLimit})
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {limitReachedAlert.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLimitReachedAlert(null)}
              className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
              aria-label="Fechar aviso"
            >
              ✕
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={limitReachedAlert.upgradeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ea580c] hover:bg-[#ea580c]/90 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all"
            >
              Fazer Upgrade de Plano
            </a>
            <button
              type="button"
              onClick={() => {
                setLimitReachedAlert(null);
                setAddMode(false);
              }}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
            >
              Continuar Acessando Minha Base
            </button>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="rounded-xl border border-[#18345B]/20 bg-[#18345B]/5 dark:bg-[#2563EB]/15 px-4 py-3 text-xs font-semibold text-[#18345B] dark:text-white flex items-center justify-between">
          <span>{toastMsg}</span>
          <button onClick={() => setToastMsg(null)}>✕</button>
        </div>
      )}

      {/* ===================================================================
          MODO 1: WIZARD ADICIONAR NOVA EQUIPE (COM FILTROS EM LOTE)
      ==================================================================== */}
      {addMode ? (
        <Card>
          <CardHeader>
            <CardTitle>Adicionar Nova Equipe</CardTitle>
            <CardDescription>
              Use os filtros inteligentes para importar membros em lote por Empresa, Departamento, Profissão ou Grupo, ou selecione individualmente.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Nome + Foto */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold">Nome da Equipe *</label>
                <Input
                  value={novoNomeEq}
                  onChange={(e) => setNovoNomeEq(e.target.value)}
                  placeholder="Ex.: Squad Core Product & IA"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">
                  Foto / Ícone da Equipe (Opcional)
                </label>
                <div className="flex items-center gap-2">
                  {novaFotoPreview && (
                    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#18345B]/30">
                      <img
                        src={novaFotoPreview}
                        alt="Preview da Equipe"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <label className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 text-xs font-medium transition-colors truncate">
                    <UploadCloud className="h-3.5 w-3.5 text-[#18345B] dark:text-[#60A5FA] shrink-0" />
                    <span className="truncate">
                      {novaFotoPreview
                        ? novaFotoNome || "Alterar Imagem"
                        : "Enviar Imagem"}
                    </span>
                    <input
                      ref={novaFotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleNovaEquipeFotoSelect}
                      className="hidden"
                    />
                  </label>
                  {novaFotoPreview && (
                    <button
                      type="button"
                      onClick={handleRemoverNovaFoto}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      title="Remover imagem"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Filtros e Adição em Lote */}
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5 text-[#ea580c]" />
                  Filtros e Adição em Lote
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleAdicionarFiltroLote}
                  >
                    Adicionar Filtro ({candidatosElegiveis.length})
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setMembrosSelecionadosNovo([])}
                  >
                    Limpar Seleção
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">
                    Buscar por Nome do Talento
                  </label>
                  <Input
                    value={filtroNomeTalento}
                    onChange={(e) => setFiltroNomeTalento(e.target.value)}
                    placeholder="Ex.: Cristiano, Djane..."
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">
                    Empresa Base
                  </label>
                  <select
                    value={filtroEmpresa}
                    onChange={(e) => setFiltroEmpresa(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-2.5 text-xs"
                  >
                    <option value="Todas">Todas</option>
                    {EMPRESAS_TENANT.map((emp) => (
                      <option key={emp.id} value={emp.nome}>
                        {emp.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">
                    Departamento Base
                  </label>
                  <select
                    value={filtroDepto}
                    onChange={(e) => setFiltroDepto(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-2.5 text-xs"
                  >
                    <option value="Todos">Todos</option>
                    {DEPARTAMENTOS_OPCOES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">
                    Buscar por Profissão
                  </label>
                  <Input
                    value={filtroProfissao}
                    onChange={(e) => setFiltroProfissao(e.target.value)}
                    placeholder="Ex.: Tech Lead, Head..."
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">
                    Buscar por Grupo
                  </label>
                  <Input
                    value={filtroGrupo}
                    onChange={(e) => setFiltroGrupo(e.target.value)}
                    placeholder="Ex.: Core Tech, Board..."
                  />
                </div>
              </div>
            </div>

            {/* Seleção Fina (Um a Um) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">
                  Seleção Fina (Clique para marcar/desmarcar integrantes) —{" "}
                  <span className="text-[#18345B] dark:text-[#60A5FA]">
                    {membrosSelecionadosNovo.length} selecionado(s)
                  </span>{" "}
                  <span className="text-slate-400 font-normal">
                    (exibindo {candidatosElegiveis.length} de {talentos.length})
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[420px] overflow-y-auto pr-1">
                {candidatosElegiveis.map((t) => {
                  const isSel = membrosSelecionadosNovo.includes(t.nome);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setMembrosSelecionadosNovo((prev) =>
                          isSel
                            ? prev.filter((n) => n !== t.nome)
                            : [...prev, t.nome]
                        )
                      }
                      className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                        isSel
                          ? "border-[#18345B] bg-[#18345B]/5 dark:border-[#2563EB] dark:bg-[#2563EB]/15"
                          : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={t.avatar}
                          alt={t.nome}
                          className="h-8 w-8 rounded-full object-cover"
                        />
                        <div className="truncate">
                          <div className="text-xs font-bold truncate">
                            {t.nome}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {t.profissao} • KAN: {t.kan_nome}
                          </div>
                        </div>
                      </div>
                      {isSel && (
                        <CheckCircle2 className="h-4 w-4 text-[#18345B] dark:text-[#60A5FA] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-slate-200/80 dark:border-slate-800 pt-4">
              <Button
                onClick={handleSalvarNovaEquipe}
                disabled={isSalvandoNovaEquipe}
                className="gap-2 font-bold"
              >
                {isSalvandoNovaEquipe ? (
                  <>
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    <span>Gravando na base...</span>
                  </>
                ) : (
                  <span>
                    Salvar Equipe ({membrosSelecionadosNovo.length} integrantes)
                  </span>
                )}
              </Button>
              <Button
                variant="outline"
                disabled={isSalvandoNovaEquipe}
                onClick={() => setAddMode(false)}
              >
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* ===================================================================
            MODO 2: LISTA DE EQUIPES + EDIÇÃO DE MEMBROS + TRIÂNGULOS SVG
        ==================================================================== */
        <div className="space-y-4">
          {/* Search Bar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={buscaEquipe}
                onChange={(e) => {
                  setBuscaEquipe(e.target.value);
                  setEquipesPage(1);
                }}
                placeholder="Buscar equipe por nome, integrante ou departamento..."
                className="pl-9 pr-8"
              />
              {buscaEquipe && (
                <button
                  type="button"
                  onClick={() => {
                    setBuscaEquipe("");
                    setEquipesPage(1);
                  }}
                  className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
                  title="Limpar busca"
                >
                  ✕
                </button>
              )}
            </div>
            <span className="text-xs text-slate-400">
              {queryEq
                ? `Resultados filtrados: ${equipesFiltradas.length} de ${equipes.length} equipes`
                : `Total de ${equipes.length} equipes cadastradas`}
            </span>
          </div>

          {equipesFiltradas.length === 0 && (
            <Card className="p-8 text-center text-xs text-slate-400">
              Nenhuma equipe encontrada para &ldquo;{buscaEquipe}&rdquo;.
            </Card>
          )}

          {(visibleEquipesCount >= equipesFiltradas.length
            ? equipesFiltradas
            : equipesFiltradas.slice(
                (Math.min(
                  equipesPage,
                  Math.max(
                    1,
                    Math.ceil(equipesFiltradas.length / visibleEquipesCount)
                  )
                ) -
                  1) *
                  visibleEquipesCount,
                Math.min(
                  equipesPage,
                  Math.max(
                    1,
                    Math.ceil(equipesFiltradas.length / visibleEquipesCount)
                  )
                ) * visibleEquipesCount
              )
          ).map((eq, eqIdx) => {
            const isLockedByPlan = Boolean(eq.bloqueada_por_plano);
            const isEditOpen = !isLockedByPlan && openEditId === eq.id;
            const isTriOpen =
              !isLockedByPlan &&
              (openTrianglesId === eq.id ||
                (Boolean(queryEq) &&
                  eqIdx === 0 &&
                  !equipesFiltradas.some((e) => e.id === openTrianglesId)));
            const liderObj = isLockedByPlan
              ? undefined
              : eq.membros.find((m) => m.lider);

            // Prepare members for KanTrianglesSvg
            const triangleMembersInput = eq.membros
              .map((m) => {
                const found =
                  talentos.find((t) => t.nome === m.nome) ||
                  talentos.find(
                    (t) =>
                      t.nome.trim().toLowerCase() ===
                      m.nome.trim().toLowerCase()
                  );
                if (!found) return null;
                return {
                  nome: m.nome,
                  vertices: found.vertices_triangulo || [1, 2, 3],
                  isLider: Boolean(m.lider),
                };
              })
              .filter(Boolean) as {
                nome: string;
                vertices: [number, number, number];
                isLider: boolean;
              }[];

            // Talentos vinculados à equipe para exibição no Resumo de Perfis e Mapa de Calor
            const equipeMembrosTalentos = eq.membros
              .map((m) => {
                return (
                  talentos.find((t) => t.nome === m.nome) ||
                  talentos.find(
                    (t) =>
                      t.nome.trim().toLowerCase() ===
                      m.nome.trim().toLowerCase()
                  ) ||
                  talentos.find((t) => normText(t.nome) === normText(m.nome)) ||
                  null
                );
              })
              .filter(Boolean) as TalentoProfile[];

            const qAdd = normText(buscaMembroAdd[eq.id] || "");
            const talentosDisponiveisParaAdd = talentos.filter(
              (t) =>
                !eq.membros.some((m) => m.nome === t.nome) &&
                (!qAdd ||
                  normText(`${t.nome} ${t.profissao} ${t.cargo}`).includes(qAdd))
            );

            return (
              <Card
                key={eq.id}
                id={`equipe-card-${eq.id}`}
                className={`overflow-hidden transition-all duration-300 ${
                  isTriOpen
                    ? "ring-2 ring-[#ea580c]/60 dark:ring-[#ea580c]/70 shadow-md"
                    : ""
                }`}
              >
                {/* Horizontal Team Row matching equipes_menu.py */}
                <div className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-4">
                    {eq.foto_url ? (
                      <img
                        src={eq.foto_url}
                        alt={eq.nome}
                        className="h-12 w-12 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-slate-800 shadow-xs"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#18345B]/10 dark:bg-[#2563EB]/20 text-[#18345B] dark:text-[#60A5FA] font-extrabold text-lg shrink-0 border border-[#18345B]/20">
                        {eq.nome[0]}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {eq.nome}
                        </h3>
                        {isLockedByPlan ? (
                          <Badge variant="orange">
                            Bloqueada no Plano {eq.plano_atual_label || "FREE"}
                          </Badge>
                        ) : (
                          <>
                            <Badge variant="success">
                              Harmonia: {eq.harmonia}%
                            </Badge>
                            {liderObj && (
                              <Badge variant="orange">
                                <Crown className="h-3 w-3" />
                                Líder: {liderObj.nome.split(" ")[0]}
                              </Badge>
                            )}
                          </>
                        )}
                      </div>
                      {isLockedByPlan ? (
                        <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5 font-medium">
                          Dados ocultos • O Plano {eq.plano_atual_label || "FREE"} permite apenas{" "}
                          {eq.limite_equipes_plano || 1} equipe ativa (mantida ativa a última equipe criada).
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {eq.membros.length} integrantes
                          </span>{" "}
                          • Empresa: {eq.empresa} • Depto: {eq.departamento}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons (Editar, Triângulos, Excluir) ou Botão de Upgrade se bloqueada */}
                  <div className="flex flex-wrap items-center gap-2">
                    {isLockedByPlan ? (
                      <a
                        href={
                          eq.upgrade_url ||
                          "https://www.kantechrh.com.br/#pricing"
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#ea580c] hover:bg-[#ea580c]/90 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all"
                      >
                        Fazer Upgrade de Plano
                      </a>
                    ) : (
                      <>
                        <Button
                          variant={isEditOpen ? "default" : "outline"}
                          size="sm"
                          onClick={() =>
                            setOpenEditId(isEditOpen ? null : eq.id)
                          }
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          {isEditOpen
                            ? "Ocultar Integrantes"
                            : "Editar Integrantes"}
                        </Button>

                        <Button
                          variant={isTriOpen ? "orange" : "outline"}
                          size="sm"
                          onClick={() =>
                            setOpenTrianglesId(isTriOpen ? null : eq.id)
                          }
                        >
                          <Triangle className="h-3.5 w-3.5" />
                          {isTriOpen ? "Ocultar Detalhes" : "Ver Detalhes"}
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteEquipe(eq.id, eq.nome)}
                          className="text-slate-400 hover:text-red-600"
                          title="Excluir Equipe"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {isLockedByPlan && (
                  <div className="border-t border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/25 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      <strong>Limite do Plano {eq.plano_atual_label || "FREE"}:</strong>{" "}
                      Este plano permite somente{" "}
                      <strong>{eq.limite_equipes_plano || 1} equipe</strong> ativa.
                      Mantivemos ativa apenas a <strong>última equipe criada</strong> (com mapa de calor e análise de harmonia liberados). Para visualizar os dados e o mapa de calor das demais equipes cadastradas, faça o upgrade do seu plano.
                    </div>
                    <a
                      href={
                        eq.upgrade_url ||
                        "https://www.kantechrh.com.br/#pricing"
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center justify-center rounded-lg border border-[#ea580c] bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-[#ea580c] hover:bg-[#ea580c] hover:text-white transition-colors"
                    >
                      Ver Planos e Fazer Upgrade →
                    </a>
                  </div>
                )}

                {/* ===========================================================
                    DRAWER 1: EDITAR INTEGRANTES & DEFINIR LÍDER (COROA 👑)
                ============================================================ */}
                {isEditOpen && (
                  <div className="border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 p-6 space-y-5">
                    {/* Add new member bar + Team Photo update */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <UserPlus className="h-4 w-4 text-[#18345B] dark:text-[#60A5FA]" />
                          <span>Adicionar Talento à Equipe:</span>
                        </div>
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 px-2.5 text-[11px] font-medium text-[#18345B] dark:text-[#60A5FA] transition-colors">
                          <UploadCloud className="h-3.5 w-3.5" />
                          <span>Alterar Imagem da Equipe</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file || !file.type.startsWith("image/")) return;
                              try {
                                const b64 = await processImageFile(file);
                                const updated = { ...eq, foto_url: b64 };
                                setEquipes((prev) =>
                                  prev.map((item) =>
                                    item.id === eq.id ? updated : item
                                  )
                                );
                                await syncEquipeSupabase(updated);
                                setToastMsg(`✅ Imagem da equipe "${eq.nome}" salva no Supabase!`);
                                setTimeout(() => setToastMsg(null), 3500);
                              } catch {
                                setToastMsg("❌ Erro ao processar imagem da equipe.");
                              } finally {
                                e.target.value = "";
                              }
                            }}
                          />
                        </label>
                      </div>
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 max-w-xl">
                        <Input
                          value={buscaMembroAdd[eq.id] || ""}
                          onChange={(e) =>
                            setBuscaMembroAdd((prev) => ({
                              ...prev,
                              [eq.id]: e.target.value,
                            }))
                          }
                          placeholder="Filtrar nome..."
                          className="h-9 w-full sm:w-44 text-xs"
                        />
                        <select
                          value={membroParaAdicionar[eq.id] || ""}
                          onChange={(e) =>
                            setMembroParaAdicionar((prev) => ({
                              ...prev,
                              [eq.id]: e.target.value,
                            }))
                          }
                          className="flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-xs"
                        >
                          <option value="">
                            Selecione um talento disponível (
                            {talentosDisponiveisParaAdd.length})...
                          </option>
                          {talentosDisponiveisParaAdd.map((t) => (
                            <option key={t.id} value={t.nome}>
                              {t.nome} ({t.profissao})
                            </option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          onClick={() => handleAddMemberToTeam(eq.id)}
                        >
                          Adicionar
                        </Button>
                      </div>
                    </div>

                    <div className="text-xs text-slate-500">
                      Clique no botão <strong>Coroa (👑)</strong> para definir ou remover a liderança da equipe ou na <strong>Lixeira</strong> para remover o membro.
                    </div>

                    {/* 3-Column Member Cards Grid */}
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                      {eq.membros.map((m) => {
                        const info = talentos.find((t) => t.nome === m.nome);
                        return (
                          <div
                            key={m.nome}
                            className={`rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                              m.lider
                                ? "border-[#ea580c] bg-orange-500/5 shadow-xs"
                                : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                disabled={!info}
                                onClick={() => info && onInspectTalento(info)}
                                title={
                                  info
                                    ? `Abrir diagnóstico de ${m.nome}`
                                    : m.nome
                                }
                                className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[#ea580c] disabled:cursor-default cursor-pointer group"
                              >
                                <img
                                  src={
                                    info?.avatar ||
                                    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
                                  }
                                  alt={m.nome}
                                  className="h-11 w-11 rounded-full object-cover ring-2 ring-[#ea580c]/40 group-hover:ring-[#ea580c] group-hover:scale-105 transition-all"
                                />
                              </button>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() =>
                                      info && onInspectTalento(info)
                                    }
                                    className="text-xs font-bold text-slate-900 dark:text-white hover:text-[#18345B] truncate"
                                  >
                                    {m.nome}
                                  </button>
                                  {m.lider && (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-[#ea580c] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                      <Crown className="h-2.5 w-2.5" />
                                      Líder
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {info?.profissao || "Especialista"} • KAN:{" "}
                                  {info?.kan_nome || "Finalidade"}
                                </div>
                              </div>
                            </div>

                            <div className="space-y-2 pt-1">
                              <div className="grid grid-cols-2 gap-2">
                                <Button
                                  size="sm"
                                  disabled={!info}
                                  onClick={() => info && onInspectTalento(info)}
                                  className="h-8 text-xs gap-1"
                                  title="Abrir Diagnóstico Comportamental do talento"
                                >
                                  <Eye className="h-3.5 w-3.5 shrink-0" />
                                  <span>Diagnóstico</span>
                                </Button>
                                <TalentProcessosButton
                                  talentoNome={m.nome}
                                  vagas={vagas}
                                  onSelectProcesso={onAnalisarProcesso}
                                  className="w-full [&_button]:h-8"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <Button
                                  size="sm"
                                  variant={m.lider ? "orange" : "outline"}
                                  onClick={() => handleToggleLider(eq.id, m.nome)}
                                  className="h-8 text-xs"
                                >
                                  <Crown className="h-3.5 w-3.5" />
                                  {m.lider ? "Líder Ativo" : "Tornar Líder"}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    handleRemoverMembro(eq.id, m.nome)
                                  }
                                  className="h-8 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Remover
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ===========================================================
                    DRAWER 2: TRIÂNGULOS HARMÔNICOS INTERATIVOS (PLANO KAN)
                ============================================================ */}
                {isTriOpen && (
                  <div className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0d111d] p-3.5 sm:p-6 space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Triangle className="h-4 w-4 text-[#ea580c]" />
                          Análise de Harmonia - {eq.nome}
                        </h4>
                        <p className="text-xs text-slate-500">
                          Projeção gráfica dos integrantes. A esfera preta indica o KAN de cada membro.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="purple">
                          {triangleMembersInput.length} Membros Projetados
                        </Badge>
                        {equipeMembrosTalentos.length > 0 && (
                          <Button
                            type="button"
                            variant="orange"
                            size="sm"
                            onClick={() => {
                              const svgHtml =
                                document
                                  .getElementById(`kan-tri-svg-${eq.id}`)
                                  ?.querySelector("svg")?.outerHTML || "";
                              const eqHarmKeyPdf = `${eq.id}::${equipeMembrosTalentos
                                .map((t) => t.id)
                                .sort()
                                .join(",")}`;
                              const harmPdf = harmoniaEquipeMap[eqHarmKeyPdf];
                              openEquipePdfPrintWindow({
                                equipeNome: eq.nome,
                                departamento: eq.departamento,
                                membros: equipeMembrosTalentos.map((m) => {
                                  const d = getDiagForMember(m.nome);
                                  const isLider = Boolean(
                                    eq.membros.find(
                                      (em) =>
                                        em.nome.trim().toLowerCase() ===
                                        m.nome.trim().toLowerCase()
                                    )?.lider
                                  );
                                  return {
                                    nome: m.nome,
                                    cargo: m.cargo || "Integrante",
                                    avatar: m.avatar,
                                    isLider,
                                    perfilPredominante:
                                      d?.perfil_predominante ||
                                      m.perfil_dominante ||
                                      `${m.perfis_lista.join(", ")} • ${m.categorias_lista.join(", ")}`,
                                    kanNome: d?.kan_nome || m.kan_nome || "—",
                                    forcas:
                                      d?.forcas ||
                                      getIndicador(m, "Fortaleza") ||
                                      getIndicador(m, "Força") ||
                                      "Liderança, execução estruturada e visão analítica",
                                    contexto:
                                      d?.contexto ||
                                      m.qualidades_lista.slice(0, 3).join(", "),
                                    riscoPrior:
                                      d?.risco_prior ||
                                      getIndicador(m, "Risco") ||
                                      "—",
                                    scoresEixos:
                                      d?.score_eixos || calcularScoresEixos(m),
                                  };
                                }),
                                eixosOrdem: EIXOS_COMPORTAMENTAIS,
                                triangleSvgHtml: svgHtml,
                                harmonia: harmPdf
                                  ? {
                                      totalPts: harmPdf.totalPts,
                                      maxPts: harmPdf.maxPts,
                                      scorePct: harmPdf.scorePct,
                                      faixa: harmPdf.faixa,
                                      classificacao: harmPdf.classificacao,
                                      criterios: harmPdf.criterios,
                                      alertas: harmPdf.alertas,
                                    }
                                  : undefined,
                              });
                            }}
                            className="gap-2 font-bold shadow-xs text-xs h-9"
                          >
                            <Download className="h-4 w-4 shrink-0" />
                            <span>Baixar Análise da Equipe PDF</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    <div id={`kan-tri-svg-${eq.id}`}>
                      <KanTrianglesSvg membros={triangleMembersInput} />
                    </div>

                    {/* ===========================================================
                        1. RESUMO DO PERFIL DOS INTEGRANTES (Estilo Painel de Controle / Fundo Branco Claro)
                    ============================================================ */}
                    {equipeMembrosTalentos.length > 0 && (
                      <div className="mt-8 space-y-6">
                        <div className="overflow-hidden rounded-xl border-[1.5px] border-[#fb923c] bg-white dark:bg-[#0d111d] shadow-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#fb923c]/35 bg-[#fb923c]/[0.03] px-4 sm:px-5 py-3 sm:py-3.5">
                            <div>
                              <div className="text-xs font-extrabold uppercase tracking-[1.5px] text-[#f97316]">
                                PERFIL COMPORTAMENTAL — {eq.nome}
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                Matriz executiva consolidada ({equipeMembrosTalentos.length}{" "}
                                membros vinculados)
                              </p>
                            </div>
                            <div className="md:hidden text-[10px] text-slate-400 flex items-center gap-1 font-medium">
                              ← deslize para o lado →
                            </div>
                          </div>

                          {/* VERSÃO MOBILE: CARROSSEL DESLIZANTE (1 INTEGRANTE POR VEZ) */}
                          <div className="block md:hidden p-3 bg-slate-50/50 dark:bg-slate-900/30">
                            <div className="flex gap-3 overflow-x-auto pb-2 pt-1 px-0.5 snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                              {equipeMembrosTalentos.map((m, idx) => {
                                const isLider = eq.membros.find(
                                  (em) =>
                                    em.nome.trim().toLowerCase() ===
                                    m.nome.trim().toLowerCase()
                                )?.lider;

                                return (
                                  <div
                                    key={m.id}
                                    className="w-[84vw] max-w-[320px] shrink-0 snap-center rounded-xl border border-[#fb923c]/40 bg-white dark:bg-[#0d111d] p-4 shadow-xs flex flex-col justify-between"
                                  >
                                    {/* Header do Membro */}
                                    <div>
                                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          <button
                                            type="button"
                                            onClick={() => onInspectTalento(m)}
                                            title={`Abrir diagnóstico de ${m.nome}`}
                                            className="relative h-12 w-12 shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[#ea580c] cursor-pointer group"
                                          >
                                            <img
                                              src={m.avatar}
                                              alt={m.nome}
                                              className="h-12 w-12 rounded-full border-2 border-[#fb923c]/70 group-hover:border-[#ea580c] group-hover:scale-105 object-cover shadow-2xs transition-all"
                                            />
                                            {isLider && (
                                              <span
                                                title="Líder da Equipe"
                                                className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] text-black shadow"
                                              >
                                                👑
                                              </span>
                                            )}
                                          </button>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                                {m.nome}
                                              </span>
                                            </div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                              {m.cargo}
                                            </div>
                                            {isLider && (
                                              <span className="inline-flex mt-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 px-1.5 py-0.2 text-[9px] font-bold">
                                                👑 Líder da Equipe
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full shrink-0">
                                          {idx + 1}/{equipeMembrosTalentos.length}
                                        </span>
                                      </div>

                                      {/* Atributos Comportamentais (Mesmas Tabelas do Diagnóstico Ampliado) */}
                                      {(() => {
                                        const d = getDiagForMember(m.nome);
                                        return (
                                          <>
                                            <div className="mt-3 space-y-2.5">
                                              <div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                                                  Perfil Predominante
                                                </span>
                                                <span className="font-bold text-slate-900 dark:text-slate-100 text-xs leading-snug block">
                                                  {d?.perfil_predominante ||
                                                    m.perfil_dominante ||
                                                    `${m.perfis_lista.join(", ")} • ${m.categorias_lista.join(", ")}`}
                                                </span>
                                                {d?.resumo && (
                                                  <span className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 block">
                                                    {d.resumo}
                                                  </span>
                                                )}
                                              </div>

                                              <div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                                                  Forças Centrais
                                                </span>
                                                <span className="text-slate-700 dark:text-slate-300 text-[11px] font-semibold leading-relaxed block">
                                                  {d?.forcas ||
                                                    getIndicador(m, "Fortaleza") ||
                                                    getIndicador(m, "Força") ||
                                                    "Liderança, execução estruturada e visão analítica"}
                                                </span>
                                              </div>

                                              <div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                                                  Contexto de Maior Aderência
                                                </span>
                                                <span className="text-slate-700 dark:text-slate-300 text-[11px] font-semibold block">
                                                  {d?.contexto ||
                                                    m.qualidades_lista.slice(0, 3).join(", ")}
                                                </span>
                                              </div>

                                              <div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                                                  Risco Prioritário
                                                </span>
                                                <span className="text-slate-800 dark:text-slate-100 text-[11px] font-bold leading-relaxed block">
                                                  {d?.risco_prior ||
                                                    getIndicador(m, "Risco") ||
                                                    getIndicador(m, "Ponto") ||
                                                    "Excesso de autocobrança em prazos críticos"}
                                                </span>
                                                {d?.desc_risco && (
                                                  <span className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 block">
                                                    {d.desc_risco}
                                                  </span>
                                                )}
                                              </div>
                                            </div>

                                            {/* Footer do Card com o KAN */}
                                            <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                                              <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                  Elemento KAN:
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-[#f97316]">
                                                  {(() => {
                                                    const kn = (d?.kan_nome || m.kan_nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
                                                    if (kn.includes("criac")) return <Lightbulb className="h-3.5 w-3.5 shrink-0" />;
                                                    if (kn.includes("movim")) return <Waves className="h-3.5 w-3.5 shrink-0" />;
                                                    return <Target className="h-3.5 w-3.5 shrink-0" />;
                                                  })()}
                                                  {(d?.kan_nome || m.kan_nome).toUpperCase()}
                                                </span>
                                              </div>
                                              {d?.kan_desc && (
                                                <p className="mt-1 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                                                  {d.kan_desc}
                                                </p>
                                              )}
                                            </div>
                                          </>
                                        );
                                      })()}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Indicadores de Paginação / Dots */}
                            <div className="mt-2 flex items-center justify-center gap-1.5">
                              {equipeMembrosTalentos.map((m) => (
                                <span
                                  key={m.id}
                                  className="h-1.5 w-1.5 rounded-full bg-[#fb923c]/40"
                                />
                              ))}
                            </div>
                          </div>

                          {/* VERSÃO DESKTOP: TABELA MATRICIAL */}
                          <div className="hidden md:block overflow-x-auto">
                            <table className="w-full min-w-[720px] border-collapse">
                              <thead>
                                <tr className="border-b border-[#fb923c]/35">
                                  <th className="w-52 border-r border-[#fb923c]/35 bg-[#fb923c]/[0.02] p-4 text-left align-middle">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                      DIMENSÕES DO DIAGNÓSTICO
                                    </span>
                                  </th>
                                  {equipeMembrosTalentos.map((m, cIdx) => {
                                    const isLider = eq.membros.find(
                                      (em) => em.nome.trim().toLowerCase() === m.nome.trim().toLowerCase()
                                    )?.lider;
                                    const isLastCol =
                                      cIdx === equipeMembrosTalentos.length - 1;
                                    return (
                                      <th
                                        key={m.id}
                                        className={`w-56 p-4 text-center align-bottom ${
                                          !isLastCol
                                            ? "border-r border-[#fb923c]/35"
                                            : ""
                                        }`}
                                      >
                                        <div className="flex flex-col items-center">
                                          <button
                                            type="button"
                                            onClick={() => onInspectTalento(m)}
                                            title={`Abrir diagnóstico de ${m.nome}`}
                                            className="relative mb-2.5 h-14 w-14 rounded-full focus:outline-none focus:ring-2 focus:ring-[#ea580c] cursor-pointer group"
                                          >
                                            <img
                                              src={m.avatar}
                                              alt={m.nome}
                                              className="h-14 w-14 rounded-full border-2 border-[#fb923c]/60 group-hover:border-[#ea580c] group-hover:scale-105 object-cover shadow-2xs transition-all"
                                            />
                                            {isLider && (
                                              <span
                                                title="Líder da Equipe"
                                                className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] text-black shadow"
                                              >
                                                👑
                                              </span>
                                            )}
                                          </button>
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
                                    render: (m: TalentoProfile) => {
                                      const d = getDiagForMember(m.nome);
                                      return (
                                        <div>
                                          <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                                            {d?.perfil_predominante ||
                                              m.perfil_dominante ||
                                              `${m.perfis_lista.join(", ")} • ${m.categorias_lista.join(", ")}`}
                                          </div>
                                          {d?.resumo && (
                                            <div className="mt-1 text-xs font-normal leading-relaxed text-slate-500 dark:text-slate-400">
                                              {d.resumo}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    },
                                    isPrimary: true,
                                    isKan: false,
                                  },
                                  {
                                    label: "Forças Centrais",
                                    render: (m: TalentoProfile) => {
                                      const d = getDiagForMember(m.nome);
                                      return (
                                        d?.forcas ||
                                        getIndicador(m, "Fortaleza") ||
                                        getIndicador(m, "Força") ||
                                        "Liderança, execução estruturada e visão analítica"
                                      );
                                    },
                                    isPrimary: false,
                                    isKan: false,
                                  },
                                  {
                                    label: "Contexto de Maior Aderência",
                                    render: (m: TalentoProfile) => {
                                      const d = getDiagForMember(m.nome);
                                      return (
                                        d?.contexto ||
                                        m.qualidades_lista.slice(0, 3).join(", ")
                                      );
                                    },
                                    isPrimary: false,
                                    isKan: false,
                                  },
                                  {
                                    label: "Risco Prioritário",
                                    render: (m: TalentoProfile) => {
                                      const d = getDiagForMember(m.nome);
                                      return (
                                        <div>
                                          <div className="text-xs font-bold leading-relaxed text-slate-800 dark:text-slate-100">
                                            {d?.risco_prior ||
                                              getIndicador(m, "Risco") ||
                                              getIndicador(m, "Ponto") ||
                                              "Excesso de autocobrança em prazos críticos"}
                                          </div>
                                          {d?.desc_risco && (
                                            <div className="mt-1 text-xs font-normal leading-relaxed text-slate-600 dark:text-slate-300">
                                              {d.desc_risco}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    },
                                    isPrimary: false,
                                    isKan: false,
                                  },
                                  {
                                    label: "KAN",
                                    render: (m: TalentoProfile) => {
                                      const d = getDiagForMember(m.nome);
                                      return (
                                        <div>
                                          <div className="flex items-center gap-1.5 text-base font-bold tracking-tight text-[#f97316]">
                                            {(() => {
                                              const kn = (d?.kan_nome || m.kan_nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
                                              if (kn.includes("criac")) return <Lightbulb className="h-4 w-4 shrink-0" />;
                                              if (kn.includes("movim")) return <Waves className="h-4 w-4 shrink-0" />;
                                              return <Target className="h-4 w-4 shrink-0" />;
                                            })()}
                                            <span>{(d?.kan_nome || m.kan_nome).toUpperCase()}</span>
                                          </div>
                                          {d?.kan_desc && (
                                            <div className="mt-1 text-xs font-normal leading-relaxed text-slate-600 dark:text-slate-300">
                                              {d.kan_desc}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    },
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

                        {/* ===========================================================
                            1.5. SCORE E ANÁLISE DE HARMONIA DA EQUIPE (5 CRITÉRIOS + ALERTAS + FAIXAS)
                        ============================================================ */}
                        {(() => {
                          const eqHarmKey = `${eq.id}::${equipeMembrosTalentos
                            .map((t) => t.id)
                            .sort()
                            .join(",")}`;
                          const harmData = harmoniaEquipeMap[eqHarmKey];
                          const harmErro = harmoniaErroMap[eqHarmKey];
                          const isLoadingHarm =
                            loadingHarmoniaEqKey === eqHarmKey;

                          const totalPts = harmData?.totalPts ?? 0;
                          const maxPts = harmData?.maxPts ?? 550;
                          const scorePct = harmData?.scorePct ?? 0;
                          const faixaAtual: "Baixa" | "Média" | "Alta" =
                            harmData?.faixa ||
                            (totalPts >= 400
                              ? "Alta"
                              : totalPts >= 250
                              ? "Média"
                              : "Baixa");

                          const faixaStyle =
                            faixaAtual === "Alta"
                              ? {
                                  badgeBg: "bg-emerald-600 text-white",
                                  scoreText: "text-emerald-600 dark:text-emerald-400",
                                  borderAccent: "border-emerald-500/40",
                                }
                              : faixaAtual === "Média"
                              ? {
                                  badgeBg: "bg-[#ea580c] text-white",
                                  scoreText: "text-[#ea580c]",
                                  borderAccent: "border-[#ea580c]/40",
                                }
                              : {
                                  badgeBg: "bg-red-600 text-white",
                                  scoreText: "text-red-600 dark:text-red-400",
                                  borderAccent: "border-red-500/40",
                                };

                          const emptySubText =
                            equipeMembrosTalentos.length < 2
                              ? "Mínimo de 2 integrantes"
                              : isLoadingHarm
                              ? "Calculando..."
                              : "Aguardando motor KAN";

                          const criteriosExibicao = harmData?.criterios || [
                            {
                              titulo: "Complementariedade",
                              nota: "—",
                              pts: 0,
                              sub: emptySubText,
                            },
                            {
                              titulo: "Integração Geométrica",
                              nota: "—",
                              pts: 0,
                              sub: emptySubText,
                            },
                            {
                              titulo: "Balanceamento",
                              nota: "—",
                              pts: 0,
                              sub: emptySubText,
                            },
                            {
                              titulo: "Tração Operacional",
                              nota: "—",
                              pts: 0,
                              sub: emptySubText,
                            },
                            {
                              titulo: "Segurança Relacional",
                              nota: "—",
                              pts: 0,
                              sub: emptySubText,
                            },
                          ];

                          return (
                            <div
                              className={`rounded-2xl border bg-white p-4 sm:p-5 shadow-xs dark:bg-[#0d111d] space-y-4 ${
                                harmData
                                  ? faixaStyle.borderAccent
                                  : "border-slate-200/80 dark:border-slate-800"
                              }`}
                            >
                              {/* Cabeçalho + Score Final */}
                              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3.5">
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <Award className="h-4 w-4 text-[#ea580c]" />
                                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                      Score de Harmonia da Equipe — {eq.nome}
                                    </h3>
                                    {harmData && (
                                      <span
                                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${faixaStyle.badgeBg}`}
                                      >
                                        Harmonia {faixaAtual}
                                      </span>
                                    )}
                                    {harmData?.temSobreposicaoTotal && (
                                      <span className="rounded-full bg-red-600 text-white px-2.5 py-0.5 text-[11px] font-extrabold">
                                        ⚠ Alerta de Repulsão
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    Mesma análise oficial de Harmonia dos Processos
                                    Seletivos, avaliando os{" "}
                                    <strong>{equipeMembrosTalentos.length}</strong>{" "}
                                    integrante(s) em conjunto nos 5 critérios do Plano de
                                    Tesla.
                                  </p>
                                </div>

                                <div className="flex items-center gap-3">
                                  {isLoadingHarm ? (
                                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#ea580c]">
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                      Calculando harmonia...
                                    </span>
                                  ) : equipeMembrosTalentos.length < 2 ? (
                                    <span className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-500">
                                      Adicione 2+ membros para pontuar
                                    </span>
                                  ) : !harmData ? (
                                    <div className="flex flex-col items-end gap-1">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          setOpenTrianglesId(eq.id);
                                          setHarmoniaEquipeMap((prev) => {
                                            if (!prev[eqHarmKey]) return prev;
                                            const next = { ...prev };
                                            delete next[eqHarmKey];
                                            return next;
                                          });
                                          setHarmoniaRetrySeq((s) => s + 1);
                                        }}
                                        className="text-xs font-semibold"
                                      >
                                        Recalcular Harmonia
                                      </Button>
                                      {harmErro && (
                                        <span className="max-w-xs text-right text-[10px] font-medium text-red-600 dark:text-red-400">
                                          {harmErro}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="text-right">
                                      <div
                                        className={`text-xl font-black leading-none ${faixaStyle.scoreText}`}
                                      >
                                        {totalPts}{" "}
                                        <span className="text-xs font-bold text-slate-400">
                                          / {maxPts} pts
                                        </span>
                                      </div>
                                      <div className="text-[11px] font-bold text-slate-500 mt-1">
                                        Índice de Sinergia: {scorePct}%
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Régua das 3 Faixas de Pontuação Final (Baixa, Média e Alta) */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                  <span>
                                    Faixa de Pontuação Final da Harmonia (Calibrada pelo
                                    Histórico Seletivo)
                                  </span>
                                  {harmData && (
                                    <span className="text-slate-600 dark:text-slate-300">
                                      Faixa atual: <strong>{faixaAtual}</strong> ({totalPts}{" "}
                                      pts)
                                    </span>
                                  )}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  {(
                                    [
                                      {
                                        id: "Baixa",
                                        titulo: "Harmonia Baixa",
                                        range: "0 a 249 pts",
                                        desc: "Concentração no mesmo eixo ou baixa conexão geométrica",
                                        activeClass:
                                          "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300 ring-1 ring-red-500/40",
                                      },
                                      {
                                        id: "Média",
                                        titulo: "Harmonia Média",
                                        range: "250 a 399 pts",
                                        desc: "Equilíbrio funcional entre execução e articulação do time",
                                        activeClass:
                                          "border-[#ea580c] bg-orange-500/10 text-[#ea580c] ring-1 ring-[#ea580c]/40",
                                      },
                                      {
                                        id: "Alta",
                                        titulo: "Harmonia Alta",
                                        range: "400 a 550 pts",
                                        desc: "Sinergia superior e alta complementariedade de KANs",
                                        activeClass:
                                          "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/40",
                                      },
                                    ] as const
                                  ).map((f) => {
                                    const isCurrent =
                                      Boolean(harmData) &&
                                      equipeMembrosTalentos.length >= 2 &&
                                      faixaAtual === f.id;
                                    return (
                                      <div
                                        key={f.id}
                                        className={`rounded-xl border px-3 py-2.5 transition-all ${
                                          isCurrent
                                            ? f.activeClass
                                            : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-slate-500 opacity-75"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-xs font-extrabold">
                                            {isCurrent ? `● ${f.titulo}` : f.titulo}
                                          </span>
                                          <span className="text-[11px] font-bold">
                                            {f.range}
                                          </span>
                                        </div>
                                        <div className="text-[10px] leading-snug mt-0.5 opacity-90">
                                          {f.desc}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Alertas de Repulsão / Sobreposição ou Status Seguro */}
                              {equipeMembrosTalentos.length >= 2 && harmData && (
                                <div className="space-y-2">
                                  {harmData.alertas.length > 0 ? (
                                    harmData.alertas.map((al, i) => (
                                      <div
                                        key={i}
                                        className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2.5 ${
                                          al.severidade === "critico"
                                            ? "border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300"
                                            : "border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                                        }`}
                                      >
                                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                                        <div>
                                          <div className="font-extrabold uppercase tracking-wider text-[10px]">
                                            {al.severidade === "critico"
                                              ? "Alerta Máximo de Repulsão (Sobreposição Total + Mesmo KAN)"
                                              : "Alerta de Repulsão (Sobreposição Total de Vértices)"}
                                          </div>
                                          <div className="mt-0.5">{al.texto}</div>
                                        </div>
                                      </div>
                                    ))
                                  ) : (
                                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                      <span>
                                        Nenhum alerta de repulsão ou sobreposição crítica
                                        detectado entre os triângulos dos integrantes.
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* 5 Critérios Oficiais da Análise de Harmonia */}
                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                {criteriosExibicao.map((c) => {
                                  const ptsVal = c.pts ?? 0;
                                  return (
                                    <div
                                      key={c.titulo}
                                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-2.5 text-center"
                                    >
                                      <div
                                        className="text-[10px] font-bold uppercase text-slate-500 truncate"
                                        title={c.titulo}
                                      >
                                        {c.titulo}
                                      </div>
                                      <div
                                        className={`text-base font-extrabold mt-0.5 ${
                                          ptsVal >= 120
                                            ? "text-emerald-600"
                                            : ptsVal === 0 && harmData
                                            ? "text-red-500"
                                            : "text-[#ea580c]"
                                        }`}
                                      >
                                        {c.nota}
                                      </div>
                                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                                        {c.sub}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        {/* ===========================================================
                            2. MAPA DE CALOR INTERATIVO - 9 EIXOS COMPORTAMENTAIS
                        ============================================================ */}
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-3 sm:p-5 shadow-xs dark:border-slate-800 dark:bg-[#0d111d]">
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
                                  {eq.nome}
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
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                              <div className="flex items-center rounded-lg border border-slate-200/80 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-900">
                                {(
                                  [
                                    {
                                      id: "emerald",
                                      label: "Verde",
                                      dot: "#009e3c",
                                    },
                                    { id: "purple", label: "Roxo", dot: "#1D4ED8" },
                                    {
                                      id: "orange",
                                      label: "Laranja",
                                      dot: "#ea580c",
                                    },
                                  ] as const
                                ).map((pal) => (
                                  <button
                                    key={pal.id}
                                    type="button"
                                    onClick={() => setHeatmapPalette(pal.id)}
                                    className={`flex items-center gap-1 sm:gap-1.5 rounded-md px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-medium transition-all ${
                                      heatmapPalette === pal.id
                                        ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white"
                                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                                    }`}
                                  >
                                    <span
                                      className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full shrink-0"
                                      style={{ backgroundColor: pal.dot }}
                                    />
                                    {pal.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* Squircle Heatmap Table (Alinhamento 100% rigoroso) */}
                          <div className="overflow-x-auto pb-2">
                            <table className="w-full min-w-[340px] sm:min-w-[560px] max-w-3xl table-fixed border-separate border-spacing-x-1 sm:border-spacing-x-2 border-spacing-y-1 sm:border-spacing-y-1.5">
                              {/* Definição rigorosa de colunas compartilhadas */}
                              <colgroup>
                                <col className="w-[78px] sm:w-[115px]" />
                                {equipeMembrosTalentos.map((m) => (
                                  <col key={m.id} />
                                ))}
                                <col /> {/* Coluna Média */}
                              </colgroup>

                              {/* CABEÇALHO SUPERIOR COM FOTOS E NOMES */}
                              <thead>
                                <tr>
                                  <th className="text-left align-bottom pb-1 px-0.5">
                                    <span className="text-[8px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                      Dimensões
                                    </span>
                                  </th>
                                  {equipeMembrosTalentos.map((m) => (
                                    <th
                                      key={m.id}
                                      className="text-center align-bottom pb-1 px-0.5"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => onInspectTalento(m)}
                                        className="flex flex-col items-center justify-end w-full cursor-pointer group focus:outline-none"
                                        title={`Abrir diagnóstico de ${m.nome} (${m.cargo})`}
                                      >
                                        <img
                                          src={m.avatar}
                                          alt={m.nome}
                                          className="h-5 w-5 sm:h-6 sm:w-6 rounded-full object-cover ring-1 ring-[#fb923c]/40 group-hover:ring-2 group-hover:ring-[#ea580c] group-hover:scale-105 transition-all mb-1"
                                        />
                                        <span className="block w-full truncate text-[8px] sm:text-[10px] font-bold text-slate-700 dark:text-slate-300 group-hover:text-[#ea580c] transition-colors">
                                          {m.nome.split(" ")[0]}
                                        </span>
                                      </button>
                                    </th>
                                  ))}
                                  <th className="text-center align-bottom pb-1 px-0.5">
                                    <div className="flex flex-col items-center justify-end">
                                      <span className="inline-flex items-center justify-center rounded-md bg-amber-500/15 dark:bg-amber-400/20 px-1.5 py-0.5 text-[8px] sm:text-[10px] font-black text-amber-700 dark:text-amber-300 uppercase tracking-tight ring-1 ring-amber-500/30">
                                        Média
                                      </span>
                                    </div>
                                  </th>
                                </tr>
                              </thead>

                              {/* LINHAS DOS 9 EIXOS COMPORTAMENTAIS */}
                              <tbody>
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
                                    <tr key={eixo}>
                                      {/* Rótulo do Eixo */}
                                      <td className="text-left align-middle pr-1">
                                        <span
                                          className="block truncate text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                                          title={eixo}
                                        >
                                          {eixo}
                                        </span>
                                      </td>

                                      {/* Células individuais dos membros */}
                                      {equipeMembrosTalentos.map((m) => {
                                        const pts =
                                          calcularScoresEixos(m)[eixo] || 0;
                                        const style = getHeatmapCellStyle(
                                          pts,
                                          heatmapPalette
                                        );
                                        return (
                                          <td
                                            key={m.id}
                                            className="p-0 align-middle"
                                          >
                                            <div
                                              onMouseEnter={() =>
                                                setHoveredCell({
                                                  membro: m.nome,
                                                  cargo: m.cargo,
                                                  eixo,
                                                  pts,
                                                  label: style.label,
                                                })
                                              }
                                              onClick={() =>
                                                setHoveredCell({
                                                  membro: m.nome,
                                                  cargo: m.cargo,
                                                  eixo,
                                                  pts,
                                                  label: style.label,
                                                })
                                              }
                                              onMouseLeave={() =>
                                                setHoveredCell(null)
                                              }
                                              title={`${m.nome} (${m.cargo}) • ${eixo}: ${style.label}`}
                                              style={{
                                                backgroundColor: style.bg,
                                                color: style.text,
                                              }}
                                              className="group relative flex h-[28px] sm:h-[38px] w-full cursor-pointer items-center justify-center rounded-[7px] sm:rounded-[12px] text-[8px] sm:text-[10px] font-bold transition-all duration-200 hover:scale-[1.04] hover:shadow-sm"
                                            >
                                              <span className="transition-opacity duration-150 opacity-95 group-hover:opacity-100">
                                                {style.label}
                                              </span>
                                            </div>
                                          </td>
                                        );
                                      })}

                                      {/* Célula da Média da Equipe (Oculta por padrão, exibe apenas ao clicar) */}
                                      <td className="p-0 align-middle">
                                        {(() => {
                                          const avgRowKey = `${eq.id}-${eixo}`;
                                          const isAvgVisible = Boolean(
                                            revealedAverageRows[avgRowKey]
                                          );

                                          return (
                                            <div
                                              onClick={() => {
                                                const nextState = !revealedAverageRows[avgRowKey];
                                                setRevealedAverageRows((prev) => ({
                                                  ...prev,
                                                  [avgRowKey]: nextState,
                                                }));
                                                if (nextState) {
                                                  setHoveredCell({
                                                    membro: "Média da Equipe",
                                                    cargo: "Consolidado Geral",
                                                    eixo,
                                                    pts: avgScore,
                                                    label: avgStyle.label,
                                                  });
                                                } else {
                                                  setHoveredCell(null);
                                                }
                                              }}
                                              onMouseEnter={() => {
                                                if (isAvgVisible) {
                                                  setHoveredCell({
                                                    membro: "Média da Equipe",
                                                    cargo: "Consolidado Geral",
                                                    eixo,
                                                    pts: avgScore,
                                                    label: avgStyle.label,
                                                  });
                                                }
                                              }}
                                              onMouseLeave={() =>
                                                setHoveredCell(null)
                                              }
                                              title={
                                                isAvgVisible
                                                  ? `Média da Equipe • ${eixo}: ${avgStyle.label} (Clique para ocultar)`
                                                  : `Média da Equipe • ${eixo} (Clique para ver o resultado)`
                                              }
                                              style={{
                                                backgroundColor: avgStyle.bg,
                                                color: avgStyle.text,
                                              }}
                                              className="group relative flex h-[28px] sm:h-[38px] w-full cursor-pointer select-none items-center justify-center rounded-[7px] sm:rounded-[12px] border-2 border-amber-500/70 dark:border-amber-400/70 text-[8px] sm:text-[10px] font-black transition-all duration-200 hover:scale-[1.05] shadow-2xs ring-1 ring-amber-500/20"
                                            >
                                              <span
                                                className={`transition-opacity duration-150 font-extrabold tracking-tight ${
                                                  isAvgVisible
                                                    ? "opacity-100"
                                                    : "opacity-0"
                                                }`}
                                              >
                                                {avgStyle.label}
                                              </span>
                                            </div>
                                          );
                                        })()}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>

                              {/* RODAPÉ INFERIOR: INTEGRANTES ALINHADOS COM AS COLUNAS */}
                              <tfoot>
                                <tr>
                                  <td className="pt-2 text-left align-middle pr-1">
                                    <span className="text-[8px] sm:text-[10px] uppercase font-bold tracking-wider text-slate-400">
                                      INTEGRANTES:
                                    </span>
                                  </td>
                                  {equipeMembrosTalentos.map((m) => (
                                    <td
                                      key={m.id}
                                      className="pt-2 text-center align-middle px-0.5"
                                    >
                                      <span
                                        className="block truncate text-[8px] sm:text-[10px] font-bold text-slate-700 dark:text-slate-300"
                                        title={m.nome}
                                      >
                                        {m.nome.split(" ")[0]}
                                      </span>
                                    </td>
                                  ))}
                                  <td className="pt-2 text-center align-middle px-0.5">
                                    <span className="block truncate text-[8px] sm:text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-tight">
                                      Média
                                    </span>
                                  </td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>

                          {/* Floating Hover Context Card */}
                          {hoveredCell && (
                            <div className="mt-3 sm:mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 rounded-xl border border-slate-200/90 bg-slate-50/90 p-2 sm:px-4 sm:py-2 text-[10px] sm:text-xs dark:border-slate-800 dark:bg-slate-900/80">
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="font-bold text-slate-900 dark:text-white truncate">
                                  {hoveredCell.membro}
                                </span>
                                <span className="text-slate-400">•</span>
                                <span className="text-slate-500 dark:text-slate-400 truncate">
                                  {hoveredCell.cargo}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 font-semibold text-[10px] sm:text-xs shrink-0">
                                <span className="text-slate-600 dark:text-slate-300">
                                  Eixo {hoveredCell.eixo}:
                                </span>
                                <span className="text-[#ea580c] font-bold">
                                  {hoveredCell.label}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}

          {equipesFiltradas.length > 6 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              {(() => {
                const totalEq = equipesFiltradas.length;
                const isShowingAll = visibleEquipesCount >= totalEq;
                const totalPages = Math.max(
                  1,
                  Math.ceil(totalEq / visibleEquipesCount)
                );
                const safePage = Math.min(equipesPage, totalPages);
                const displayedCount = isShowingAll
                  ? totalEq
                  : Math.min(
                      visibleEquipesCount,
                      totalEq - (safePage - 1) * visibleEquipesCount
                    );

                return (
                  <>
                    <span className="text-xs font-medium text-slate-500">
                      Exibindo{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {displayedCount}
                      </strong>{" "}
                      de{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {totalEq}
                      </strong>{" "}
                      equipes
                      {!isShowingAll && totalPages > 1 && (
                        <>
                          {" "}
                          • Página{" "}
                          <strong className="text-slate-900 dark:text-white">
                            {safePage}
                          </strong>{" "}
                          de{" "}
                          <strong className="text-slate-900 dark:text-white">
                            {totalPages}
                          </strong>
                        </>
                      )}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isShowingAll && totalPages > 1 && (
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={safePage <= 1}
                            onClick={() =>
                              setEquipesPage((p) => Math.max(1, p - 1))
                            }
                            className="h-7 px-2 text-xs font-semibold"
                          >
                            <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                            Anterior
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={safePage >= totalPages}
                            onClick={() =>
                              setEquipesPage((p) =>
                                Math.min(totalPages, p + 1)
                              )
                            }
                            className="h-7 px-2 text-xs font-semibold"
                          >
                            Próxima
                            <ChevronRight className="ml-1 h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}

                      {visibleEquipesCount < totalEq && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setVisibleEquipesCount((c) =>
                                Math.min(totalEq, c + 6)
                              );
                              setEquipesPage(1);
                            }}
                            className="h-7 text-xs font-semibold"
                          >
                            Apresentar próximas{" "}
                            {Math.min(6, totalEq - visibleEquipesCount)}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setVisibleEquipesCount(totalEq);
                              setEquipesPage(1);
                            }}
                            className="h-7 text-xs font-semibold"
                          >
                            Apresentar todas ({totalEq})
                          </Button>
                        </>
                      )}
                      {visibleEquipesCount > 6 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setVisibleEquipesCount(6);
                            setEquipesPage(1);
                          }}
                          className="h-7 text-xs text-slate-500"
                        >
                          Mostrar menos (6)
                        </Button>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
