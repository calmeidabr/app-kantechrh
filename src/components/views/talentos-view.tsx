"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Search,
  Plus,
  Camera,
  UploadCloud,
  Sparkles,
  Briefcase,
  UsersRound,
  Linkedin,
  Eye,
  Pencil,
  Trash2,
  X,
  Save,
  RotateCcw,
  CheckCircle2,
  Building2,
  MoreVertical,
  LayoutGrid,
  List,
  Copy,
  AlertTriangle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ExternalLink,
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
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  EMPRESAS_TENANT,
  DEPARTAMENTOS_OPCOES,
  type TalentoProfile,
  type EquipeData,
  type VagaData,
} from "@/lib/mock-data";

function validateBirthDateStr(raw?: string | null): {
  valid: boolean;
  day?: number;
  month?: number;
  year?: number;
  age?: number;
} {
  const s = (raw || "").trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (!match) return { valid: false };
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const now = new Date();
  const currentYear = now.getFullYear();
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1800 || year > currentYear) {
    return { valid: false };
  }
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return { valid: false };
  }
  let age = currentYear - year;
  const mDiff = now.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
    age -= 1;
  }
  return { valid: true, day, month, year, age: Math.max(0, age) };
}

function formatBirthDateFriendly(raw?: string | null): {
  label: string;
  compact: string;
  invalid: boolean;
} {
  const s = (raw || "").trim();
  if (!s) return { label: "—", compact: "—", invalid: false };
  const res = validateBirthDateStr(s);
  if (!res.valid || !res.year) {
    return { label: `Data inválida (${s})`, compact: "Data inválida", invalid: true };
  }
  const agePart =
    typeof res.age === "number" && res.age >= 0 && res.age <= 125
      ? ` (${res.age} anos)`
      : "";
  const compactAge =
    typeof res.age === "number" && res.age >= 0 && res.age <= 125
      ? ` (${res.age}a)`
      : "";
  return {
    label: `${res.year}${agePart}`,
    compact: `${res.year}${compactAge}`,
    invalid: false,
  };
}

