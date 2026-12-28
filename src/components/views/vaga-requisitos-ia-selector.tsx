"use client";

import React, { useState } from "react";
import { Sparkles, Loader2, Plus, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  KAN_OPCOES,
  PERFIS_OPCOES,
  CATEGORIAS_OPCOES,
  SOFT_SKILLS_OPCOES,
} from "@/lib/mock-data";
import {
  preverRequisitosVagaPorTexto,
  type VagaIaSuggestionResult,
} from "@/lib/vaga-ia-predictor";

interface VagaRequisitosIaSelectorProps {
  nomeVaga: string;
  departamento: string;
  senioridade: string;
  descricaoVaga: string;
  kanIdeal: string[];
  setKanIdeal: React.Dispatch<React.SetStateAction<string[]>>;
  perfisIdeais: string[];
  setPerfisIdeais: React.Dispatch<React.SetStateAction<string[]>>;
  categoriasIdeais: string[];
  setCategoriasIdeais: React.Dispatch<React.SetStateAction<string[]>>;
  softSkillsIdeais: string[];
  setSoftSkillsIdeais: React.Dispatch<React.SetStateAction<string[]>>;
  revealed: boolean;
  setRevealed: React.Dispatch<React.SetStateAction<boolean>>;
}

export function VagaRequisitosIaSelector({
  nomeVaga,
  departamento,
  senioridade,
  descricaoVaga,
  kanIdeal,
  setKanIdeal,
  perfisIdeais,
  setPerfisIdeais,
  categoriasIdeais,
  setCategoriasIdeais,
  softSkillsIdeais,
  setSoftSkillsIdeais,
  revealed,
  setRevealed,
}: VagaRequisitosIaSelectorProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [iaResult, setIaResult] = useState<VagaIaSuggestionResult | null>(null);
  const [novaSkill, setNovaSkill] = useState("");
  const [skillPickerOpen, setSkillPickerOpen] = useState(false);

  const toggleItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) => {
    setter((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]
    );
  };

  const handleRunSugestaoIA = async () => {
    setAnalyzing(true);
    try {
      // 1. Análise preditiva local rica sobre o texto completo da vaga (identifica palavras-chave e aderência)
      const localPred = preverRequisitosVagaPorTexto({
        nome_vaga: nomeVaga,
        departamento,
        senioridade,
        descricao_vaga: descricaoVaga,
      });

      // 2. Se o texto da vaga for curto/vazio, consulta também o motor /api/calculos para complementar
      let finalKan = localPred.kan_ideal;
      let finalPerfis = localPred.perfis_ideais;
      let finalCats = localPred.categorias_ideais;
      let finalSkills = localPred.soft_skills_ideais;

      if (localPred.palavras_identificadas.length < 2) {
        try {
          const res = await fetch("/api/calculos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "sugerir-requisitos-vaga",
              payload: {
                nome_vaga: nomeVaga,
                departamento,
                descricao_vaga: descricaoVaga,
                senioridade,
              },
            }),
          });
          const data = await res.json();
          if (res.ok && data?.success && data?.result) {
            if (Array.isArray(data.result.kan_ideal) && data.result.kan_ideal.length > 0) {
              finalKan = data.result.kan_ideal;
            }
            if (Array.isArray(data.result.perfis_ideais) && data.result.perfis_ideais.length > 0) {
              finalPerfis = data.result.perfis_ideais;
            }
            if (Array.isArray(data.result.categorias_ideais) && data.result.categorias_ideais.length > 0) {
              finalCats = data.result.categorias_ideais;
            }
            if (Array.isArray(data.result.soft_skills_ideais) && data.result.soft_skills_ideais.length > 0) {
              finalSkills = data.result.soft_skills_ideais;
            }
          }
        } catch {
          // fallback já coberto pelo motor preditivo local
        }
      }

      setKanIdeal(finalKan);
      setPerfisIdeais(finalPerfis);
      setCategoriasIdeais(finalCats);
      setSoftSkillsIdeais(finalSkills);
      setIaResult(localPred);
      setRevealed(true);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddCustomSkill = () => {
    const clean = novaSkill.trim();
    if (!clean) return;
    if (!softSkillsIdeais.includes(clean)) {
      setSoftSkillsIdeais((prev) => [...prev, clean]);
    }
    setNovaSkill("");
  };

  const canAnalyze = Boolean(nomeVaga.trim() || descricaoVaga.trim());

  return (
    <div className="space-y-4">
      {/* Barra de gatilho: Botão Sugestão de IA */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-[#ea580c]/30 bg-orange-50/50 dark:bg-orange-950/20 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Sparkles className="h-3.5 w-3.5 text-[#ea580c] shrink-0" />
            <span>Análise Preditiva de Requisitos Comportamentais</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
            {revealed
              ? "Atributos sugeridos a partir do texto da vaga. Clique em qualquer item abaixo para incluir ou excluir."
              : "Cole o texto da vaga acima e clique em Sugestão de IA para identificar palavras-chave e preencher Perfis, Categorias e Soft Skills."}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          disabled={!canAnalyze || analyzing}
          onClick={() => void handleRunSugestaoIA()}
          className="h-9 shrink-0 gap-1.5 bg-[#ea580c] hover:bg-[#ea580c]/90 text-white text-xs font-bold shadow-xs"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Analisando texto...
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              {revealed ? "Reanalisar com IA" : "Sugestão de IA"}
            </>
          )}
        </Button>
      </div>

      {/* Campos selecionados — aparecem assim que o usuário pressiona "Sugestão de IA" */}
      {revealed && (
        <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-4">
          {/* Palavras-chave identificadas na análise preditiva */}
          {iaResult && iaResult.palavras_identificadas.length > 0 && (
            <div className="rounded-lg border border-sky-500/25 bg-sky-50/60 dark:bg-sky-950/20 p-3 space-y-2">
              <div className="text-[11px] font-bold text-sky-900 dark:text-sky-200">
                {iaResult.resumo}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {iaResult.palavras_identificadas.map((hit) => (
                  <span
                    key={hit.palavra}
                    title={`Levou a sugerir: ${hit.atributos.join(", ")}`}
                    className="inline-flex items-center gap-1 rounded-md border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-sky-800 dark:text-sky-300"
                  >
                    <span>&ldquo;{hit.palavra}&rdquo;</span>
                    <span className="text-slate-400">→</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {hit.atributos.slice(0, 2).join(", ")}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 1. KAN Ideal */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                KAN Ideal ({kanIdeal.length} selecionado{kanIdeal.length === 1 ? "" : "s"})
              </label>
              <span className="text-[10px] text-slate-400">
                Clique para incluir ou excluir
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {KAN_OPCOES.map((k) => {
                const selected = kanIdeal.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleItem(setKanIdeal, k)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                      selected
                        ? "border-[#18345B] bg-[#18345B] text-white dark:border-blue-500 dark:bg-blue-600"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    <span>{k}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Perfis Ideais */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Perfis Comportamentais ({perfisIdeais.length} selecionado{perfisIdeais.length === 1 ? "" : "s"})
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PERFIS_OPCOES.map((pf) => {
                const selected = perfisIdeais.includes(pf);
                return (
                  <button
                    key={pf}
                    type="button"
                    onClick={() => toggleItem(setPerfisIdeais, pf)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                      selected
                        ? "border-[#ea580c] bg-[#ea580c] text-white"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    <span>{pf}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Categorias Ideais */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Categorias ({categoriasIdeais.length} selecionada{categoriasIdeais.length === 1 ? "" : "s"})
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIAS_OPCOES.map((cat) => {
                const selected = categoriasIdeais.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleItem(setCategoriasIdeais, cat)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                      selected
                        ? "border-sky-600 bg-sky-600 text-white"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Soft Skills Ideais (excluir com × ou incluir do catálogo / customizada) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Soft Skills ({softSkillsIdeais.length} selecionada{softSkillsIdeais.length === 1 ? "" : "s"})
              </label>
              <button
                type="button"
                onClick={() => setSkillPickerOpen((prev) => !prev)}
                className="text-[11px] font-semibold text-[#18345B] dark:text-blue-400 hover:underline"
              >
                {skillPickerOpen ? "Ocultar catálogo" : "+ Escolher do catálogo"}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {softSkillsIdeais.length === 0 ? (
                <span className="text-xs italic text-slate-400">
                  Nenhuma soft skill selecionada.
                </span>
              ) : (
                softSkillsIdeais.map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
                  >
                    <span>{sk}</span>
                    <button
                      type="button"
                      onClick={() => toggleItem(setSoftSkillsIdeais, sk)}
                      title={`Remover "${sk}"`}
                      className="rounded-full p-0.5 hover:bg-emerald-500/20"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>

            {skillPickerOpen && (
              <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2.5 max-h-36 overflow-y-auto">
                {SOFT_SKILLS_OPCOES.map((sk) => {
                  const selected = softSkillsIdeais.includes(sk);
                  return (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => toggleItem(setSoftSkillsIdeais, sk)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                          : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900"
                      }`}
                    >
                      {selected ? <Check className="h-2.5 w-2.5" /> : <Plus className="h-2.5 w-2.5" />}
                      {sk}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <Input
                value={novaSkill}
                onChange={(e) => setNovaSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomSkill();
                  }
                }}
                placeholder="Incluir outra soft skill manualmente..."
                className="h-8 text-xs bg-white dark:bg-slate-950"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomSkill}
                disabled={!novaSkill.trim()}
                className="h-8 text-xs shrink-0"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Incluir
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
