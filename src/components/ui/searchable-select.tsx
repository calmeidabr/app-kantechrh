"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Search, ChevronDown, X, Check } from "lucide-react";

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  searchText?: string;
  disabled?: boolean;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyMessage?: string;
  ariaLabel?: string;
  className?: string;
  maxVisibleWhenEmpty?: number;
  clearable?: boolean;
  clearValue?: string;
  /** Keep showing placeholder after selection (useful for jump-to actions) */
  resetAfterSelect?: boolean;
}

function normSearch(s?: string | null): string {
  return (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Digite para buscar...",
  emptyMessage = "Nenhum resultado encontrado.",
  ariaLabel,
  className = "",
  maxVisibleWhenEmpty = 30,
  clearable = false,
  clearValue = "",
  resetAfterSelect = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
        inputRef.current?.blur();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const qNorm = normSearch(query);
    if (!qNorm) return options;
    const terms = qNorm.split(/\s+/).filter(Boolean);
    return options
      .filter((opt) => {
        const hay = normSearch(
          `${opt.label} ${opt.sublabel || ""} ${opt.searchText || ""}`
        );
        return terms.every((t) => hay.includes(t));
      })
      .sort((a, b) => {
        const na = normSearch(a.label);
        const nb = normSearch(b.label);
        const ra = na === qNorm ? 0 : na.startsWith(qNorm) ? 1 : na.includes(qNorm) ? 2 : 3;
        const rb = nb === qNorm ? 0 : nb.startsWith(qNorm) ? 1 : nb.includes(qNorm) ? 2 : 3;
        if (ra !== rb) return ra - rb;
        return a.label.localeCompare(b.label, "pt-BR");
      });
  }, [options, query]);

  const isFiltering = query.trim().length > 0;
  const visibleOptions = isFiltering
    ? filteredOptions.slice(0, 60)
    : filteredOptions.slice(0, maxVisibleWhenEmpty);
  const hiddenCount = filteredOptions.length - visibleOptions.length;

  const displayValue = open
    ? query
    : resetAfterSelect
    ? ""
    : selectedOption?.label || "";

  const handleSelect = (opt: SearchableSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel || placeholder}
          inputMode="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={displayValue}
          placeholder={
            open
              ? placeholder
              : selectedOption && !resetAfterSelect
              ? selectedOption.label
              : placeholder
          }
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && open && visibleOptions.length > 0) {
              e.preventDefault();
              const firstEnabled = visibleOptions.find((o) => !o.disabled);
              if (firstEnabled) handleSelect(firstEnabled);
            }
          }}
          className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-8 pr-8 text-base sm:text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B0F19] dark:focus:ring-slate-300 transition-colors"
        />
        {open && query ? (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Limpar digitação"
            className="absolute right-2 flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : clearable && value && value !== clearValue ? (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange(clearValue);
              setQuery("");
              setOpen(false);
            }}
            aria-label="Limpar seleção"
            className="absolute right-2 flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (open) {
                setOpen(false);
                setQuery("");
                inputRef.current?.blur();
              } else {
                inputRef.current?.focus();
              }
            }}
            aria-label="Abrir opções"
            className="absolute right-2 flex h-5 w-5 items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-10 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
          <div className="max-h-56 sm:max-h-64 overflow-y-auto overscroll-contain p-1">
            {visibleOptions.length > 0 ? (
              <>
                {visibleOptions.map((opt) => {
                  const isSelected = opt.value === value && !resetAfterSelect;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={opt.disabled}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelect(opt)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                        isSelected
                          ? "bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 text-[#0B0F19] dark:text-white shrink-0" />
                        )}
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {opt.sublabel && (
                        <span className="shrink-0 text-[10px] font-medium text-slate-400">
                          {opt.sublabel}
                        </span>
                      )}
                    </button>
                  );
                })}
                {hiddenCount > 0 && (
                  <div className="px-2.5 py-1.5 text-center text-[10px] font-medium text-slate-400 border-t border-slate-100 dark:border-slate-800 mt-1">
                    +{hiddenCount} opções — continue digitando para refinar
                  </div>
                )}
              </>
            ) : (
              <div className="py-4 px-2 text-center text-xs text-slate-400">
                {emptyMessage}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
