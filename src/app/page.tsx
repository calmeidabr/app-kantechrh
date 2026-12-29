"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useTheme } from "next-themes";
import {
  Search,
  LayoutDashboard,
  Compass,
  Users,
  Briefcase,
  Network,
  UsersRound,
  BarChart3,
  UserCheck,
  ShieldCheck,
  Layers,
  ChevronRight,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  Moon,
  Sun,
  Palette,
  Sparkles,
  Download,
  Filter,
  Eye,
  MoreVertical,
  FileText,
  FileSpreadsheet,
  Plus,
  BrainCircuit,
  SlidersHorizontal,
  UploadCloud,
  Menu,
  LogOut,
  Lock,
  ArrowUpRight,
} from "lucide-react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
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
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  TALENTOS_MOCK,
  EMPRESAS_TENANT,
  WEEKLY_DIAGNOSTICS_CHART,
  EQUIPES_MOCK,
  VAGAS_MOCK,
  type TalentoProfile,
  type EquipeData,
  type VagaData,
} from "@/lib/mock-data";
import { TalentosView } from "@/components/views/talentos-view";
import { EquipesView } from "@/components/views/equipes-view";
import {
  VagasView,
  ProcessoSeletivoView,
} from "@/components/views/processos-seletivos-view";
import { PainelControleView } from "@/components/views/admin-view";
import { HomeEditorialBanner } from "@/components/home-editorial-banner";
import { OrganogramaView } from "@/components/views/organograma-view";
import { PeopleAnalyticsView } from "@/components/views/analytics-view";
import { DiagnosticoAmpliadoView } from "@/components/views/diagnostico-ampliado-view";
import { TalentProcessosButton } from "@/components/talent-processos-button";

type RouteKey =
  | "Home"
  | "Diagnósticos"
  | "Talentos"
  | "Equipes"
  | "Processo seletivo"
  | "Analytics"
  | "Vagas"
  | "Empresa e Organograma"
  | "SaaS Multi-Tenant"
  | "Painel de Controle";

const ROUTE_TO_SLUG: Record<RouteKey, string> = {
  Home: "home",
  Diagnósticos: "diagnosticos",
  Talentos: "talentos",
  Equipes: "equipes",
  "Processo seletivo": "processos",
  Analytics: "analytics",
  Vagas: "vagas",
  "Empresa e Organograma": "organograma",
  "SaaS Multi-Tenant": "saas",
  "Painel de Controle": "admin",
};

const SLUG_TO_ROUTE: Record<string, RouteKey> = {
  home: "Home",
  diagnosticos: "Diagnósticos",
  diagnostico: "Diagnósticos",
  talentos: "Talentos",
  talento: "Talentos",
  equipes: "Equipes",
  equipe: "Equipes",
  processos: "Processo seletivo",
  "processo-seletivo": "Processo seletivo",
  processo: "Processo seletivo",
  analytics: "Analytics",
  vagas: "Vagas",
  vaga: "Vagas",
  organograma: "Empresa e Organograma",
  empresa: "Empresa e Organograma",
  saas: "SaaS Multi-Tenant",
  admin: "Painel de Controle",
  painel: "Painel de Controle",
};

interface AuthUserSession {
  id: string;
  usuario: string;
  nome_completo: string;
  email: string;
  direitos: "admin master" | "Editor" | "Analista" | "Comum" | string;
  empresa: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_tier?: string;
  status: string;
}