function getKanBadgeStyle(kanNome?: string | null): string {
  const k = (kanNome || "").toLowerCase();
  if (k.includes("cria")) {
    return "text-[#0369A1] bg-[#F0F9FF] border-[#BAE6FD] dark:text-sky-300 dark:bg-sky-950/40 dark:border-sky-800/60";
  }
  if (k.includes("mov")) {
    return "text-[#B45309] bg-[#FFFBEB] border-[#FDE68A] dark:text-amber-300 dark:bg-amber-950/40 dark:border-amber-800/60";
  }
  return "text-[#047857] bg-[#ECFDF5] border-[#A7F3D0] dark:text-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800/60";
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

export function TalentosView({
  talentos,
  setTalentos,
  equipes,
  vagas = [],
  onInspectTalento,
  onNavigateEquipe,
  onAnalisarProcesso,
}: {
  talentos: TalentoProfile[];
  setTalentos: React.Dispatch<React.SetStateAction<TalentoProfile[]>>;
  equipes: EquipeData[];
  vagas?: VagaData[];
  onInspectTalento: (t: TalentoProfile) => void;
  onNavigateEquipe: (equipeNome: string) => void;
  onAnalisarProcesso?: (vagaId: number) => void;
}) {
  // Form state matching PROG/menus/talentos_menu.py
  const [cadNome, setCadNome] = useState("");
  const [cadData, setCadData] = useState("");
  const [cadProfissao, setCadProfissao] = useState("");
  const [cadGrupo, setCadGrupo] = useState("");
  const [cadEmpresa, setCadEmpresa] = useState(EMPRESAS_TENANT[0].nome);
  const [cadDepto, setCadDepto] = useState(DEPARTAMENTOS_OPCOES[1]);
  const [cadLinkedin, setCadLinkedin] = useState("");
  const [cadExp, setCadExp] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [limitReachedAlert, setLimitReachedAlert] = useState<{
    planName: string;
    currentCount: number;
    maxLimit: number;
    upgradeUrl: string;
    message: string;
  } | null>(null);

  // Cadastro form photo state
  const [cadFotoPreview, setCadFotoPreview] = useState<string | null>(null);
  const [cadFotoBase64, setCadFotoBase64] = useState<string | null>(null);
  const cadFileInputRef = useRef<HTMLInputElement>(null);

  // Dedicated Edit Modal State
  const [editingTalento, setEditingTalento] = useState<TalentoProfile | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editData, setEditData] = useState("");
  const [editProfissao, setEditProfissao] = useState("");
  const [editCargo, setEditCargo] = useState("");
  const [editGrupo, setEditGrupo] = useState("");
  const [editEmpresa, setEditEmpresa] = useState(EMPRESAS_TENANT[0].nome);
  const [editDepto, setEditDepto] = useState(DEPARTAMENTOS_OPCOES[1]);
  const [editLinkedin, setEditLinkedin] = useState("");
  const [editExp, setEditExp] = useState("");
  const [editFotoPreview, setEditFotoPreview] = useState<string | null>(null);
  const [editFotoBase64, setEditFotoBase64] = useState<string | null | undefined>(undefined);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const handleEditFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setToastMsg("⚠️ Selecione um arquivo de imagem válido (PNG, JPG, WEBP).");
      return;
    }

    try {
      setIsProcessingPhoto(true);
      const b64 = await processImageFile(file);
      setEditFotoPreview(b64);
      setEditFotoBase64(b64);
    } catch {
      setToastMsg("❌ Erro ao processar a foto. Tente outro arquivo.");
    } finally {
      setIsProcessingPhoto(false);
      if (editFileInputRef.current) {
        editFileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveEditPhoto = () => {
    setEditFotoPreview(null);
    setEditFotoBase64(""); // Empty string signals deletion in Supabase
  };

  const handleCadFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setToastMsg("⚠️ Selecione um arquivo de imagem válido (PNG, JPG, WEBP).");
      return;
    }

    try {
      const b64 = await processImageFile(file);
      setCadFotoPreview(b64);
      setCadFotoBase64(b64);
    } catch {
      setToastMsg("❌ Erro ao processar a foto.");
    } finally {
      if (cadFileInputRef.current) {
        cadFileInputRef.current.value = "";
      }
    }
  };

  const handleEditDateChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    let formatted = digits;
    if (digits.length > 2 && digits.length <= 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    } else if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    }
    setEditData(formatted);
  };

  const handleOpenEditModal = (t: TalentoProfile) => {
    setEditingTalento(t);
    setEditNome(t.nome);
    setEditData(t.data_nascimento);
    setEditProfissao(t.profissao);
    setEditCargo(t.cargo || t.profissao || "");
    setEditGrupo(t.grupo || "Geral");
    setEditEmpresa(t.empresa || EMPRESAS_TENANT[0].nome);
    setEditDepto(t.departamento || DEPARTAMENTOS_OPCOES[1]);
    setEditLinkedin(t.linkedin_url || "");
    setEditExp(t.experiencias || "");
    setEditFotoPreview(t.avatar || null);
    setEditFotoBase64(undefined);
  };

  const handleSaveModalEdit = async () => {
    if (!editingTalento) return;
    if (!editNome.trim()) {
      setToastMsg("⚠️ O campo 'Nome Completo' é obrigatório.");
      return;
    }
    if (!validateBirthDateStr(editData).valid) {
      setToastMsg("⚠️ Data de nascimento inválida. Informe uma data real no formato dd/mm/aaaa.");
      return;
    }

    setIsSavingEdit(true);
    setToastMsg("⏳ Atualizando e recalculando matriz comportamental no Supabase...");

    try {
      const editPayload: Record<string, unknown> = {
        id: editingTalento.id,
        originalNome: editingTalento.nome,
        nome: editNome.trim(),
        data_nascimento: editData,
        profissao: editProfissao || "Especialista Corporativo",
        cargo: editCargo || editProfissao || "Analista Sênior",
        grupo: editGrupo || "Geral",
        departamento: editDepto,
        empresa: editEmpresa,
        linkedin_url: editLinkedin,
        experiencias: editExp,
      };

      if (editFotoBase64 !== undefined) {
        editPayload.foto_base64 = editFotoBase64;
      }

      const res = await fetch("/api/talentos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editPayload),
      });

      const json = await res.json();
      if (!res.ok || json.error) {
        throw new Error(json.error || "Falha ao salvar alterações no Supabase.");
      }

      const c = json.calculated;
      let calcKanNum = editingTalento.kan_numero;
      let calcKanNome = editingTalento.kan_nome;
      let calcEstrutural = editingTalento.estrutural;
      let calcDirecionamento = editingTalento.direcionamento;
      let calcVertices = editingTalento.vertices_triangulo;
      let calcPerfis = editingTalento.perfis_lista;
      let calcCats = editingTalento.categorias_lista;
      let calcQuals = editingTalento.qualidades_lista;
      let calcScoresEixos: Record<string, number> | undefined =
        editingTalento.scores_eixos;

      if (c) {
        calcKanNum = Number(c.kan_numero) || calcKanNum;
        const kn = String(c.kan_nome || "").toLowerCase();
        calcKanNome = kn.includes("cria")
          ? "Criação"
          : kn.includes("mov")
          ? "Movimento"
          : "Finalidade";
        calcEstrutural = Number(c.estrutural) || calcEstrutural;
        calcDirecionamento = Number(c.direcionamento) || calcDirecionamento;
        if (Array.isArray(c.vertices_triangulo) && c.vertices_triangulo.length >= 3) {
          calcVertices = [
            Number(c.vertices_triangulo[0]),
            Number(c.vertices_triangulo[1]),
            Number(c.vertices_triangulo[2]),
          ];
        }
        const vr = c.valores_resumo || {};
        if (vr.perfil) {
          calcPerfis = String(vr.perfil).split(",").map((s: string) => s.trim()).filter(Boolean);
        }
        if (vr.categoria) {
          calcCats = String(vr.categoria).split(",").map((s: string) => s.trim()).filter(Boolean);
        }
        if (vr.qualidades) {
          calcQuals = String(vr.qualidades).split(",").map((s: string) => s.trim()).filter(Boolean);
        }
        if (c.scores_eixos && typeof c.scores_eixos === "object") {
          calcScoresEixos = c.scores_eixos as Record<string, number>;
        }
      }

      const cacheBust = Date.now();
      const updatedAvatar =
        editFotoBase64 !== undefined
          ? editFotoPreview || `/api/talentos/foto?id=${encodeURIComponent(editingTalento.id)}&nome=${encodeURIComponent(editNome.trim())}&t=${cacheBust}`
          : editingTalento.avatar;

      setTalentos((prev) =>
        prev.map((item) =>
          item.id === editingTalento.id || item.nome === editingTalento.nome
            ? {
                ...item,
                nome: editNome.trim(),
                data_nascimento: editData,
                profissao: editProfissao || item.profissao,
                cargo: editCargo || item.cargo,
                grupo: editGrupo || item.grupo,
                empresa: editEmpresa,
                departamento: editDepto,
                linkedin_url: editLinkedin,
                experiencias: editExp,
                avatar: updatedAvatar,
                foto_base64:
                  editFotoBase64 !== undefined
                    ? editFotoBase64 || undefined
                    : item.foto_base64,
                kan_numero: calcKanNum,
                kan_nome: calcKanNome,
                estrutural: calcEstrutural,
                direcionamento: calcDirecionamento,
                vertices_triangulo: calcVertices,
                perfis_lista: calcPerfis.length ? calcPerfis : item.perfis_lista,
                categorias_lista: calcCats.length ? calcCats : item.categorias_lista,
                qualidades_lista: calcQuals.length ? calcQuals : item.qualidades_lista,
                scores_eixos: calcScoresEixos || item.scores_eixos,
              }
            : item
        )
      );

      setToastMsg(`✅ Talento "${editNome.trim()}" atualizado com sucesso no Supabase!`);
      setEditingTalento(null);
    } catch (err) {
      setToastMsg(`❌ Erro ao salvar: ${err instanceof Error ? err.message : "Erro desconhecido"}`);
    } finally {
      setIsSavingEdit(false);
      setTimeout(() => setToastMsg(null), 4500);
    }
  };

  const [buscaTalento, setBuscaTalento] = useState("");
  const [ultimosConsultados, setUltimosConsultados] = useState<string[]>([
    "Cristiano Corrêa de Almeida",
    "Mariana Vasconcelos",
    "Rafael Mendonça",
    "Camila Albuquerque",
    "Lucas Bittencourt",
    "Beatriz Nogueira",
  ]);

  // DD/MM/AAAA auto-formatter identical to talentos_menu.py
  const handleDateChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    let formatted = digits;
    if (digits.length > 2 && digits.length <= 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    } else if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    }
    setCadData(formatted);
  };

  const handleLoadIntoForm = (t: TalentoProfile) => {
    handleOpenEditModal(t);
    setCadNome(t.nome);
    setCadData(t.data_nascimento);
    setCadProfissao(t.profissao);
    setCadGrupo(t.grupo);
    setCadEmpresa(t.empresa);
    setCadDepto(t.departamento);
    setCadLinkedin(t.linkedin_url || "");
    setCadExp(t.experiencias || "");
    if (!ultimosConsultados.includes(t.nome)) {
      setUltimosConsultados((prev) => [t.nome, ...prev].slice(0, 6));
    }
  };

  const handleClearForm = () => {
    setCadNome("");
    setCadData("");
    setCadProfissao("");
    setCadGrupo("");
    setCadEmpresa(EMPRESAS_TENANT[0].nome);
    setCadLinkedin("");
    setCadExp("");
    setCadFotoPreview(null);
    setCadFotoBase64(null);
    setCameraOpen(false);
  };

  const handleSimulateOcr = () => {
    setOcrLoading(true);
    setTimeout(() => {
      setCadNome("HENRIQUE MONTEIRO DE ALENCAR");
      setCadData("18/07/1990");
      setCadProfissao("Diretor de Operações");
      setCadGrupo("Executivo B2B");
      setCameraOpen(false);
      setOcrLoading(false);
      setToastMsg("✨ Dados extraídos do documento via Gemini 2.5 OCR!");
      setTimeout(() => setToastMsg(null), 4000);
    }, 900);
  };

  const handleSaveTalento = async () => {
    if (!cadNome.trim()) {
      setToastMsg("⚠️ O campo 'Nome Completo (Conforme certidão)' é obrigatório.");
      return;
    }
    if (!validateBirthDateStr(cadData).valid) {
      setToastMsg("⚠️ Data de nascimento inválida. Informe uma data real no formato dd/mm/aaaa.");
      return;
    }

    setToastMsg("⏳ Calculando matriz comportamental e salvando cadastro...");

    let calcKanNum = 9;
    let calcKanNome: "Criação" | "Movimento" | "Finalidade" = "Finalidade";
    let calcEstrutural = 3;
    let calcDirecionamento = 6;
    let calcVertices: [number, number, number] = [9, 3, 6];
    let calcPerfis = ["Lider", "Resultado", "Executor"];
    let calcCats = ["Realizador", "Analítico"];
    let calcQuals = ["Execução", "Organização", "Análise"];
    let calcScoresEixos: Record<string, number> | undefined = undefined;
    let savedRecordId = String(Date.now());
    let dbErrorMsg: string | null = null;

    try {
      const res = await fetch("/api/talentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: cadNome.trim(),
          data_nascimento: cadData,
          profissao: cadProfissao || "Especialista Corporativo",
          cargo: cadProfissao || "Especialista",
          grupo: cadGrupo || "Geral",
          departamento: cadDepto,
          empresa: cadEmpresa,
          linkedin_url: cadLinkedin,
          experiencias: cadExp,
          foto_base64: cadFotoBase64 || undefined,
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
              "Limite máximo de criação mensal do plano atingido. Faça o upgrade para continuar cadastrando novos talentos."
          ),
        });
        return;
      }
      if (!res.ok || json?.dbError) {
        dbErrorMsg = json?.dbError || json?.error || "Erro ao gravar na base de dados";
      }
      if (json?.savedRecord?.id) {
        savedRecordId = String(json.savedRecord.id);
      }
      const c = json?.calculation || json?.calculated;
      if (c) {
        calcKanNum = Number(c.kan_numero) || 9;
        const kn = String(c.kan_nome || "").toLowerCase();
        calcKanNome = kn.includes("cria")
          ? "Criação"
          : kn.includes("mov")
          ? "Movimento"
          : "Finalidade";
        calcEstrutural = Number(c.estrutural) || 4;
        calcDirecionamento = Number(c.direcionamento) || 1;
        if (Array.isArray(c.vertices_triangulo) && c.vertices_triangulo.length >= 3) {
          calcVertices = [
            Number(c.vertices_triangulo[0]),
            Number(c.vertices_triangulo[1]),
            Number(c.vertices_triangulo[2]),
          ];
        }
        const vr = c.valores_resumo || {};
        if (vr.perfil) {
          calcPerfis = String(vr.perfil).split(",").map((s: string) => s.trim()).filter(Boolean);
        }
        if (vr.categoria) {
          calcCats = String(vr.categoria).split(",").map((s: string) => s.trim()).filter(Boolean);
        }
        if (vr.qualidades) {
          calcQuals = String(vr.qualidades).split(",").map((s: string) => s.trim()).filter(Boolean);
        }
        if (c.scores_eixos && typeof c.scores_eixos === "object") {
          calcScoresEixos = c.scores_eixos as Record<string, number>;
        }
      }
    } catch (err: any) {
      dbErrorMsg = err?.message || "Falha de conexão ao salvar";
    }

    const exists = talentos.find(
      (t) => t.nome.toLowerCase() === cadNome.trim().toLowerCase()
    );

    if (exists) {
      setTalentos((prev) =>
        prev.map((item) =>
          item.id === exists.id
            ? {
                ...item,
                id: savedRecordId || item.id,
                nome: cadNome.trim(),
                data_nascimento: cadData,
                profissao: cadProfissao || item.profissao,
                grupo: cadGrupo || item.grupo,
                empresa: cadEmpresa,
                departamento: cadDepto,
                linkedin_url: cadLinkedin,
                experiencias: cadExp,
                kan_numero: calcKanNum,
                kan_nome: calcKanNome,
                estrutural: calcEstrutural,
                direcionamento: calcDirecionamento,
                vertices_triangulo: calcVertices,
                perfis_lista: calcPerfis.length ? calcPerfis : item.perfis_lista,
                categorias_lista: calcCats.length ? calcCats : item.categorias_lista,
                qualidades_lista: calcQuals.length ? calcQuals : item.qualidades_lista,
                scores_eixos: calcScoresEixos || item.scores_eixos,
              }
            : item
        )
      );
      setToastMsg(
        dbErrorMsg
          ? `⚠️ Calculado localmente, mas houve aviso na base: ${dbErrorMsg}`
          : `✅ Cadastro de "${cadNome.trim()}" recalculado (KAN: ${calcKanNome}) e salvo na base!`
      );
    } else {
      const novo: TalentoProfile = {
        id: savedRecordId,
        codigo: String(Math.floor(10000000 + Math.random() * 90000000)),
        nome: cadNome.trim(),
        email: `${cadNome.trim().split(" ")[0].toLowerCase()}@kantechrh.com.br`,
        data_nascimento: cadData,
        profissao: cadProfissao || "Especialista Corporativo",
        cargo: cadProfissao || "Especialista",
        grupo: cadGrupo || "Geral",
        departamento: cadDepto,
        empresa: cadEmpresa,
        status: "Ativo",
        avatar:
          cadFotoPreview || `/api/talentos/foto?nome=${encodeURIComponent(cadNome.trim())}`,
        foto_base64: cadFotoBase64 || undefined,
        linkedin_url: cadLinkedin,
        experiencias: cadExp,
        kan_numero: calcKanNum,
        kan_nome: calcKanNome,
        estrutural: calcEstrutural,
        direcionamento: calcDirecionamento,
        perfil_dominante: `${calcPerfis[0] || "Líder"} ${calcCats[0] || "Realizador"}`,
        perfis_lista: calcPerfis,
        categorias_lista: calcCats,
        qualidades_lista: calcQuals,
        vertices_triangulo: calcVertices,
        aderencia_vaga: 91,
        indicadores_perfil: TALENTOS_MOCK_FALLBACK_IND,
        soft_skills: TALENTOS_MOCK_FALLBACK_SKILLS,
        ai_diagnosis: [
          `Perfil processado pelo motor comportamental KAN: KAN ${calcKanNome} e vetores comportamentais ${calcPerfis.join(", ")}.`,
        ],
        scores_eixos: calcScoresEixos,
      };
      setTalentos((prev) => [novo, ...prev]);
      setUltimosConsultados((prev) => [novo.nome, ...prev].slice(0, 6));
      setToastMsg(
        dbErrorMsg
          ? `⚠️ Calculado localmente, mas houve aviso na base: ${dbErrorMsg}`
          : `✅ Talento "${novo.nome}" calculado (KAN: ${calcKanNome}) e salvo na base!`
      );
    }
    setTimeout(() => setToastMsg(null), 4500);
  };

  // Find teams that the currently loaded talent belongs to
  const equipesDoTalentoAtual = cadNome.trim()
    ? equipes.filter((eq) =>
        eq.membros.some(
          (m) => m.nome.trim().toLowerCase() === cadNome.trim().toLowerCase()
        )
      )
    : [];

  const [visibleCount, setVisibleCount] = useState(27);
  const [filtroKan, setFiltroKan] = useState<string>("TODOS");
  const [filtroEquipe, setFiltroEquipe] = useState<string>("TODAS");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortCol, setSortCol] = useState<"nome" | "cargo" | "kan" | "equipe">("nome");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [openMenuTalentoId, setOpenMenuTalentoId] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuTalentoId) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-talent-menu-root]")) return;
      setOpenMenuTalentoId(null);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuTalentoId(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [openMenuTalentoId]);

  const normText = (s?: string | null) =>
    (s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const getEquipesDoTalento = (t: TalentoProfile) => {
    const tNomeNorm = normText(t.nome);
    return equipes.filter((eq) =>
      eq.membros.some((m) => {
        const mNorm = normText(m.nome);
        return (
          mNorm === tNomeNorm ||
          (tNomeNorm.length > 5 && mNorm.includes(tNomeNorm)) ||
          (mNorm.length > 5 && tNomeNorm.includes(mNorm))
        );
      })
    );
  };

  const getProcessosDoTalento = (t: TalentoProfile) => {
    const tNomeNorm = normText(t.nome);
    return vagas.filter((v) =>
      (v.candidatos_associados || []).some((c) => normText(c) === tNomeNorm)
    );
  };

  const handleCopyTalentoId = (t: TalentoProfile) => {
    const idText = t.codigo || t.id;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(String(idText)).catch(() => {});
    }
    setOpenMenuTalentoId(null);
    setToastMsg(`✅ ID #${idText} (${t.nome}) copiado para a área de transferência!`);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const toggleSort = (col: "nome" | "cargo" | "kan" | "equipe") => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  };

  const equipesOrdenadas = useMemo(
    () => [...equipes].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [equipes]
  );

  const queryTalento = normText(buscaTalento);

  // Filter talents for directory (grid + list)
  const talentosFiltrados = talentos
    .filter((t) => {
      if (filtroKan !== "TODOS" && normText(t.kan_nome) !== normText(filtroKan)) {
        return false;
      }
      if (filtroEquipe !== "TODAS") {
        const eqs = getEquipesDoTalento(t);
        if (filtroEquipe === "__COM_EQUIPE__") {
          if (eqs.length === 0) return false;
        } else if (filtroEquipe === "__SEM_EQUIPE__") {
          if (eqs.length > 0) return false;
        } else if (!eqs.some((eq) => eq.nome === filtroEquipe)) {
          return false;
        }
      }
      if (!queryTalento) {
        return true;
      }
      const tokens = queryTalento.split(/\s+/).filter(Boolean);
      const empNorm =
        normText(t.empresa) !== "mundo kan" ? normText(t.empresa) : "";
      const searchable = normText(
        `${t.nome} ${t.profissao} ${t.cargo} ${t.grupo} ${t.departamento} ${t.kan_nome} ${t.codigo} ${empNorm}`
      );
      return tokens.every((tk) => searchable.includes(tk));
    })
    .sort((a, b) => {
      if (queryTalento) {
        const na = normText(a.nome);
        const nb = normText(b.nome);
        const startA = na.startsWith(queryTalento) ? 1 : 0;
        const startB = nb.startsWith(queryTalento) ? 1 : 0;
        if (startA !== startB) return startB - startA;
        const incA = na.includes(queryTalento) ? 1 : 0;
        const incB = nb.includes(queryTalento) ? 1 : 0;
        if (incA !== incB) return incB - incA;
        return na.localeCompare(nb, "pt-BR");
      }
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortCol === "nome") {
        return a.nome.localeCompare(b.nome, "pt-BR") * dir;
      }
      if (sortCol === "cargo") {
        return (a.profissao || a.cargo || "").localeCompare(b.profissao || b.cargo || "", "pt-BR") * dir;
      }
      if (sortCol === "kan") {
        return (a.kan_nome || "").localeCompare(b.kan_nome || "", "pt-BR") * dir;
      }
      const eqA = getEquipesDoTalento(a)[0]?.nome || "zzz";
      const eqB = getEquipesDoTalento(b)[0]?.nome || "zzz";
      return eqA.localeCompare(eqB, "pt-BR") * dir;
    });

  const talentosExibidos = talentosFiltrados.slice(0, visibleCount);
  const hasActiveFilters =
    Boolean(buscaTalento.trim()) ||
    filtroKan !== "TODOS" ||
    filtroEquipe !== "TODAS";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="purple">Cadastros • Base Sincronizada</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-1">
            Cadastro e Consulta de Talentos
          </h1>
          <p className="text-xs text-slate-500">
            Cadastre talentos manualmente ou via leitura OCR de documento por IA e consulte seus vínculos de equipe.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleClearForm}>
            <RotateCcw className="h-3.5 w-3.5" />
            Limpar / Novo
          </Button>
          <Button
            variant="orange"
            size="sm"
            onClick={() => setCameraOpen(!cameraOpen)}
          >
            <Camera className="h-3.5 w-3.5" />
            {cameraOpen ? "Fechar Leitor OCR" : "Leitura de Documento IA (OCR)"}
          </Button>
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
                Você atingiu o limite de {limitReachedAlert.maxLimit} talento(s) criados no mês ({limitReachedAlert.currentCount}/{limitReachedAlert.maxLimit})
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
              onClick={() => setLimitReachedAlert(null)}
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
          <button onClick={() => setToastMsg(null)} className="text-slate-400">
            ✕
          </button>
        </div>
      )}

      {/* ===================================================================
          FORMULÁRIO: NOVO CADASTRO / EDIÇÃO DE TALENTO
      ==================================================================== */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>
                {cadNome ? `Editando / Consultando: ${cadNome}` : "Novo Cadastro de Talento"}
              </CardTitle>
              <CardDescription>
                Preencha os dados cadastrais para processar automaticamente o Mapa e o Perfil Comportamental.
              </CardDescription>
            </div>
            {cadNome && (
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" />
                Perfil Sincronizado
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Camera / OCR Dropzone Drawer */}
          {cameraOpen && (
            <div className="rounded-2xl border-2 border-dashed border-[#ea580c]/50 bg-orange-500/5 p-6 text-center space-y-3">
              <UploadCloud className="mx-auto h-8 w-8 text-[#ea580c]" />
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Leitura Automática de RG / CNH via Gemini 2.5 Flash
                </h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-0.5">
                  Tire uma foto legível ou envie a imagem do documento brasileiro para extrair automaticamente o Nome Completo de Registro e a Data de Nascimento.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-1">
                <Button
                  size="sm"
                  variant="orange"
                  onClick={handleSimulateOcr}
                  disabled={ocrLoading}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {ocrLoading
                    ? "Extraindo com Gemini 2.5..."
                    : "Simular Extração OCR Instantânea"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCameraOpen(false)}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}

          {/* Row 1: Nome Completo, Data de Nascimento, Foto */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-6 space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nome Completo (Conforme certidão de nascimento) *
              </label>
              <Input
                value={cadNome}
                onChange={(e) => setCadNome(e.target.value)}
                placeholder="Ex.: CRISTIANO CORRÊA DE ALMEIDA"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Data de Nascimento *
              </label>
              <Input
                value={cadData}
                onChange={(e) => handleDateChange(e.target.value)}
                placeholder="dd/mm/aaaa"
                maxLength={10}
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Foto do Perfil (Opcional)
              </label>
              <div className="flex items-center gap-2">
                <input
                  ref={cadFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleCadFileSelect}
                />
                <button
                  type="button"
                  onClick={() => cadFileInputRef.current?.click()}
                  className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 truncate"
                >
                  <UploadCloud className="h-3.5 w-3.5 text-[#18345B] shrink-0" />
                  <span className="truncate">{cadFotoPreview ? "Foto selecionada" : "Carregar PNG/JPG"}</span>
                </button>
                {cadFotoPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setCadFotoPreview(null);
                      setCadFotoBase64(null);
                    }}
                    title="Remover foto"
                    className="h-9 w-9 shrink-0 flex items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Row 2: Profissão, Grupo, Empresa, Departamento, LinkedIn */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Profissão / Cargo
              </label>
              <Input
                value={cadProfissao}
                onChange={(e) => setCadProfissao(e.target.value)}
                placeholder="Ex.: Head de Produto"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Grupo / Tag (Opcional)
              </label>
              <Input
                value={cadGrupo}
                onChange={(e) => setCadGrupo(e.target.value)}
                placeholder="Ex.: Board Executivo"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Empresa Associada
              </label>
              <select
                value={cadEmpresa}
                onChange={(e) => setCadEmpresa(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#18345B]"
              >
                <option value="Nenhuma / Não associada">
                  Nenhuma / Não associada
                </option>
                {EMPRESAS_TENANT.map((emp) => (
                  <option key={emp.id} value={emp.nome}>
                    {emp.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Departamento
              </label>
              <select
                value={cadDepto}
                onChange={(e) => setCadDepto(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#18345B]"
              >
                {DEPARTAMENTOS_OPCOES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                LinkedIn (URL)
              </label>
              <Input
                value={cadLinkedin}
                onChange={(e) => setCadLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/..."
              />
            </div>
          </div>

          {/* Row 3: Experiências Profissionais / Bio */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Experiências Profissionais / Bio Executiva (Contexto para o Diagnóstico IA)
            </label>
            <textarea
              value={cadExp}
              onChange={(e) => setCadExp(e.target.value)}
              rows={2}
              placeholder="Resumo de experiências, certificações e histórico de liderança para enriquecer a análise com IA..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-card p-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#18345B]"
            />
          </div>

          {/* Equipes das quais este talento faz parte (Exact feature from talentos_menu.py) */}
          {cadNome.trim() && (
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <UsersRound className="h-4 w-4 text-[#18345B] dark:text-[#60A5FA]" />
                  Equipes das quais este talento faz parte:
                </span>
                {equipesDoTalentoAtual.length > 0 ? (
                  equipesDoTalentoAtual.map((eq) => (
                    <button
                      key={eq.id}
                      onClick={() => onNavigateEquipe(eq.nome)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#18345B]/25 bg-[#18345B]/10 dark:bg-[#2563EB]/20 px-2.5 py-1 text-xs font-semibold text-[#18345B] dark:text-[#60A5FA] hover:bg-[#18345B] hover:text-white transition-colors"
                    >
                      <span>{eq.nome}</span>
                    </button>
                  ))
                ) : (
                  <span className="text-xs text-slate-400 italic">
                    Este talento ainda não pertence a nenhuma equipe cadastrada.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between border-t border-slate-200/80 dark:border-slate-800 pt-4">
            <div className="flex items-center gap-2.5">
              <Button onClick={handleSaveTalento}>
                <Plus className="h-4 w-4" />
                Salvar Talento & Calcular Mapa
              </Button>
              <Button variant="outline" onClick={handleClearForm}>
                Novo / Limpar
              </Button>
            </div>

            {cadNome && (
              <Button
                variant="outline"
                onClick={() => {
                  const found = talentos.find(
                    (t) => t.nome.toLowerCase() === cadNome.trim().toLowerCase()
                  );
                  if (found) onInspectTalento(found);
                }}
              >
                <Eye className="h-4 w-4 text-[#ea580c]" />
                Abrir Diagnóstico Completo
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ===================================================================
          DIRETÓRIO DE TALENTOS CADASTRADOS (GRADE COMPACTA + VISÃO LISTA)
      ==================================================================== */}
      <div className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="flex items-baseline gap-2">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Talentos Cadastrados
            </h2>
            <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {talentos.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {hasActiveFilters
              ? `Resultados filtrados: ${talentosFiltrados.length} de ${talentos.length} perfis`
              : `Exibindo ${talentosExibidos.length} de ${talentosFiltrados.length} talentos`}
          </p>
        </div>

        {/* Barra de Ferramentas Única: Busca + Filtro KAN + Filtro Equipe + Grade/Lista */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={buscaTalento}
              onChange={(e) => {
                setBuscaTalento(e.target.value);
                setVisibleCount(27);
              }}
              placeholder="Buscar por nome, cargo, grupo ou ID..."
              className="pl-9 pr-8 h-9 text-xs"
            />
            {buscaTalento && (
              <button
                type="button"
                onClick={() => {
                  setBuscaTalento("");
                  setVisibleCount(27);
                }}
                className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
                title="Limpar busca"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filtroKan}
              onChange={(e) => {
                setFiltroKan(e.target.value);
                setVisibleCount(27);
              }}
              aria-label="Filtrar por KAN"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0B0F19]"
            >
              <option value="TODOS">KAN: Todos</option>
              <option value="Criação">KAN: Criação</option>
              <option value="Movimento">KAN: Movimento</option>
              <option value="Finalidade">KAN: Finalidade</option>
            </select>

            <SearchableSelect
              className="w-full sm:w-52"
              ariaLabel="Filtrar por Equipe"
              placeholder="Filtrar equipe..."
              emptyMessage="Nenhuma equipe encontrada."
              value={filtroEquipe}
              clearable
              clearValue="TODAS"
              options={[
                { value: "TODAS", label: "Equipe: Todas" },
                { value: "__COM_EQUIPE__", label: "Com equipe vinculada" },
                { value: "__SEM_EQUIPE__", label: "Sem equipe" },
                ...equipesOrdenadas.map((eq) => ({
                  value: eq.nome,
                  label: eq.nome,
                  sublabel: `${eq.membros.length}`,
                  searchText: [eq.empresa, eq.departamento]
                    .filter(Boolean)
                    .join(" "),
                })),
              ]}
              onChange={(val) => {
                setFiltroEquipe(val || "TODAS");
                setVisibleCount(27);
              }}
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setBuscaTalento("");
                  setFiltroKan("TODOS");
                  setFiltroEquipe("TODAS");
                  setVisibleCount(27);
                }}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                Limpar
              </button>
            )}

            {/* Alternador de visão: Grade | Lista */}
            <div
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-0.5"
              role="group"
              aria-label="Alternar modo de visualização"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                  viewMode === "grid"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Grade</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                  viewMode === "list"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Lista</span>
              </button>
            </div>
          </div>
        </div>

        {talentosExibidos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] py-12 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Nenhum talento encontrado para os filtros aplicados.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Ajuste a busca ou limpe os filtros de KAN e Equipe.
            </p>
          </div>
        ) : viewMode === "grid" ? (
          /* VISÃO GRADE: 3 COLUNAS COMPACTAS COM ALTURA UNIFORME */
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {talentosExibidos.map((t) => {
              const membroDe = getEquipesDoTalento(t);
              const processosDoTalento = getProcessosDoTalento(t);
              const birth = formatBirthDateFriendly(t.data_nascimento);
              const menuOpen = openMenuTalentoId === t.id;
              const cargoTexto = t.profissao || t.cargo || "Profissional";
              const grupoTexto = t.grupo || t.departamento || t.empresa || "Geral";

              return (
                <div
                  key={t.id}
                  className="relative flex min-h-[162px] flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  {/* TOPO: IDENTIDADE (44px) + BADGE KAN */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={t.avatar}
                        alt={t.nome}
                        width={44}
                        height={44}
                        className="h-11 w-11 shrink-0 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 object-cover"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => onInspectTalento(t)}
                            title={t.nome}
                            className="truncate text-[14.5px] font-bold leading-snug text-[#0B0F19] dark:text-white hover:text-[#18345B] dark:hover:text-sky-400 text-left"
                          >
                            {t.nome}
                          </button>
                          {t.linkedin_url && (
                            <a
                              href={t.linkedin_url}
                              target="_blank"
                              rel="noreferrer"
                              title="Abrir LinkedIn"
                              className="shrink-0 text-[#0A66C2] dark:text-sky-400 hover:opacity-80"
                            >
                              <Linkedin className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                        <div
                          className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400"
                          title={`${cargoTexto} · ${grupoTexto}`}
                        >
                          {cargoTexto} · {grupoTexto}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getKanBadgeStyle(
                        t.kan_nome
                      )}`}
                    >
                      KAN: {t.kan_nome}
                    </span>
                  </div>

                  {/* MEIO: STATUS DE EQUIPE + METADADO COMPACTO (ALTURA UNIFORME) */}
                  <div className="my-3 flex items-center justify-between gap-2 text-[11.5px]">
                    <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                      {membroDe.length > 0 ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onNavigateEquipe(membroDe[0].nome)}
                            title={`Ver equipe ${membroDe[0].nome}`}
                            className="truncate max-w-[155px] rounded-md bg-[#EFF6FF] dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-800/60 px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                          >
                            {membroDe[0].nome}
                          </button>
                          {membroDe.length > 1 && (
                            <span
                              title={membroDe.map((e) => e.nome).join(", ")}
                              className="shrink-0 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300"
                            >
                              +{membroDe.length - 1}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Sem equipe
                        </span>
                      )}
                      {processosDoTalento.length > 0 && (
                        <span
                          title={`${processosDoTalento.length} processo(s) seletivo(s)`}
                          className="shrink-0 rounded-md bg-orange-50 dark:bg-orange-950/40 border border-orange-200/60 dark:border-orange-800/50 px-1.5 py-0.5 text-[10px] font-semibold text-[#ea580c] dark:text-orange-300"
                        >
                          {processosDoTalento.length} proc.
                        </span>
                      )}
                    </div>

                    {birth.invalid ? (
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(t)}
                        title={`${birth.label} — Clique para corrigir no cadastro`}
                        className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                      >
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>Data inválida</span>
                      </button>
                    ) : (
                      <span
                        title={`Nascimento: ${t.data_nascimento}`}
                        className="shrink-0 text-[11px] font-medium text-slate-400 dark:text-slate-500"
                      >
                        {birth.compact}
                      </span>
                    )}
                  </div>

                  {/* RODAPÉ LIMPO: 1 AÇÃO PRIMÁRIA + MENU SECUNDÁRIO ⋮ */}
                  <div className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-800/80 pt-2.5">
                    <button
                      type="button"
                      onClick={() => onInspectTalento(t)}
                      className="flex-1 inline-flex h-[34px] items-center justify-center gap-1.5 rounded-lg bg-[#0B0F19] hover:bg-[#1E293B] dark:bg-slate-100 dark:hover:bg-white dark:text-[#0B0F19] px-3 text-xs font-semibold text-white transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" />
                      <span>Ver Diagnóstico</span>
                    </button>

                    <div className="relative" data-talent-menu-root>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuTalentoId(menuOpen ? null : t.id)
                        }
                        title="Mais ações"
                        aria-label={`Mais ações para ${t.nome}`}
                        aria-expanded={menuOpen}
                        className={`inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border text-slate-600 dark:text-slate-300 transition-colors ${
                          menuOpen
                            ? "border-slate-400 bg-slate-100 dark:border-slate-600 dark:bg-slate-800"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {menuOpen && (
                        <div className="absolute right-0 bottom-10 z-40 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuTalentoId(null);
                              handleOpenEditModal(t);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5 text-slate-500" />
                            <span>Editar Cadastro</span>
                          </button>

                          {membroDe.length > 0 ? (
                            membroDe.map((eq) => (
                              <button
                                key={eq.id}
                                type="button"
                                onClick={() => {
                                  setOpenMenuTalentoId(null);
                                  onNavigateEquipe(eq.nome);
                                }}
                                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <span className="flex items-center gap-2 truncate">
                                  <UsersRound className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
                                  <span className="truncate">Equipe: {eq.nome}</span>
                                </span>
                                <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                              </button>
                            ))
                          ) : (
                            <div className="flex items-center gap-2 px-2.5 py-2 text-slate-400">
                              <UsersRound className="h-3.5 w-3.5 shrink-0" />
                              <span>Sem equipe vinculada</span>
                            </div>
                          )}

                          {processosDoTalento.length > 0 ? (
                            processosDoTalento.map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => {
                                  setOpenMenuTalentoId(null);
                                  if (onAnalisarProcesso) onAnalisarProcesso(v.id);
                                }}
                                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <span className="flex items-center gap-2 truncate">
                                  <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#ea580c]" />
                                  <span className="truncate">Processo: {v.nome_vaga}</span>
                                </span>
                                <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                              </button>
                            ))
                          ) : (
                            <div className="flex items-center gap-2 px-2.5 py-2 text-slate-400">
                              <Briefcase className="h-3.5 w-3.5 shrink-0" />
                              <span>Nenhum processo seletivo</span>
                            </div>
                          )}

                          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                          <button
                            type="button"
                            onClick={() => handleCopyTalentoId(t)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <span className="flex items-center gap-2">
                              <Copy className="h-3.5 w-3.5 text-slate-400" />
                              <span>Copiar ID</span>
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              #{t.codigo || t.id}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* VISÃO LISTA / TABELA EXECUTIVA COMPACTA COM ORDENAÇÃO POR COLUNA */
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d111d] shadow-2xs">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pl-4 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("nome")}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Talento</span>
                      {sortCol === "nome" ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      )}
                    </button>
                  </th>
                  <th className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSort("cargo")}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Cargo · Grupo</span>
                      {sortCol === "cargo" ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      )}
                    </button>
                  </th>
                  <th className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSort("kan")}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>KAN</span>
                      {sortCol === "kan" ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      )}
                    </button>
                  </th>
                  <th className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSort("equipe")}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Equipe</span>
                      {sortCol === "equipe" ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      )}
                    </button>
                  </th>
                  <th className="px-3 py-2.5">Nascimento</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {talentosExibidos.map((t) => {
                  const membroDe = getEquipesDoTalento(t);
                  const processosDoTalento = getProcessosDoTalento(t);
                  const birth = formatBirthDateFriendly(t.data_nascimento);
                  const menuOpen = openMenuTalentoId === t.id;
                  const cargoTexto = t.profissao || t.cargo || "Profissional";
                  const grupoTexto = t.grupo || t.departamento || t.empresa || "Geral";

                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-2.5 pl-4 pr-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={t.avatar}
                            alt={t.nome}
                            width={32}
                            height={32}
                            className="h-8 w-8 shrink-0 rounded-full border border-slate-200 dark:border-slate-700 object-cover bg-slate-100 dark:bg-slate-800"
                          />
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => onInspectTalento(t)}
                              className="truncate max-w-[210px] font-bold text-[#0B0F19] dark:text-white hover:underline text-left"
                              title={t.nome}
                            >
                              {t.nome}
                            </button>
                            {t.linkedin_url && (
                              <a
                                href={t.linkedin_url}
                                target="_blank"
                                rel="noreferrer"
                                title="Abrir LinkedIn"
                                className="shrink-0 text-[#0A66C2] dark:text-sky-400"
                              >
                                <Linkedin className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div
                          className="truncate max-w-[220px] text-slate-700 dark:text-slate-200 font-medium"
                          title={`${cargoTexto} · ${grupoTexto}`}
                        >
                          {cargoTexto}
                        </div>
                        <div className="truncate max-w-[220px] text-[11px] text-slate-400">
                          {grupoTexto}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${getKanBadgeStyle(
                            t.kan_nome
                          )}`}
                        >
                          {t.kan_nome}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {membroDe.length > 0 ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onNavigateEquipe(membroDe[0].nome)}
                              className="truncate max-w-[130px] rounded bg-[#EFF6FF] dark:bg-blue-950/50 px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300 hover:underline"
                            >
                              {membroDe[0].nome}
                            </button>
                            {membroDe.length > 1 && (
                              <span className="text-[10px] font-bold text-slate-400">
                                +{membroDe.length - 1}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Sem equipe
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {birth.invalid ? (
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(t)}
                            title={birth.label}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            <span>Inválida</span>
                          </button>
                        ) : (
                          <span
                            title={t.data_nascimento}
                            className="text-slate-500 dark:text-slate-400"
                          >
                            {birth.label}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pl-3 pr-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectTalento(t)}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-[#0B0F19] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-[#0B0F19] px-2.5 text-[11px] font-semibold text-white transition-colors"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Diagnóstico</span>
                          </button>

                          <div className="relative" data-talent-menu-root>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuTalentoId(menuOpen ? null : t.id)
                              }
                              title="Mais ações"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <MoreVertical className="h-3.5 w-3.5" />
                            </button>

                            {menuOpen && (
                              <div className="absolute right-0 top-8 z-40 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuTalentoId(null);
                                    handleOpenEditModal(t);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-slate-500" />
                                  <span>Editar Cadastro</span>
                                </button>
                                {processosDoTalento.map((v) => (
                                  <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuTalentoId(null);
                                      if (onAnalisarProcesso) onAnalisarProcesso(v.id);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#ea580c]" />
                                    <span className="truncate">{v.nome_vaga}</span>
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => handleCopyTalentoId(t)}
                                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <span className="flex items-center gap-2">
                                    <Copy className="h-3.5 w-3.5 text-slate-400" />
                                    <span>Copiar ID</span>
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    #{t.codigo || t.id}
                                  </span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {visibleCount < talentosFiltrados.length && (
          <div className="flex items-center justify-center gap-3 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setVisibleCount((prev) => prev + 48)}
            >
              Carregar mais talentos (+48)
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setVisibleCount(talentosFiltrados.length)}
            >
              Mostrar todos ({talentosFiltrados.length})
            </Button>
          </div>
        )}
      </div>
      {/* =====================================================================
          MODAL DEDICADO: EDITAR CADASTRO DE TALENTO
         ===================================================================== */}
      {editingTalento && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border bg-background p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#18345B] text-sm font-bold text-white shadow-sm overflow-hidden ring-2 ring-[#ea580c]">
                  {editFotoPreview ? (
                    <img
                      src={editFotoPreview}
                      alt={editNome || editingTalento.nome}
                      className="h-full w-full object-cover"
                      onError={() => setEditFotoPreview(null)}
                    />
                  ) : (
                    (editNome || editingTalento.nome).slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Editar Cadastro de Talento
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    ID #{editingTalento.codigo || editingTalento.id} • KAN:{" "}
                    <strong className="text-[#18345B] dark:text-[#60A5FA]">
                      {editingTalento.kan_nome}
                    </strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingTalento(null)}
                disabled={isSavingEdit}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 py-4">
              {/* Foto do Talento (Upload, Trocar ou Remover) */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
                <div className="relative group shrink-0">
                  <div className="h-20 w-20 rounded-full overflow-hidden border-2 border-[#18345B]/30 dark:border-blue-500/40 shadow-sm bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    {editFotoPreview ? (
                      <img
                        src={editFotoPreview}
                        alt={editNome || "Foto do Talento"}
                        className="h-full w-full object-cover object-top"
                        onError={() => setEditFotoPreview(null)}
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-[#18345B] to-blue-800 text-white font-bold text-xl">
                        {editNome
                          ? editNome
                              .split(" ")
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((p) => p[0])
                              .join("")
                              .toUpperCase()
                          : "TK"}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => editFileInputRef.current?.click()}
                    title="Carregar ou trocar foto"
                    className="absolute -bottom-1 -right-1 rounded-full bg-[#18345B] p-1.5 text-white shadow hover:bg-[#18345B]/90 transition-transform active:scale-95"
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex-1 text-center sm:text-left space-y-2">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Foto de Perfil do Talento
                    </h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Faça upload de uma nova foto ou troque a atual (PNG, JPG ou WEBP). Ao salvar, a imagem será guardada diretamente na tabela do Supabase.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <input
                      ref={editFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleEditFileSelect}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => editFileInputRef.current?.click()}
                      disabled={isProcessingPhoto || isSavingEdit}
                      className="h-7 text-xs gap-1.5 border-slate-300 dark:border-slate-700 hover:border-[#18345B]"
                    >
                      <UploadCloud className="h-3.5 w-3.5 text-[#18345B]" />
                      {editFotoPreview ? "Trocar Foto" : "Carregar Nova Foto"}
                    </Button>

                    {editFotoPreview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemoveEditPhoto}
                        disabled={isProcessingPhoto || isSavingEdit}
                        className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 gap-1.5"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remover Foto
                      </Button>
                    )}

                    {editFotoBase64 !== undefined && (
                      <Badge variant="outline" className="text-[10px] bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-300">
                        Foto atualizada (será salva no Supabase)
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nome Completo (Conforme certidão) *
                  </label>
                  <Input
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    placeholder="Nome completo..."
                    className="h-9 text-xs font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Data de Nascimento (dd/mm/aaaa) *
                  </label>
                  <Input
                    value={editData}
                    onChange={(e) => handleEditDateChange(e.target.value)}
                    placeholder="Ex: 15/05/1985"
                    maxLength={10}
                    className="h-9 font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Profissão Principal
                  </label>
                  <Input
                    value={editProfissao}
                    onChange={(e) => setEditProfissao(e.target.value)}
                    placeholder="Ex: Desenvolvedor, Engenheiro..."
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cargo Corporativo Atual
                  </label>
                  <Input
                    value={editCargo}
                    onChange={(e) => setEditCargo(e.target.value)}
                    placeholder="Ex: Analista Sênior..."
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Empresa / Workspace
                  </label>
                  <select
                    value={editEmpresa}
                    onChange={(e) => setEditEmpresa(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                  >
                    {EMPRESAS_TENANT.map((emp) => (
                      <option key={emp.id} value={emp.nome}>
                        {emp.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Departamento
                  </label>
                  <select
                    value={editDepto}
                    onChange={(e) => setEditDepto(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                  >
                    {DEPARTAMENTOS_OPCOES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Grupo / Segmento
                  </label>
                  <Input
                    value={editGrupo}
                    onChange={(e) => setEditGrupo(e.target.value)}
                    placeholder="Ex: Geral, Tecnologia, Comercial..."
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    LinkedIn URL
                  </label>
                  <Input
                    value={editLinkedin}
                    onChange={(e) => setEditLinkedin(e.target.value)}
                    placeholder="https://linkedin.com/in/usuario"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Experiências & Observações Profissionais
                  </label>
                  <textarea
                    rows={3}
                    value={editExp}
                    onChange={(e) => setEditExp(e.target.value)}
                    placeholder="Trajetória, conquistas e certificações do profissional..."
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t pt-4">
              <span className="text-[11px] text-muted-foreground">
                Ao salvar, o perfil comportamental será atualizado automaticamente no Supabase.
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingTalento(null)}
                  disabled={isSavingEdit}
                  className="text-xs"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveModalEdit}
                  disabled={isSavingEdit}
                  className="bg-[#18345B] text-xs font-semibold text-white hover:bg-[#18345B]/90"
                >
                  {isSavingEdit ? (
                    <>
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Recalculando e Salvando...
                    </>
                  ) : (
                    <>
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      Salvar Alterações
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const TALENTOS_MOCK_FALLBACK_IND = [
  {
    Campo: "Força Central KAN",
    Valor: "Realizador Executivo",
    Descricao:
      "Orientação para entregas estruturadas, liderança pragmática e governança corporativa.",
  },
];

const TALENTOS_MOCK_FALLBACK_SKILLS = [
  { perfil: "Líder", score: 90, cor: "#18345B" },
  { perfil: "Resultado", score: 88, cor: "#ea580c" },
  { perfil: "Executor", score: 84, cor: "#2563EB" },
  { perfil: "Criativo", score: 78, cor: "#10b981" },
  { perfil: "Comunicador", score: 75, cor: "#6366f1" },
  { perfil: "Influenciador", score: 72, cor: "#f59e0b" },
  { perfil: "Vendedor", score: 70, cor: "#ec4899" },
];
