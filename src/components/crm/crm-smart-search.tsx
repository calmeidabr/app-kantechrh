"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { SmartSearchMatch } from "@/lib/crm-search";

export interface CrmSessionSearchBarProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  totalCount?: number;
  filteredCount?: number;
  className?: string;
  autoFocus?: boolean;
}

/**
 * Barra com botão explícito "Buscar" para usar em todas as sessões do CRM.
 * Filtra instantaneamente enquanto digita e também ao clicar em "Buscar" ou pressionar Enter.
 */
export function CrmSessionSearchBar({
  value,
  onChange,
  placeholder = "Buscar por qualquer trecho de qualquer campo...",
  totalCount,
  filteredCount,
  className = "",
  autoFocus = false,
}: CrmSessionSearchBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hasQuery = value.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChange(value);
    inputRef.current?.focus();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      <div className="relative flex-1 min-w-[220px]">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <Input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="h-9 pl-8 pr-8 text-xs"
        />
        {hasQuery && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              inputRef.current?.focus();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            title="Limpar busca"
            aria-label="Limpar busca"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <Button
        type="submit"
        size="sm"
        className="h-9 bg-[#18345B] hover:bg-[#142C52] text-white text-xs font-bold shrink-0"
      >
        <Search className="mr-1.5 h-3.5 w-3.5" />
        Buscar
      </Button>

      {hasQuery &&
        typeof filteredCount === "number" &&
        typeof totalCount === "number" && (
          <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
            <strong>{filteredCount}</strong> de {totalCount}
          </span>
        )}
    </form>
  );
}

export interface GlobalSearchContato {
  id: number | string;
  nome: string;
  sobrenome: string;
  email: string;
  empresa: string;
  cargo_funcao: string;
  origem_contato: string;
}

export interface GlobalSearchOportunidade {
  id: number | string;
  numero: number;
  empresa: string;
  nome_oportunidade: string;
  status_atual: string;
  status_fechamento: string;
  valor_mensal: number;
}

export interface GlobalSearchEmpresa {
  id: number | string;
  cnpj: string;
  razao_social: string;
  nome_fantasia: string;
  municipio: string;
  uf: string;
  cnae?: string;
}

interface CrmGlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  contatosMatches: SmartSearchMatch<GlobalSearchContato>[];
  oportunidadesMatches: SmartSearchMatch<GlobalSearchOportunidade>[];
  empresasMatches: SmartSearchMatch<GlobalSearchEmpresa>[];
  totalContatosHits: number;
  totalOportunidadesHits: number;
  totalEmpresasHits: number;
  onSelectContato: (item: GlobalSearchContato, currentQuery: string) => void;
  onSelectOportunidade: (
    item: GlobalSearchOportunidade,
    currentQuery: string
  ) => void;
  onSelectEmpresa: (item: GlobalSearchEmpresa, currentQuery: string) => void;
  onApplyToTab: (
    tab: "contatos" | "oportunidades" | "empresas",
    currentQuery: string
  ) => void;
}