export default function KantechApp() {
  const { theme, setTheme } = useTheme();
  const [activeRoute, setActiveRoute] = useState<RouteKey>("Home");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [empresasTenantList, setEmpresasTenantList] = useState(EMPRESAS_TENANT);
  const [selectedTenant, setSelectedTenant] = useState(EMPRESAS_TENANT[0]);
  const [tenantMenuOpen, setTenantMenuOpen] = useState(false);

  // Authentication state (Sessão via Cookie HttpOnly sem Max-Age + timeout de 5 min de inatividade)
  const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
  const [authUser, setAuthUser] = useState<AuthUserSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginInput, setLoginInput] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const lastServerTouchRef = useRef<number>(Date.now());

  // 1. Verifica sessão segura no servidor (Cookie HttpOnly de sessão: destruído ao reiniciar o navegador)
  useEffect(() => {
    let active = true;
    try {
      // Remove qualquer vestígio legado de localStorage para impedir persistência após reiniciar navegador
      localStorage.removeItem("kan_auth_user");
    } catch {
      // ignore
    }

    fetch("/api/auth", {
      method: "GET",
      cache: "no-store",
      credentials: "include",
    })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json?.authenticated && json?.user) {
          setAuthUser(json.user);
          lastActivityRef.current = Date.now();
          lastServerTouchRef.current = Date.now();
        } else {
          setAuthUser(null);
          if (json?.expired) {
            setLoginError(
              "Sua sessão expirou após 5 minutos de inatividade. Informe sua senha para continuar."
            );
          }
        }
      })
      .catch(() => {
        if (active) setAuthUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLoginSubmit = async (
    e?: React.FormEvent,
    overrideUser?: string,
    overridePass?: string
  ) => {
    if (e) e.preventDefault();
    const u = (overrideUser ?? loginInput).trim();
    const p = overridePass ?? loginPassword;
    if (!u || !p) {
      setLoginError("Informe seu usuário/e-mail e senha.");
      return;
    }
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ usernameOrEmail: u, password: p }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.user) {
        setLoginError(json?.error || "Usuário ou senha inválidos.");
        setLoginLoading(false);
        return;
      }
      setAuthUser(json.user);
      setLoginPassword("");
      lastActivityRef.current = Date.now();
      lastServerTouchRef.current = Date.now();
      setLoginLoading(false);
    } catch {
      setLoginError("Falha de conexão com o servidor de autenticação.");
      setLoginLoading(false);
    }
  };

  // Selection & navigation states
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarQuery, setSidebarQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("Todos");
  const [homeTalentosVisibleCount, setHomeTalentosVisibleCount] = useState(10);
  const [homeUltimosTab, setHomeUltimosTab] = useState<
    "talentos" | "equipes" | "processos"
  >("talentos");
  const [selectedTalento, setSelectedTalento] = useState<
    TalentoProfile | undefined
  >(undefined);
  const [selectedVagaId, setSelectedVagaId] = useState<number>(0);
  const [initialOpenEquipe, setInitialOpenEquipe] = useState<string | null>(
    null
  );
  const [isGeneratingIA, setIsGeneratingIA] = useState(false);
  const [showNewTalentModal, setShowNewTalentModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Unified history-aware navigateTo with URL search params support
  const navigateTo = (
    route: RouteKey,
    options?: {
      extraParams?: Record<string, string | number | undefined | null>;
      replace?: boolean;
    }
  ) => {
    setActiveRoute(route);
    setMobileMenuOpen(false);

    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        const slug = ROUTE_TO_SLUG[route] || "home";

        if (slug === "home" && !options?.extraParams) {
          url.search = "";
        } else {
          url.searchParams.set("aba", slug);
        }

        // Limpa parâmetros de contexto antigos se não foram explicitamente passados
        const contextKeys = ["equipe", "talento", "vaga"];
        contextKeys.forEach((key) => {
          if (!options?.extraParams || options.extraParams[key] === undefined) {
            url.searchParams.delete(key);
          }
        });

        // Aplica novos extraParams
        if (options?.extraParams) {
          Object.entries(options.extraParams).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== "") {
              url.searchParams.set(k, String(v));
            }
          });
        }

        const nextUrl = url.pathname + (url.search ? url.search : "");
        const stateObj = {
          route,
          extraParams: options?.extraParams || {},
        };

        if (options?.replace) {
          window.history.replaceState(stateObj, "", nextUrl);
        } else {
          if (window.location.pathname + window.location.search !== nextUrl) {
            window.history.pushState(stateObj, "", nextUrl);
          }
        }
      } catch {
        // ignore
      }
    }
  };

  const handleLogout = useCallback((reason?: string | React.MouseEvent) => {
    setAuthUser(null);
    setLoginPassword("");
    if (typeof reason === "string" && reason) {
      setLoginError(reason);
    } else {
      setLoginError(null);
    }
    fetch("/api/auth", {
      method: "DELETE",
      credentials: "include",
      cache: "no-store",
    }).catch(() => {});
    try {
      localStorage.removeItem("kan_auth_user");
    } catch {
      // ignore
    }
    navigateTo("Home", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Monitor de inatividade de 5 minutos (client + sliding cookie no servidor)
  useEffect(() => {
    if (!authUser) return;

    lastActivityRef.current = Date.now();
    lastServerTouchRef.current = Date.now();

    const registerActivity = () => {
      const now = Date.now();
      // Se já passou de 5 minutos antes do novo evento (ex.: computador acordou do sleep), encerra imediatamente
      if (now - lastActivityRef.current >= IDLE_TIMEOUT_MS) {
        handleLogout(
          "Sua sessão foi encerrada após 5 minutos sem movimentação. Informe sua senha para continuar."
        );
        return;
      }
      lastActivityRef.current = now;

      // Atualiza o cookie HttpOnly no servidor no máximo 1x a cada 60s enquanto houver atividade
      if (now - lastServerTouchRef.current >= 60_000) {
        lastServerTouchRef.current = now;
        fetch("/api/auth?touch=1", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        })
          .then((r) => r.json())
          .then((json) => {
            if (!json?.authenticated) {
              handleLogout(
                "Sua sessão expirou após 5 minutos de inatividade. Informe sua senha para continuar."
              );
            }
          })
          .catch(() => {});
      }
    };

    const checkIdle = () => {
      if (Date.now() - lastActivityRef.current >= IDLE_TIMEOUT_MS) {
        handleLogout(
          "Sua sessão foi encerrada após 5 minutos sem movimentação. Informe sua senha para continuar."
        );
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkIdle();
      }
    };

    const events: (keyof WindowEventMap)[] = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
      "pointerdown",
    ];
    events.forEach((evt) =>
      window.addEventListener(evt, registerActivity, { passive: true })
    );
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const intervalId = window.setInterval(checkIdle, 10_000);

    return () => {
      events.forEach((evt) =>
        window.removeEventListener(evt, registerActivity)
      );
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [authUser, handleLogout, IDLE_TIMEOUT_MS]);

  const isAdminMaster = Boolean(
    authUser &&
      String(authUser.usuario || "")
        .trim()
        .toLowerCase() === "adminkan"
  );

  // Stateful collections so changes in Talentos / Equipes / Vagas / Processos reflect everywhere (inicializados vazios para isolamento multi-tenant)
  const [talentos, setTalentos] = useState<TalentoProfile[]>([]);
  const [equipes, setEquipes] = useState<EquipeData[]>([]);
  const [vagas, setVagas] = useState<VagaData[]>([]);
  const [bffStatus, setBffStatus] = useState<{
    supabase: string;
    mamEngine: string;
    source: string;
  }>({
    supabase: "conectando",
    mamEngine: "conectando",
    source: "mock",
  });

  // Sincronização inicial da URL (restauração de aba e parâmetros via query params ao carregar / F5)
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const url = new URL(window.location.href);
      const abaSlug = url.searchParams.get("aba");
      const initialRoute =
        (abaSlug && SLUG_TO_ROUTE[abaSlug.toLowerCase()]) || "Home";

      if (initialRoute !== "Home") {
        setActiveRoute(initialRoute);
      }

      const eqParam = url.searchParams.get("equipe");
      if (eqParam) {
        setInitialOpenEquipe(eqParam);
      }

      const vagParam = url.searchParams.get("vaga");
      if (vagParam) {
        const parsed = parseInt(vagParam, 10);
        if (!isNaN(parsed)) setSelectedVagaId(parsed);
      }

      const talParam = url.searchParams.get("talento");
      if (talParam) {
        const found = talentos.find(
          (t) =>
            String(t.id) === talParam ||
            t.codigo === talParam ||
            t.nome.toLowerCase() === talParam.toLowerCase()
        );
        if (found) setSelectedTalento(found);
      }

      window.history.replaceState(
        {
          route: initialRoute,
          extraParams: {
            equipe: eqParam,
            vaga: vagParam,
            talento: talParam,
          },
        },
        "",
        window.location.href
      );
    } catch {
      // ignore
    }
  }, []);

  // Listener popstate para os botões Voltar (←) e Avançar (→) do navegador
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handlePopState = (event: PopStateEvent) => {
      try {
        const url = new URL(window.location.href);
        const abaSlug = url.searchParams.get("aba");
        const targetRoute =
          event.state?.route ||
          (abaSlug && SLUG_TO_ROUTE[abaSlug.toLowerCase()]) ||
          "Home";

        setActiveRoute(targetRoute);
        setMobileMenuOpen(false);

        const eqParam = url.searchParams.get("equipe");
        if (eqParam) {
          setInitialOpenEquipe(eqParam);
        }

        const vagParam = url.searchParams.get("vaga");
        if (vagParam) {
          const parsed = parseInt(vagParam, 10);
          if (!isNaN(parsed)) setSelectedVagaId(parsed);
        }

        const talParam = url.searchParams.get("talento");
        if (talParam) {
          const found = talentos.find(
            (t) =>
              String(t.id) === talParam ||
              t.codigo === talParam ||
              t.nome.toLowerCase() === talParam.toLowerCase()
          );
          if (found) setSelectedTalento(found);
        }
      } catch {
        // ignore
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [talentos]);

  // Sync live data from Next.js BFF API routes (Supabase + mam-kantechrh), isolado por Tenant
  useEffect(() => {
    let mounted = true;
    async function hydrateFromBff() {
      if (!authUser) {
        if (mounted) {
          setTalentos([]);
          setEquipes([]);
          setVagas([]);
          setSelectedTalento(undefined);
          setSelectedVagaId(0);
        }
        return;
      }

      const tenantParam = authUser.tenant_id
        ? `tenant_id=${encodeURIComponent(authUser.tenant_id)}&admin=${
            isAdminMaster ? "true" : "false"
          }`
        : `admin=${isAdminMaster ? "true" : "false"}`;

      try {
        const [talRes, eqRes, vagRes, empRes, diagRes] = await Promise.all([
          fetch(`/api/talentos?${tenantParam}`, {
            cache: "no-store",
            credentials: "include",
          })
            .then((r) => r.json())
            .catch(() => null),
          fetch(`/api/equipes?${tenantParam}`, {
            cache: "no-store",
            credentials: "include",
          })
            .then((r) => r.json())
            .catch(() => null),
          fetch(`/api/vagas?${tenantParam}`, {
            cache: "no-store",
            credentials: "include",
          })
            .then((r) => r.json())
            .catch(() => null),
          fetch(`/api/empresas?${tenantParam}`, {
            cache: "no-store",
            credentials: "include",
          })
            .then((r) => r.json())
            .catch(() => null),
          fetch("/api/diagnostico", {
            cache: "no-store",
            credentials: "include",
          })
            .then((r) => r.json())
            .catch(() => null),
        ]);

        if (!mounted) return;

        const loadedTalentos: TalentoProfile[] = Array.isArray(talRes?.talentos)
          ? talRes.talentos
          : [];
        setTalentos(loadedTalentos);

        if (loadedTalentos.length > 0) {
          let chosen = loadedTalentos[0];
          if (typeof window !== "undefined") {
            const talParam = new URL(window.location.href).searchParams.get(
              "talento"
            );
            if (talParam) {
              const found = loadedTalentos.find(
                (t: TalentoProfile) =>
                  String(t.id) === talParam ||
                  t.codigo === talParam ||
                  t.nome.toLowerCase() === talParam.toLowerCase()
              );
              if (found) chosen = found;
            }
          }
          setSelectedTalento(chosen);
        } else {
          setSelectedTalento(undefined);
        }

        const loadedEquipes: EquipeData[] = Array.isArray(eqRes?.equipes)
          ? eqRes.equipes
          : [];
        setEquipes(loadedEquipes);
        if (loadedEquipes.length > 0 && typeof window !== "undefined") {
          const eqParam = new URL(window.location.href).searchParams.get(
            "equipe"
          );
          if (eqParam) {
            setInitialOpenEquipe(eqParam);
          }
        }

        const loadedVagas: VagaData[] = Array.isArray(vagRes?.vagas)
          ? vagRes.vagas
          : [];
        setVagas(loadedVagas);
        if (loadedVagas.length > 0) {
          let initialVId = loadedVagas[0].id;
          if (typeof window !== "undefined") {
            const vagParam = new URL(window.location.href).searchParams.get(
              "vaga"
            );
            if (vagParam) {
              const parsed = parseInt(vagParam, 10);
              if (
                !isNaN(parsed) &&
                loadedVagas.some((v: VagaData) => v.id === parsed)
              ) {
                initialVId = parsed;
              }
            }
          }
          setSelectedVagaId(initialVId);
        } else {
          setSelectedVagaId(0);
        }

        const userPlanLabel = String(
          authUser.tenant_tier || (isAdminMaster ? "alta_performance" : "free")
        )
          .toUpperCase()
          .replace(/_/g, " ");

        if (
          empRes?.empresas &&
          Array.isArray(empRes.empresas) &&
          empRes.empresas.length > 0
        ) {
          const palette = [
            "#18345B",
            "#ea580c",
            "#0f766e",
            "#2563eb",
            "#1D4ED8",
            "#059669",
          ];
          const mappedTenants = empRes.empresas.map(
            (e: Record<string, unknown>, idx: number) => ({
              id: String(e.id || `emp-${idx}`),
              nome: String(
                e.nome_empresa || e.nome || authUser.empresa || "Minha Empresa"
              ),
              plano: `Plano ${userPlanLabel}`,
              cor: palette[idx % palette.length],
              ativa: idx === 0,
            })
          );
          setEmpresasTenantList(mappedTenants);
          setSelectedTenant(mappedTenants[0]);
        } else {
          const fallbackTenantItem = {
            id: authUser.tenant_id || "tenant-current",
            nome: authUser.empresa || authUser.tenant_name || "Minha Empresa",
            plano: `Plano ${userPlanLabel}`,
            cor: "#18345B",
            ativa: true,
          };
          setEmpresasTenantList([fallbackTenantItem]);
          setSelectedTenant(fallbackTenantItem);
        }

        setBffStatus({
          supabase:
            diagRes?.supabase?.status ||
            (talRes?.source?.startsWith("supabase") ? "online" : "fallback"),
          mamEngine: diagRes?.mamEngine?.status || "standby",
          source: talRes?.source || "supabase",
        });
      } catch {
        // Em caso de falha de rede, mantém arrays vazios
      }
    }
    hydrateFromBff();
    return () => {
      mounted = false;
    };
  }, [authUser, isAdminMaster]);

  // Collapsible Sidebar Groups
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    CADASTROS: true,
    ANALISES: true,
  });

  const toggleGroup = (grp: string) => {
    setOpenGroups((prev) => ({ ...prev, [grp]: !prev[grp] }));
  };

  const handleInspectTalento = (talento: TalentoProfile) => {
    setSelectedTalento(talento);
    navigateTo("Diagnósticos", {
      extraParams: { talento: talento.codigo || talento.id },
    });
  };

  const handleNavigateEquipe = (equipeNome: string) => {
    setInitialOpenEquipe(equipeNome);
    navigateTo("Equipes", {
      extraParams: { equipe: equipeNome },
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleAnalisarProcesso = (vagaId: number) => {
    setSelectedVagaId(vagaId);
    navigateTo("Processo seletivo", {
      extraParams: { vaga: vagaId },
    });
  };

  const sidebarSearchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSidebarCollapsed(false);
        setTimeout(() => {
          sidebarSearchInputRef.current?.focus();
          sidebarSearchInputRef.current?.select();
        }, 40);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const normSearch = (s?: string | null) =>
    (s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const searchTerms = normSearch(searchQuery).split(/\s+/).filter(Boolean);
  const sidebarTerms = normSearch(sidebarQuery).split(/\s+/).filter(Boolean);

  const matchTalentoSearch = (t: TalentoProfile, terms: string[]) => {
    if (terms.length === 0) return true;
    const hay = normSearch(
      [
        t.nome,
        t.cargo,
        t.profissao,
        t.departamento,
        t.empresa,
        t.grupo,
        t.codigo,
        t.email,
        t.kan_nome,
        t.perfil_dominante,
        t.data_nascimento,
        ...(t.perfis_lista || []),
        ...(t.categorias_lista || []),
        ...(t.qualidades_lista || []),
      ].join(" ")
    );
    return terms.every((term) => hay.includes(term));
  };

  const rankByName = (q: string) => (t: TalentoProfile) => {
    const n = normSearch(t.nome);
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if (n.includes(q)) return 2;
    return 3;
  };

  const filteredTalentos = talentos
    .filter((t) => {
      const matchesDept =
        departmentFilter === "Todos" || t.departamento === departmentFilter;
      return matchTalentoSearch(t, searchTerms) && matchesDept;
    })
    .sort((a, b) => {
      if (searchTerms.length === 0) return 0;
      const rank = rankByName(normSearch(searchQuery));
      const diff = rank(a) - rank(b);
      return diff !== 0 ? diff : a.nome.localeCompare(b.nome, "pt-BR");
    });

  const visibleHomeTalentos = useMemo(() => {
    return filteredTalentos.slice(0, homeTalentosVisibleCount);
  }, [filteredTalentos, homeTalentosVisibleCount]);

  const sidebarSearchAllTalentos = useMemo(() => {
    if (sidebarTerms.length === 0) return [];
    const qNorm = normSearch(sidebarQuery);
    const rank = rankByName(qNorm);
    return talentos
      .filter((t) => matchTalentoSearch(t, sidebarTerms))
      .sort((a, b) => {
        const diff = rank(a) - rank(b);
        return diff !== 0 ? diff : a.nome.localeCompare(b.nome, "pt-BR");
      });
  }, [talentos, sidebarQuery, sidebarTerms]);

  const sidebarSearchResults = sidebarSearchAllTalentos.slice(0, 40);

  const sidebarEquipeResults = useMemo(() => {
    if (sidebarTerms.length === 0) return [];
    return equipes
      .filter((eq) => {
        const hay = normSearch(
          [
            eq.nome,
            eq.empresa,
            eq.departamento,
            ...eq.membros.map((m) => m.nome),
          ].join(" ")
        );
        return sidebarTerms.every((term) => hay.includes(term));
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .slice(0, 12);
  }, [equipes, sidebarTerms]);

  const chartPerfisCategorias = useMemo(() => {
    // 7 perfis metodológicos na ordem oficial do gráfico do MundoKan
    const perfisBase = [
      "Lider",
      "Executor",
      "Comunicador",
      "Criativo",
      "Influenciador",
      "Resultado",
      "Vendedor",
    ];

    // Mapeamento das 3 categorias mais frequentes/relevantes (ou top 3 do ecossistema)
    // Cores: base (cinza-azulado #e2e8f0 / #334155), meio (roxo escuro #18345B), topo (laranja #ea580c)
    return perfisBase.map((perfilNome) => {
      // Talentos que possuem este perfil (em perfis_lista ou perfil_dominante)
      const matching = talentos.filter((t) => {
        const inLista = (t.perfis_lista || []).some(
          (p) => p.toLowerCase() === perfilNome.toLowerCase()
        );
        const inDominante = (t.perfil_dominante || "")
          .toLowerCase()
          .includes(perfilNome.toLowerCase());
        return inLista || inDominante;
      });

      // Contagem por categoria para este perfil
      const catCounts: Record<string, number> = {};
      matching.forEach((t) => {
        (t.categorias_lista || []).forEach((c) => {
          catCounts[c] = (catCounts[c] || 0) + 1;
        });
      });

      // Obter as 3 categorias predominantes para este perfil
      const sortedCats = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
      const cat1Nome = sortedCats[0]?.[0] || "Inovador";
      const cat2Nome = sortedCats[1]?.[0] || "Analítico";
      const cat3Nome = sortedCats[2]?.[0] || "Realizador";

      const totalReal = matching.length;
      // Distribuir exatamente o total real entre as 3 camadas para que a soma bata perfeitamente
      const cat3Val = Math.round(totalReal * 0.28);
      const cat2Val = Math.round(totalReal * 0.32);
      const cat1Val = Math.max(0, totalReal - cat3Val - cat2Val);

      return {
        perfil: perfilNome,
        total: totalReal,
        cat1Nome,
        cat1Val,
        cat2Nome,
        cat2Val,
        cat3Nome,
        cat3Val,
      };
    });
  }, [talentos]);

  const handleSimulateAI = () => {
    setIsGeneratingIA(true);
    setTimeout(() => {
      setIsGeneratingIA(false);
    }, 1000);
  };

  // Últimos 6 processos seletivos modificados para o gráfico da página principal
  const chartProcessosSeletivos = useMemo(() => {
    const getModTimestamp = (v: VagaData): number => {
      const candidatesTs: number[] = [];
      if (v.updated_at) {
        const t = new Date(v.updated_at).getTime();
        if (!Number.isNaN(t)) candidatesTs.push(t);
      }
      if (Array.isArray(v.historico_harmonia) && v.historico_harmonia.length > 0) {
        for (const h of v.historico_harmonia) {
          if (h?.salvo_em) {
            const th = new Date(h.salvo_em).getTime();
            if (!Number.isNaN(th)) candidatesTs.push(th);
          }
        }
      }
      if (v.created_at) {
        const tc = new Date(v.created_at).getTime();
        if (!Number.isNaN(tc)) candidatesTs.push(tc);
      }
      return candidatesTs.length > 0 ? Math.max(...candidatesTs) : v.id || 0;
    };

    const sorted = [...vagas]
      .sort((a, b) => getModTimestamp(b) - getModTimestamp(a))
      .slice(0, 6);

    return sorted.map((v) => {
      const rawTitle = (v.nome_vaga || "Processo").trim();
      const shortLabel =
        rawTitle.length > 10 ? `${rawTitle.slice(0, 9).trim()}…` : rawTitle;
      const numCandidatos = Array.isArray(v.candidatos_associados)
        ? v.candidatos_associados.length
        : 0;
      const temSelecionado = Boolean(
        v.candidato_selecionado && v.candidato_selecionado.trim()
      );

      return {
        id: v.id,
        nome_vaga: rawTitle,
        eixoX: shortLabel,
        candidatos: numCandidatos,
        temSelecionado,
        candidato_selecionado: v.candidato_selecionado || null,
        departamento: v.departamento || "Geral",
        empresa: v.empresa || "Mundo Kan",
        senioridade: v.senioridade || "",
      };
    });
  }, [vagas]);

  const renderSidebarNavigationContent = (isCollapsed: boolean) => (
    <>
      {/* Top Brand + Search */}
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <img
              src="/icon-kantech.png"
              alt="KantechRH"
              className="h-8 w-8 rounded-lg object-cover shadow-xs shrink-0"
            />
            {!isCollapsed && (
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[15px] tracking-tight text-slate-900 dark:text-white">
                    Kantech<span className="text-[#ea580c]">RH</span>
                  </span>
                  <span className="rounded bg-[#18345B]/10 dark:bg-[#2563EB]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#18345B] dark:text-[#60A5FA]">
                    {isAdminMaster
                      ? "MASTER"
                      : String(authUser?.tenant_tier || "free")
                          .toUpperCase()
                          .replace(/_/g, " ")}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 leading-none">
                  Soft Skills & People Analytics
                </span>
              </div>
            )}
          </div>
        </div>

        {!isCollapsed && (
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              ref={sidebarSearchInputRef}
              type="text"
              inputMode="search"
              autoComplete="off"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSidebarQuery("");
                if (e.key === "Enter") {
                  if (sidebarSearchResults[0]) {
                    handleInspectTalento(sidebarSearchResults[0]);
                    setSidebarQuery("");
                    setMobileMenuOpen(false);
                  } else if (sidebarEquipeResults[0]) {
                    handleNavigateEquipe(sidebarEquipeResults[0].nome);
                    setSidebarQuery("");
                    setMobileMenuOpen(false);
                  }
                }
              }}
              placeholder="Buscar talento ou equipe..."
              className="h-9 w-full rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 pl-8 pr-10 text-base sm:text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#18345B]/20 focus:border-[#18345B]"
            />
            {sidebarQuery ? (
              <button
                type="button"
                onClick={() => setSidebarQuery("")}
                className="absolute right-2 top-2 inline-flex h-5 w-5 items-center justify-center rounded text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Limpar busca"
              >
                ✕
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2 top-2 inline-flex h-5 items-center gap-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 font-mono text-[10px] font-medium text-slate-400">
                ⌘K
              </kbd>
            )}
            {sidebarTerms.length > 0 && (
              <div className="absolute left-0 right-0 top-10 z-50 max-h-96 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-xl">
                {sidebarSearchResults.length === 0 &&
                sidebarEquipeResults.length === 0 ? (
                  <div className="px-2.5 py-2.5 text-[11px] text-slate-400 text-center">
                    Nenhum talento ou equipe encontrado para &ldquo;{sidebarQuery}&rdquo;.
                  </div>
                ) : (
                  <>
                    {sidebarSearchResults.length > 0 && (
                      <div>
                        <div className="px-2.5 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                          <span>Talentos</span>
                          <span>{sidebarSearchAllTalentos.length}</span>
                        </div>
                        {sidebarSearchResults.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              handleInspectTalento(t);
                              setSidebarQuery("");
                              setMobileMenuOpen(false);
                            }}
                            className="flex w-full flex-col items-start rounded-md px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate w-full">
                              {t.nome}
                            </span>
                            <span className="text-[10px] text-slate-400 truncate w-full">
                              {[t.cargo || t.profissao, t.departamento, t.kan_nome]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </button>
                        ))}
                        {sidebarSearchAllTalentos.length > sidebarSearchResults.length && (
                          <div className="px-2.5 py-1 text-[10px] text-slate-400 text-center">
                            +{sidebarSearchAllTalentos.length - sidebarSearchResults.length} talentos — refine a busca
                          </div>
                        )}
                      </div>
                    )}
                    {sidebarEquipeResults.length > 0 && (
                      <div
                        className={
                          sidebarSearchResults.length > 0
                            ? "mt-1 border-t border-slate-100 dark:border-slate-800 pt-1"
                            : ""
                        }
                      >
                        <div className="px-2.5 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                          <span>Equipes</span>
                          <span>{sidebarEquipeResults.length}</span>
                        </div>
                        {sidebarEquipeResults.map((eq) => (
                          <button
                            key={eq.id}
                            type="button"
                            onClick={() => {
                              handleNavigateEquipe(eq.nome);
                              setSidebarQuery("");
                              setMobileMenuOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {eq.nome}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {eq.membros.length} membros
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Menu */}
      <div className="flex-1 overflow-y-auto px-3 space-y-5">
        {/* Group 1: Dashboards */}
        <div>
          {!isCollapsed && (
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Dashboards
            </div>
          )}
          <nav className="space-y-0.5">
            <SidebarItem
              icon={<LayoutDashboard className="h-4 w-4" />}
              label="HR Overview (Home)"
              active={activeRoute === "Home"}
              collapsed={isCollapsed}
              badge="Ativo"
              badgeVariant="emerald"
              onClick={() => navigateTo("Home")}
            />
            <SidebarItem
              icon={<Compass className="h-4 w-4" />}
              label="Diagnósticos KAN"
              active={activeRoute === "Diagnósticos"}
              collapsed={isCollapsed}
              badge="IA"
              badgeVariant="orange"
              onClick={() => navigateTo("Diagnósticos")}
            />
            <SidebarItem
              icon={<BarChart3 className="h-4 w-4" />}
              label="People Analytics"
              active={activeRoute === "Analytics"}
              collapsed={isCollapsed}
              onClick={() => navigateTo("Analytics")}
            />
          </nav>
        </div>

        {/* Group 2: Cadastros & Análises */}
        <div>
          {!isCollapsed && (
            <button
              onClick={() => toggleGroup("CADASTROS")}
              className="flex w-full items-center justify-between px-2.5 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 hover:text-slate-600"
            >
              <span>Cadastros & Seleção</span>
              {openGroups.CADASTROS ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          {(openGroups.CADASTROS || isCollapsed) && (
            <nav className="space-y-0.5">
              <SidebarItem
                icon={<Users className="h-4 w-4" />}
                label="Talentos"
                active={activeRoute === "Talentos"}
                collapsed={isCollapsed}
                hasChevron
                onClick={() => navigateTo("Talentos")}
              />
              <SidebarItem
                icon={<UsersRound className="h-4 w-4" />}
                label="Equipes"
                active={activeRoute === "Equipes"}
                collapsed={isCollapsed}
                hasChevron
                onClick={() => navigateTo("Equipes")}
              />
              <SidebarItem
                icon={<UserCheck className="h-4 w-4" />}
                label="Processos Seletivos"
                active={activeRoute === "Processo seletivo"}
                collapsed={isCollapsed}
                badge="Match"
                badgeVariant="orange"
                onClick={() => navigateTo("Processo seletivo")}
              />
              <SidebarItem
                icon={<Briefcase className="h-4 w-4" />}
                label="Vagas"
                active={activeRoute === "Vagas"}
                collapsed={isCollapsed}
                hasChevron
                onClick={() => navigateTo("Vagas")}
              />
              <SidebarItem
                icon={<Network className="h-4 w-4" />}
                label="Organograma"
                active={activeRoute === "Empresa e Organograma"}
                collapsed={isCollapsed}
                hasChevron
                onClick={() => navigateTo("Empresa e Organograma")}
              />
            </nav>
          )}
        </div>

        {/* Group 3: Governança & Admin Master (Restrito ao Admin Master) */}
        {isAdminMaster && (
          <div>
            {!isCollapsed && (
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Governança & SaaS
              </div>
            )}
            <nav className="space-y-0.5">
              <SidebarItem
                icon={<Layers className="h-4 w-4" />}
                label="SaaS Multi-Tenant"
                active={activeRoute === "SaaS Multi-Tenant"}
                collapsed={isCollapsed}
                hasChevron
                onClick={() => navigateTo("SaaS Multi-Tenant")}
              />
              <SidebarItem
                icon={<ShieldCheck className="h-4 w-4" />}
                label="Painel de Controle"
                active={activeRoute === "Painel de Controle"}
                collapsed={isCollapsed}
                onClick={() => navigateTo("Painel de Controle")}
              />
            </nav>

            {/* Menu CRM abaixo de todos os menus — exclusivo para adminkan */}
            <div className="mt-3 border-t border-slate-200/80 dark:border-slate-800/80 pt-2.5">
              <SidebarItem
                icon={<Briefcase className="h-4 w-4 text-[#ea580c]" />}
                label="CRM"
                active={false}
                collapsed={isCollapsed}
                hasChevron
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (typeof window !== "undefined") {
                    window.location.href = "/crm?relogin=1";
                  }
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action: Selo discreto de 1 linha + Cadastrar Talento */}
      <div className="p-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
        {!isCollapsed ? (
          <>
            <div className="flex items-center justify-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 px-2.5 py-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="truncate">Motor KAN Ativo e Criptografado</span>
            </div>
            <Button
              onClick={() => navigateTo("Talentos")}
              className="w-full h-8 text-xs font-semibold bg-slate-900 hover:bg-[#18345B] dark:bg-[#2563EB] text-white rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              Cadastrar Talento
            </Button>
          </>
        ) : (
          <Button
            size="icon"
            onClick={() => navigateTo("Talentos")}
            className="w-full h-9 bg-[#18345B] text-white"
            title="Cadastrar Talento"
          >
            <Plus className="h-4 w-4" />
          </Button>
        )}
      </div>
    </>
  );

  if (authChecked && !authUser) {
    return (
      <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-slate-950 px-4 py-10 text-white">
        {/* Background radial glow */}
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, #18345B 0%, transparent 50%), radial-gradient(circle at 80% 80%, #ea580c 0%, transparent 45%)",
          }}
        />

        <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/90 p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          <div className="mb-6 flex flex-col items-center text-center">
            <img
              src="/icon-kantech.png"
              alt="KantechRH"
              className="mb-3 h-12 w-12 rounded-2xl object-cover shadow-lg ring-2 ring-[#ea580c]/40"
            />
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Kantech<span className="text-[#ea580c]">RH</span>
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Plataforma de Inteligência Comportamental & People Analytics
            </p>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {talentos.length} Perfis • {equipes.length} Equipes •{" "}
              {vagas.length} Processos Conectados
            </div>
          </div>

          <form onSubmit={(e) => handleLoginSubmit(e)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Usuário ou E-mail
              </label>
              <Input
                type="text"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="Digite seu usuário ou e-mail"
                className="h-10 border-slate-700 bg-slate-950/80 text-sm text-white placeholder:text-slate-500"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Senha de Acesso
              </label>
              <Input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Digite sua senha"
                className="h-10 border-slate-700 bg-slate-950/80 text-sm text-white placeholder:text-slate-500"
                autoComplete="current-password"
              />
            </div>

            {loginError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
                {loginError}
              </div>
            )}

            <Button
              type="submit"
              disabled={loginLoading}
              className="h-10 w-full bg-[#ea580c] text-xs font-bold uppercase tracking-wider text-white hover:bg-[#ea580c]/90"
            >
              <Lock className="mr-1.5 h-3.5 w-3.5" />
              {loginLoading ? "Autenticando..." : "Entrar no Sistema"}
            </Button>
          </form>

        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f8fafc] dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      {/* =====================================================================
          DESKTOP SIDEBAR (hidden on mobile, flex on md+)
      ====================================================================== */}
      <aside
        className={`${
          sidebarCollapsed ? "md:w-[72px]" : "md:w-[260px]"
        } hidden md:flex flex-col justify-between border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0d111d] transition-all duration-200 shrink-0 select-none z-20`}
      >
        {renderSidebarNavigationContent(sidebarCollapsed)}
      </aside>

      {/* =====================================================================
          MOBILE NAVIGATION SHEET (Shadcn UI Sheet sliding from Left)
      ====================================================================== */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="left"
          className="flex flex-col justify-between p-0 w-[280px] max-w-[85vw]"
        >
          <SheetTitle className="sr-only">
            Menu de Navegação KantechRH
          </SheetTitle>
          <SheetDescription className="sr-only">
            Navegue pelas seções de RH, Talentos, Equipes, Vagas e Analytics
          </SheetDescription>
          {renderSidebarNavigationContent(false)}
        </SheetContent>
      </Sheet>

      {/* =====================================================================
          MAIN WORKSPACE (Mobile Navbar + Desktop Topbar + Scrollable Content)
      ====================================================================== */}
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        {/* TOPBAR / MOBILE NAVBAR */}
        <header className="relative z-30 flex h-14 items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0d111d] px-4 md:px-6 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Hamburger Button (triggers Sheet) */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label="Abrir menu de navegação"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile Brand Logo */}
            <div className="flex md:hidden items-center gap-2 truncate">
              <img
                src="/icon-kantech.png"
                alt="KantechRH"
                className="h-7 w-7 rounded-lg object-cover shrink-0"
              />
              <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-white truncate">
                Kantech<span className="text-[#ea580c]">RH</span>
              </span>
            </div>

            {/* Desktop Sidebar Collapse Toggle */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              title="Alternar barra lateral"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            {/* Tenant Selector */}
            <div className="relative hidden sm:block">
              <button
                onClick={() => setTenantMenuOpen(!tenantMenuOpen)}
                className="flex items-center gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 px-2.5 md:px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 transition-colors"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedTenant.cor }}
                />
                <span className="font-semibold truncate max-w-[140px] md:max-w-none">
                  {selectedTenant.nome}
                </span>
                <span className="hidden lg:inline text-[10px] text-slate-400">
                  • {selectedTenant.plano}
                </span>
                <SlidersHorizontal className="h-3 w-3 text-slate-400 ml-1 shrink-0" />
              </button>

              {tenantMenuOpen && (
                <div className="absolute left-0 mt-1.5 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-lg z-50">
                  <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Alternar Empresa
                  </div>
                  {empresasTenantList.map((emp) => (
                    <button
                      key={emp.id}
                      onClick={() => {
                        setSelectedTenant(emp);
                        setTenantMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: emp.cor }}
                        />
                        <span className="font-medium">{emp.nome}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {emp.plano}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            <div
              className="hidden lg:flex items-center gap-2 rounded-full border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 px-2.5 py-1 text-[10px] font-medium text-slate-600 dark:text-slate-300"
              title="Status da plataforma"
            >
              <span className="flex items-center gap-1.5" title={`Plataforma Online (${talentos.length} perfis)`}>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    bffStatus.supabase === "online" &&
                    bffStatus.mamEngine === "online"
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                  }`}
                />
                Online
              </span>
            </div>

            <button
              onClick={() => navigateTo("Processo seletivo")}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#18345B] dark:text-[#60A5FA] hover:underline px-2 py-1"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#ea580c]" />
              Matching Seletivo
            </button>

            <button
              className="relative flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Notificações"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#ea580c]" />
            </button>

            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Alternar Modo Claro / Escuro"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Identidade KantechRH (#18345B & #ea580c)"
            >
              <Palette className="h-4 w-4 text-[#18345B] dark:text-[#60A5FA]" />
            </button>

            <div className="hidden sm:block h-5 w-[1px] bg-slate-200 dark:bg-slate-800 mx-0.5" />

            <div className="flex items-center gap-2.5 pl-0.5">
              <img
                src={talentos[0]?.avatar || "/images/kan_logo_header.png"}
                alt={authUser?.nome_completo || "Usuário"}
                className="h-8 w-8 rounded-full object-cover ring-2 ring-[#18345B]/20 shrink-0"
              />
              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-semibold leading-none">
                  {authUser?.nome_completo || "Admin Master KAN"}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                  ● {authUser?.direitos || "admin master"}
                </span>
              </div>
              <button
                onClick={handleLogout}
                title="Sair da conta"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 dark:border-slate-800 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* ===================================================================
            MAIN SCROLLABLE CONTENT AREA
        ==================================================================== */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto max-w-[1440px] space-y-6">
            {/* VIEW 1: HOME (HR Overview Executivo Compacto) */}
            {activeRoute === "Home" && (
              <>
                {/* 3 KPIs Superiores Compactos e Clicáveis (Mobile-First) */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => navigateTo("Talentos")}
                    className="group relative flex flex-col justify-between rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d111d] p-3 sm:px-4.5 sm:py-3.5 text-left shadow-2xs hover:border-[#0B0F19]/40 dark:hover:border-slate-600 transition-all"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                        <span className="sm:hidden">Perfis</span>
                        <span className="hidden sm:inline">Perfis Mapeados</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <Users className="h-3.5 w-3.5 text-[#0B0F19] dark:text-sky-400" />
                        <ArrowUpRight className="hidden sm:inline h-3.5 w-3.5 text-slate-300 group-hover:text-slate-700 dark:group-hover:text-white transition-colors" />
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                      <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                        {talentos.length}
                      </span>
                      <span className="hidden sm:inline text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        +14.2% mês
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo("Equipes")}
                    className="group relative flex flex-col justify-between rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d111d] p-3 sm:px-4.5 sm:py-3.5 text-left shadow-2xs hover:border-[#ea580c]/50 transition-all"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                        <span className="sm:hidden">Equipes</span>
                        <span className="hidden sm:inline">Equipes Cadastradas</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <Compass className="h-3.5 w-3.5 text-[#ea580c]" />
                        <ArrowUpRight className="hidden sm:inline h-3.5 w-3.5 text-slate-300 group-hover:text-[#ea580c] transition-colors" />
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                      <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                        {equipes.length}
                      </span>
                      <span className="hidden sm:inline text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Triângulos &amp; Harmonia
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo("Processo seletivo")}
                    className="group relative flex flex-col justify-between rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d111d] p-3 sm:px-4.5 sm:py-3.5 text-left shadow-2xs hover:border-emerald-500/50 transition-all"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                        <span className="sm:hidden">Processos</span>
                        <span className="hidden sm:inline">Processos Seletivos</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                        <ArrowUpRight className="hidden sm:inline h-3.5 w-3.5 text-slate-300 group-hover:text-emerald-600 transition-colors" />
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                      <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                        {vagas.filter((v) => !v.candidato_selecionado).length}
                        <span className="hidden sm:inline text-sm font-bold text-slate-500 ml-1">
                          Ativos
                        </span>
                      </span>
                      <span className="hidden sm:inline text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        94% Fit
                      </span>
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
                  {/* LEFT 8 COLUMNS: Gráfico Perfis e Categorias */}
                  <div className="xl:col-span-8 min-w-0">
                    <Card>
                      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-2">
                        <div>
                          <CardTitle className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                            Perfis e Categorias
                          </CardTitle>
                          <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
                            Talentos cadastrados na base — <span className="font-semibold text-slate-700 dark:text-slate-300">MundoKAN</span>
                          </CardDescription>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                            <span className="h-2.5 w-2.5 rounded-xs bg-[#E2E8F0] dark:bg-slate-700" />
                            Categoria Base
                          </span>
                          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                            <span className="h-2.5 w-2.5 rounded-xs bg-[#0B0F19] dark:bg-slate-400" />
                            Categoria Intermediária
                          </span>
                          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                            <span className="h-2.5 w-2.5 rounded-xs bg-[#0284C7]" />
                            Categoria Destaque
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <div className="h-[300px] sm:h-[380px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={chartPerfisCategorias}
                              barSize={38}
                              margin={{
                                top: 15,
                                right: 15,
                                left: -15,
                                bottom: 10,
                              }}
                            >
                              <CartesianGrid
                                strokeDasharray="3 3"
                                vertical={false}
                                stroke="rgba(148,163,184,0.2)"
                              />
                              <XAxis
                                dataKey="perfil"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: "#334155", fontWeight: 500 }}
                              />
                              <YAxis
                                axisLine={false}
                                tickLine={false}
                                domain={[0, 300]}
                                ticks={[0, 60, 120, 180, 240, 300]}
                                tick={{ fontSize: 12, fill: "#64748b" }}
                              />
                              <RechartsTooltip
                                cursor={{ fill: "rgba(11, 15, 25, 0.04)" }}
                                content={({ active, payload }) => {
                                  if (!active || !payload || !payload.length) return null;
                                  const d = payload[0].payload;
                                  return (
                                    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-3 shadow-xl backdrop-blur-md text-xs space-y-1.5 min-w-[150px]">
                                      <div className="font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1">
                                        {d.perfil}
                                      </div>
                                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                                        <div className="flex justify-between items-center py-0.5">
                                          <span className="flex items-center gap-1 text-[#0284C7] font-medium">
                                            <span className="h-2 w-2 rounded-full bg-[#0284C7]" />
                                            {d.cat3Nome}:
                                          </span>
                                          <span className="font-bold text-slate-800 dark:text-slate-100">{d.cat3Val}</span>
                                        </div>
                                        <div className="flex justify-between items-center py-0.5">
                                          <span className="flex items-center gap-1 text-[#0B0F19] dark:text-slate-300 font-medium">
                                            <span className="h-2 w-2 rounded-full bg-[#0B0F19] dark:bg-slate-400" />
                                            {d.cat2Nome}:
                                          </span>
                                          <span className="font-bold text-slate-800 dark:text-slate-100">{d.cat2Val}</span>
                                        </div>
                                        <div className="flex justify-between items-center py-0.5">
                                          <span className="flex items-center gap-1 text-slate-500 font-medium">
                                            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                                            {d.cat1Nome}:
                                          </span>
                                          <span className="font-bold text-slate-800 dark:text-slate-100">{d.cat1Val}</span>
                                        </div>
                                      </div>
                                      <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex justify-between font-bold text-slate-900 dark:text-white text-[12px]">
                                        <span>Total:</span>
                                        <span>{d.total}</span>
                                      </div>
                                    </div>
                                  );
                                }}
                              />
                              <Bar
                                dataKey="cat1Val"
                                stackId="perfis"
                                fill="#E2E8F0"
                                radius={[0, 0, 8, 8]}
                                className="dark:fill-slate-700"
                                name="Categoria Base"
                              />
                              <Bar
                                dataKey="cat2Val"
                                stackId="perfis"
                                fill="#0B0F19"
                                className="dark:fill-slate-400"
                                name="Categoria Intermediária"
                              />
                              <Bar
                                dataKey="cat3Val"
                                stackId="perfis"
                                fill="#0284C7"
                                radius={[8, 8, 0, 0]}
                                name="Categoria Destaque"
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* RIGHT 4 COLUMNS: Últimos Cadastros (Abas) + Candidatos por Processo Seletivo */}
                  <div className="xl:col-span-4 space-y-5">
                    <Card className="rounded-2xl border-slate-200/80 dark:border-slate-800 shadow-xs">
                      <CardHeader className="pb-2.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm font-bold text-slate-900 dark:text-white">
                            Últimos Cadastros
                          </CardTitle>
                          <button
                            type="button"
                            onClick={() =>
                              navigateTo(
                                homeUltimosTab === "talentos"
                                  ? "Talentos"
                                  : homeUltimosTab === "equipes"
                                  ? "Equipes"
                                  : "Processo seletivo"
                              )
                            }
                            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                          >
                            <span>Ver todos</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100/80 dark:bg-slate-900 p-0.5">
                          {(
                            [
                              { id: "talentos", label: "Talentos" },
                              { id: "equipes", label: "Equipes" },
                              { id: "processos", label: "Processos" },
                            ] as const
                          ).map((tb) => {
                            const active = homeUltimosTab === tb.id;
                            return (
                              <button
                                key={tb.id}
                                type="button"
                                onClick={() => setHomeUltimosTab(tb.id)}
                                className={`rounded-md py-1 text-[11px] font-semibold transition-all ${
                                  active
                                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                                }`}
                              >
                                {tb.label}
                              </button>
                            );
                          })}
                        </div>
                      </CardHeader>

                      <CardContent className="pt-0">
                        {homeUltimosTab === "talentos" && (
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {talentos.slice(0, 4).map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => handleInspectTalento(t)}
                                className="flex w-full items-center justify-between gap-2.5 py-2.5 text-left hover:bg-slate-50/80 dark:hover:bg-slate-900/50 rounded-lg px-1.5 -mx-1.5 transition-colors group"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={t.avatar}
                                    alt={t.nome}
                                    className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-[#0284C7]">
                                      {t.nome}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate">
                                      {t.profissao || t.cargo || "Especialista"}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                    {t.kan_nome}
                                  </span>
                                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-600" />
                                </div>
                              </button>
                            ))}
                            {talentos.length === 0 && (
                              <p className="py-6 text-center text-xs text-slate-400">
                                Nenhum talento cadastrado.
                              </p>
                            )}
                          </div>
                        )}

                        {homeUltimosTab === "equipes" && (
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {equipes.slice(0, 4).map((eq) => (
                              <button
                                key={eq.id}
                                type="button"
                                onClick={() => handleNavigateEquipe(eq.nome)}
                                className="flex w-full items-center justify-between gap-2.5 py-2.5 text-left hover:bg-slate-50/80 dark:hover:bg-slate-900/50 rounded-lg px-1.5 -mx-1.5 transition-colors group"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-slate-700 dark:text-slate-200 shrink-0">
                                    {eq.nome.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-[#0284C7]">
                                      {eq.nome}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate">
                                      {eq.membros.length} integrante(s) · {eq.departamento}
                                    </div>
                                  </div>
                                </div>
                                <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-600 shrink-0" />
                              </button>
                            ))}
                            {equipes.length === 0 && (
                              <p className="py-6 text-center text-xs text-slate-400">
                                Nenhuma equipe cadastrada.
                              </p>
                            )}
                          </div>
                        )}

                        {homeUltimosTab === "processos" && (
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {vagas.slice(0, 4).map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => handleAnalisarProcesso(v.id)}
                                className="flex w-full items-center justify-between gap-2.5 py-2.5 text-left hover:bg-slate-50/80 dark:hover:bg-slate-900/50 rounded-lg px-1.5 -mx-1.5 transition-colors group"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 dark:bg-orange-950/40 text-[#ea580c] shrink-0">
                                    <Briefcase className="h-4 w-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-[#0284C7]">
                                      {v.nome_vaga}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate">
                                      {v.departamento} · {v.candidatos_associados?.length || 0} shortlist
                                    </div>
                                  </div>
                                </div>
                                <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-600 shrink-0" />
                              </button>
                            ))}
                            {vagas.length === 0 && (
                              <p className="py-6 text-center text-xs text-slate-400">
                                Nenhum processo seletivo cadastrado.
                              </p>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Gráfico: Processos Seletivos (Últimos 6 Modificados) x Nº de Candidatos */}
                    <Card className="rounded-2xl border-slate-200/80 dark:border-slate-800 shadow-xs">
                      <CardHeader className="flex flex-row items-center justify-between pb-1">
                        <div>
                          <CardTitle className="text-sm font-semibold">
                            Candidatos por Processo Seletivo
                          </CardTitle>
                          <CardDescription className="text-[11px] text-slate-400">
                            Últimos 6 processos modificados
                          </CardDescription>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateTo("Processo seletivo")}
                          title="Ver todos os Processos Seletivos"
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 transition-colors"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </CardHeader>
                      <CardContent className="space-y-3.5 pt-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                              {chartProcessosSeletivos.reduce(
                                (acc, item) => acc + item.candidatos,
                                0
                              )}
                            </span>
                            <span className="text-xs text-slate-500">
                              candidato(s) nos últimos{" "}
                              {chartProcessosSeletivos.length} processos
                            </span>
                          </div>
                        </div>

                        {/* Legenda de Cores: Com Candidato Selecionado vs Em Aberto */}
                        <div className="flex flex-wrap items-center gap-3 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                            <span className="h-2.5 w-2.5 rounded-xs bg-[#10b981]" />
                            Candidato Selecionado
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                            <span className="h-2.5 w-2.5 rounded-xs bg-[#18345B] dark:bg-[#3b82f6]" />
                            Em Seleção (Aberto)
                          </span>
                        </div>

                        {chartProcessosSeletivos.length === 0 ? (
                          <div className="py-10 text-center text-xs text-slate-400">
                            Nenhum processo seletivo cadastrado.
                          </div>
                        ) : (
                          <div className="h-[225px] w-full pt-1">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                data={chartProcessosSeletivos}
                                barSize={28}
                                margin={{
                                  top: 10,
                                  right: 8,
                                  left: -22,
                                  bottom: 18,
                                }}
                              >
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  vertical={false}
                                  stroke="rgba(148,163,184,0.2)"
                                />
                                <XAxis
                                  dataKey="eixoX"
                                  axisLine={false}
                                  tickLine={false}
                                  interval={0}
                                  angle={-18}
                                  textAnchor="end"
                                  height={42}
                                  tick={{
                                    fontSize: 10,
                                    fill: "#64748b",
                                    fontWeight: 600,
                                  }}
                                />
                                <YAxis
                                  axisLine={false}
                                  tickLine={false}
                                  allowDecimals={false}
                                  tick={{ fontSize: 11, fill: "#64748b" }}
                                />
                                <RechartsTooltip
                                  cursor={{ fill: "rgba(24, 52, 91, 0.05)" }}
                                  content={({ active, payload }) => {
                                    if (!active || !payload || !payload.length) {
                                      return null;
                                    }
                                    const d = payload[0].payload as {
                                      id: number;
                                      nome_vaga: string;
                                      candidatos: number;
                                      temSelecionado: boolean;
                                      candidato_selecionado: string | null;
                                      departamento: string;
                                      empresa: string;
                                      senioridade: string;
                                    };
                                    return (
                                      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-3 shadow-xl backdrop-blur-md text-xs space-y-1.5 max-w-[230px]">
                                        <div className="font-bold text-slate-900 dark:text-white leading-snug">
                                          {d.nome_vaga}
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                          {d.empresa} • {d.departamento}
                                          {d.senioridade
                                            ? ` (${d.senioridade})`
                                            : ""}
                                        </div>
                                        <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                          <span className="text-slate-500">
                                            Nº de Candidatos:
                                          </span>
                                          <span className="font-extrabold text-slate-900 dark:text-white">
                                            {d.candidatos}
                                          </span>
                                        </div>
                                        {d.temSelecionado ? (
                                          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-2 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                            🏆 Selecionado:{" "}
                                            {d.candidato_selecionado}
                                          </div>
                                        ) : (
                                          <div className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                            ⏳ Em aberto (sem selecionado)
                                          </div>
                                        )}
                                      </div>
                                    );
                                  }}
                                />
                                <Bar
                                  dataKey="candidatos"
                                  radius={[6, 6, 0, 0]}
                                  className="cursor-pointer"
                                  onClick={(barData) => {
                                    if (barData?.id) {
                                      handleAnalisarProcesso(Number(barData.id));
                                    }
                                  }}
                                >
                                  {chartProcessosSeletivos.map((entry) => (
                                    <Cell
                                      key={`cell-proc-${entry.id}`}
                                      fill={
                                        entry.temSelecionado
                                          ? "#10b981"
                                          : theme === "dark"
                                          ? "#3b82f6"
                                          : "#18345B"
                                      }
                                    />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* RODAPÉ DA HOME: BANNER ROTATIVO DE CITAÇÕES DE RH & ARTIGOS (KANTECH BLOG) */}
                <HomeEditorialBanner />
              </>
            )}

            {/* VIEW 2: CADASTROS -> TALENTOS */}
            {activeRoute === "Talentos" && (
              <TalentosView
                talentos={talentos}
                setTalentos={setTalentos}
                equipes={equipes}
                vagas={vagas}
                onInspectTalento={handleInspectTalento}
                onNavigateEquipe={handleNavigateEquipe}
                onAnalisarProcesso={handleAnalisarProcesso}
              />
            )}

            {/* VIEW 3: CADASTROS -> EQUIPES & TRIÂNGULOS HARMÔNICOS */}
            {activeRoute === "Equipes" && (
              <EquipesView
                equipes={equipes}
                setEquipes={setEquipes}
                talentos={talentos}
                vagas={vagas}
                initialOpenEquipe={initialOpenEquipe}
                onInspectTalento={handleInspectTalento}
                onAnalisarProcesso={handleAnalisarProcesso}
              />
            )}

            {/* VIEW 4: CADASTROS -> VAGAS */}
            {activeRoute === "Vagas" && (
              <VagasView
                vagas={vagas}
                setVagas={setVagas}
                onAnalisarProcesso={handleAnalisarProcesso}
              />
            )}

            {/* VIEW 5: ANÁLISES -> PROCESSO SELETIVO (MATCHING + HARMONIA DE EQUIPE) */}
            {activeRoute === "Processo seletivo" && (
              <ProcessoSeletivoView
                vagas={vagas}
                setVagas={setVagas}
                talentos={talentos}
                equipes={equipes}
                selectedVagaId={selectedVagaId}
                setSelectedVagaId={setSelectedVagaId}
                onInspectTalento={handleInspectTalento}
                onGoToVagas={() => navigateTo("Vagas")}
              />
            )}

            {/* VIEW 6: DIAGNÓSTICOS COMPORTAMENTAIS (DIAGNÓSTICO AMPLIADO) */}
            {activeRoute === "Diagnósticos" && (
              <DiagnosticoAmpliadoView
                talentos={talentos}
                equipes={equipes}
                vagas={vagas}
                selectedTalento={selectedTalento}
                onSelectTalento={(t) => {
                  setSelectedTalento(t);
                  navigateTo("Diagnósticos", {
                    extraParams: { talento: t.codigo || t.id },
                    replace: true,
                  });
                }}
                onNavigateEquipe={handleNavigateEquipe}
                onAnalisarProcesso={handleAnalisarProcesso}
                showAdminSections={false}
              />
            )}

            {/* VIEW: PAINEL DE CONTROLE ADMINISTRATIVO & SAAS MULTI-TENANT */}
            {activeRoute === "Painel de Controle" && (
              <PainelControleView
                key="admin-main"
                talentos={talentos}
                setTalentos={setTalentos}
                equipes={equipes}
                initialTab="diagnostico_ampliado"
              />
            )}

            {activeRoute === "SaaS Multi-Tenant" && (
              <PainelControleView
                key="admin-saas"
                talentos={talentos}
                setTalentos={setTalentos}
                equipes={equipes}
                initialTab="usuarios_saas"
              />
            )}

            {/* VIEW: EMPRESA E ORGANOGRAMA */}
            {activeRoute === "Empresa e Organograma" && (
              <OrganogramaView
                talentos={talentos}
                setTalentos={setTalentos}
                equipes={equipes}
                setEquipes={setEquipes}
                vagas={vagas}
                onInspectTalento={handleInspectTalento}
                onAnalisarProcesso={handleAnalisarProcesso}
              />
            )}

            {/* VIEW: PEOPLE ANALYTICS */}
            {activeRoute === "Analytics" && (
              <PeopleAnalyticsView
                talentos={talentos}
                onInspectTalento={handleInspectTalento}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ============================================================================
   HELPER SUBCOMPONENTS
============================================================================ */
function SidebarItem({
  icon,
  label,
  active,
  collapsed,
  badge,
  badgeVariant = "emerald",
  hasChevron,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  collapsed?: boolean;
  badge?: string;
  badgeVariant?: "emerald" | "orange" | "purple";
  hasChevron?: boolean;
  onClick: () => void;
}) {
  const badgeClasses = {
    emerald:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    orange:
      "border-orange-500/30 bg-orange-500/10 text-[#ea580c] dark:text-orange-400",
    purple:
      "border-[#2563EB]/30 bg-[#2563EB]/10 text-[#18345B] dark:text-[#60A5FA]",
  }[badgeVariant];

  return (
    <button
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-all ${
        active
          ? "bg-slate-100/90 dark:bg-slate-800/90 text-[#18345B] dark:text-white font-semibold shadow-2xs"
          : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200"
      }`}
    >
      <div className="flex items-center gap-2.5 truncate">
        <span
          className={`${
            active
              ? "text-[#18345B] dark:text-[#60A5FA]"
              : "text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200"
          }`}
        >
          {icon}
        </span>
        {!collapsed && <span className="truncate">{label}</span>}
      </div>

      {!collapsed && (
        <div className="flex items-center gap-1">
          {badge && (
            <span
              className={`rounded-md border px-1.5 py-0.2 text-[10px] font-semibold ${badgeClasses}`}
            >
              {badge}
            </span>
          )}
          {hasChevron && (
            <ChevronRight className="h-3.5 w-3.5 text-slate-400 opacity-70" />
          )}
        </div>
      )}
    </button>
  );
}

function KpiMetricCard({
  title,
  value,
  trend,
  subtitle,
  accentColor,
  icon,
}: {
  title: string;
  value: string;
  trend: string;
  subtitle: string;
  accentColor: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="relative overflow-hidden p-5">
      <div
        className="absolute left-0 top-0 h-full w-1"
        style={{ backgroundColor: accentColor }}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100/80 dark:bg-slate-800">
          {icon}
        </div>
      </div>
      <div className="mt-2 flex items-baseline gap-2.5">
        <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {value}
        </span>
        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          {trend}
        </span>
      </div>
      <p className="mt-1 text-[11px] text-slate-400">{subtitle}</p>
    </Card>
  );
}