export function CrmGlobalSearchModal({
  open,
  onClose,
  query,
  onQueryChange,
  contatosMatches,
  oportunidadesMatches,
  empresasMatches,
  totalContatosHits,
  totalOportunidadesHits,
  totalEmpresasHits,
  onSelectContato,
  onSelectOportunidade,
  onSelectEmpresa,
  onApplyToTab,
}: CrmGlobalSearchModalProps) {
  const [scope, setScope] = useState<
    "all" | "contatos" | "oportunidades" | "empresas"
  >("all");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 30);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const hasQuery = query.trim().length > 0;
  const totalHits =
    totalContatosHits + totalOportunidadesHits + totalEmpresasHits;

  const showContatos =
    (scope === "all" || scope === "contatos") && contatosMatches.length > 0;
  const showOportunidades =
    (scope === "all" || scope === "oportunidades") &&
    oportunidadesMatches.length > 0;
  const showEmpresas =
    (scope === "all" || scope === "empresas") && empresasMatches.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 px-4 pt-12 sm:pt-16 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header da busca */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-[#18345B] dark:text-blue-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Busca inteligente em todo o CRM: digite qualquer trecho de qualquer campo (nome, CNPJ, cidade, CNAE, e-mail, cargo, valor...)"
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Limpar"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            ESC
          </button>
        </div>

        {/* Filtros de escopo */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/50 px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "Tudo", count: totalHits },
                { id: "empresas", label: "Empresas", count: totalEmpresasHits },
                { id: "contatos", label: "Contatos", count: totalContatosHits },
                {
                  id: "oportunidades",
                  label: "Oportunidades",
                  count: totalOportunidadesHits,
                },
              ] as const
            ).map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-[#18345B] text-white"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded px-1 text-[10px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
            <Sparkles className="h-3 w-3 text-[#ea580c]" />
            Ignora acentos, máscaras e aceita vários termos
          </span>
        </div>

        {/* Resultados */}
        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          {!hasQuery ? (
            <div className="py-10 text-center space-y-2">
              <Search className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Digite qualquer trecho para buscar instantaneamente em todo o CRM
              </div>
              <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                Exemplos: <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5">macae hospital</code>,{" "}
                <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5">4711302</code>,{" "}
                <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5">22300487</code>,{" "}
                <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5">proposta</code>
              </p>
            </div>
          ) : !showContatos && !showOportunidades && !showEmpresas ? (
            <div className="py-10 text-center space-y-1.5">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Nenhum registro encontrado para &ldquo;{query}&rdquo;
              </div>
              <p className="text-[11px] text-slate-400">
                Tente buscar por outro trecho, número de CNPJ/telefone sem pontuação ou parte do nome/cidade.
              </p>
            </div>
          ) : (
            <>
              {/* Empresas */}
              {showEmpresas && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <Building2 className="h-3.5 w-3.5 text-[#18345B] dark:text-blue-400" />
                      Empresas ({totalEmpresasHits})
                    </span>
                    {totalEmpresasHits > empresasMatches.length && (
                      <button
                        type="button"
                        onClick={() => onApplyToTab("empresas", query)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#18345B] dark:text-blue-400 hover:underline"
                      >
                        Ver todas as {totalEmpresasHits} em Empresas
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                    {empresasMatches.map(({ item, matchedFields }) => (
                      <button
                        key={`emp-${item.id}`}
                        type="button"
                        onClick={() => onSelectEmpresa(item, query)}
                        className="flex w-full items-start justify-between gap-3 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {item.nome_fantasia || item.razao_social}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                            {item.cnpj && (
                              <span className="font-mono">{item.cnpj}</span>
                            )}
                            {(item.municipio || item.uf) && (
                              <span>
                                • {[item.municipio, item.uf].filter(Boolean).join("/")}
                              </span>
                            )}
                            {item.cnae && <span>• CNAE {item.cnae}</span>}
                          </div>
                          {matchedFields.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {matchedFields.map((mf, idx) => (
                                <Badge
                                  key={idx}
                                  variant="outline"
                                  className="text-[9px] font-medium border-blue-500/30 bg-blue-500/5 text-slate-600 dark:text-slate-300"
                                >
                                  {mf.label}:{" "}
                                  {mf.value.length > 42
                                    ? `${mf.value.slice(0, 42)}…`
                                    : mf.value}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Contatos */}
              {showContatos && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <Users className="h-3.5 w-3.5 text-[#18345B] dark:text-blue-400" />
                      Contatos ({totalContatosHits})
                    </span>
                    {totalContatosHits > contatosMatches.length && (
                      <button
                        type="button"
                        onClick={() => onApplyToTab("contatos", query)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#18345B] dark:text-blue-400 hover:underline"
                      >
                        Ver todos os {totalContatosHits} em Contatos
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                    {contatosMatches.map(({ item, matchedFields }) => (
                      <button
                        key={`cnt-${item.id}`}
                        type="button"
                        onClick={() => onSelectContato(item, query)}
                        className="flex w-full items-start justify-between gap-3 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {item.nome} {item.sobrenome}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                            {item.empresa && <span>{item.empresa}</span>}
                            {item.cargo_funcao && <span>• {item.cargo_funcao}</span>}
                            {item.email && <span>• {item.email}</span>}
                          </div>
                          {matchedFields.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {matchedFields.map((mf, idx) => (
                                <Badge
                                  key={idx}
                                  variant="outline"
                                  className="text-[9px] font-medium border-emerald-500/30 bg-emerald-500/5 text-slate-600 dark:text-slate-300"
                                >
                                  {mf.label}:{" "}
                                  {mf.value.length > 42
                                    ? `${mf.value.slice(0, 42)}…`
                                    : mf.value}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Oportunidades */}
              {showOportunidades && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <Briefcase className="h-3.5 w-3.5 text-emerald-600" />
                      Oportunidades ({totalOportunidadesHits})
                    </span>
                    {totalOportunidadesHits > oportunidadesMatches.length && (
                      <button
                        type="button"
                        onClick={() => onApplyToTab("oportunidades", query)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#18345B] dark:text-blue-400 hover:underline"
                      >
                        Ver todas as {totalOportunidadesHits} em Oportunidades
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                    {oportunidadesMatches.map(({ item, matchedFields }) => (
                      <button
                        key={`op-${item.id}`}
                        type="button"
                        onClick={() => onSelectOportunidade(item, query)}
                        className="flex w-full items-start justify-between gap-3 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            #{String(item.numero).padStart(4, "0")} —{" "}
                            {item.nome_oportunidade}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                            <span>{item.empresa}</span>
                            <span>• {item.status_atual}</span>
                            <span>• {item.status_fechamento}</span>
                          </div>
                          {matchedFields.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {matchedFields.map((mf, idx) => (
                                <Badge
                                  key={idx}
                                  variant="outline"
                                  className="text-[9px] font-medium border-amber-500/30 bg-amber-500/5 text-slate-600 dark:text-slate-300"
                                >
                                  {mf.label}:{" "}
                                  {mf.value.length > 42
                                    ? `${mf.value.slice(0, 42)}…`
                                    : mf.value}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
