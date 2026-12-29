"use client";

import React, { useState, useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getKanScaleTier, type KanScaleLevel } from "@/lib/kan-scale";

export const KAN_EIXOS_PADRAO = [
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

export interface KanHeatmapMember {
  id: string;
  nome: string;
  cargo?: string;
  avatar?: string;
  isLider?: boolean;
  scores: Record<string, number>;
}

interface KanHeatmapMatrixProps {
  title?: string;
  subtitle?: string;
  badgeLabel?: string;
  groupLabel?: string;
  averageLabel?: string;
  eixos?: readonly string[];
  members: KanHeatmapMember[];
  onInspectMember?: (memberId: string) => void;
  className?: string;
}

interface ActiveCellInfo {
  rowKey: string;
  colKey: string;
  membro: string;
  cargo?: string;
  eixo: string;
  pts: number;
  index: number;
  level: KanScaleLevel;
  color: string;
}

function getPaceTileClasses(level: KanScaleLevel, isAverage = false): string {
  if (level === "Dominante") {
    return isAverage
      ? "bg-emerald-600 text-white border-emerald-700/60 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-400"
      : "bg-emerald-500/90 text-white border-emerald-600/30 dark:bg-emerald-500/85 dark:text-slate-950 dark:border-emerald-400/40";
  }
  if (level === "Alto") {
    return isAverage
      ? "bg-sky-600 text-white border-sky-700/50 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-400"
      : "bg-sky-100 text-sky-800 border-sky-200/90 dark:bg-sky-500/25 dark:text-sky-200 dark:border-sky-500/40";
  }
  if (level === "Moderado") {
    return isAverage
      ? "bg-amber-500 text-white border-amber-600/50 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-400"
      : "bg-amber-100/90 text-amber-800 border-amber-200/90 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/35";
  }
  if (level === "Em Desenvolvimento") {
    return isAverage
      ? "bg-slate-500 text-white border-slate-600/40 dark:bg-slate-600 dark:text-white dark:border-slate-500"
      : "bg-slate-200/75 text-slate-600 border-slate-300/70 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
  return isAverage
    ? "bg-slate-300 text-slate-700 border-slate-400/40 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
    : "bg-slate-100 text-slate-400 border-slate-200/80 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800";
}

const PACE_LEGEND_STEPS: {
  level: KanScaleLevel;
  short: string;
  swatchClass: string;
}[] = [
  {
    level: "Latente",
    short: "Latente (0)",
    swatchClass:
      "bg-slate-100 border-slate-200 dark:bg-slate-900 dark:border-slate-700",
  },
  {
    level: "Em Desenvolvimento",
    short: "Em Desenv. (1–19)",
    swatchClass:
      "bg-slate-200/80 border-slate-300 dark:bg-slate-800 dark:border-slate-600",
  },
  {
    level: "Moderado",
    short: "Moderado (20–39)",
    swatchClass:
      "bg-amber-100 border-amber-300 dark:bg-amber-500/25 dark:border-amber-500/40",
  },
  {
    level: "Alto",
    short: "Alto (40–73)",
    swatchClass:
      "bg-sky-200 border-sky-300 dark:bg-sky-500/35 dark:border-sky-400/50",
  },
  {
    level: "Dominante",
    short: "Dominante (74–100)",
    swatchClass:
      "bg-emerald-500 border-emerald-600 dark:bg-emerald-500 dark:border-emerald-400",
  },
];

export function KanHeatmapMatrix({
  title = "Mapa de Calor — 9 Eixos Comportamentais",
  subtitle = "Intensidade comportamental por integrante · Escala unificada KAN (0–100)",
  badgeLabel = "Índice KAN (0–100)",
  groupLabel = "Média da Equipe",
  averageLabel = "Média",
  eixos = KAN_EIXOS_PADRAO,
  members,
  onInspectMember,
  className = "",
}: KanHeatmapMatrixProps) {
  const [destacarLacunas, setDestacarLacunas] = useState(false);
  const [activeCell, setActiveCell] = useState<ActiveCellInfo | null>(null);

  const eixoAvgs = useMemo(() => {
    return eixos.map((eixo) => {
      const vals = members.map((m) => m.scores[eixo] || 0);
      const avg =
        vals.length > 0
          ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
          : 0;
      return { eixo, avg, tier: getKanScaleTier(avg) };
    });
  }, [eixos, members]);

  const maiorForca = useMemo(
    () => [...eixoAvgs].sort((a, b) => b.avg - a.avg)[0] || null,
    [eixoAvgs]
  );
  const maiorLacuna = useMemo(
    () => [...eixoAvgs].sort((a, b) => a.avg - b.avg)[0] || null,
    [eixoAvgs]
  );

  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs dark:border-slate-800 dark:bg-[#0d111d] space-y-4 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {title}
            </h3>
            {badgeLabel && (
              <Badge variant="secondary" className="text-[10px] font-semibold">
                {badgeLabel}
              </Badge>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setDestacarLacunas((v) => !v)}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto ${
            destacarLacunas
              ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>
            {destacarLacunas ? "Destacando Lacunas" : "Destacar Lacunas"}
          </span>
        </button>
      </div>

      {/* PaceUI-style Compact Heatmap Matrix (tiles compactos, sem esticar horizontalmente) */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-fit">
          {/* Header Row: Dimensões + Avatares/Nomes compactos + Média */}
          <div className="flex items-end gap-1.5 mb-2">
            <div className="w-[104px] sm:w-[124px] shrink-0 pr-2 pb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Dimensões
              </span>
            </div>

            {members.map((m) => {
              const firstName = m.nome.split(" ")[0];
              return (
                <div
                  key={m.id}
                  className="w-[58px] sm:w-[70px] shrink-0 flex flex-col items-center justify-end pb-0.5"
                >
                  <button
                    type="button"
                    disabled={!onInspectMember}
                    onClick={() => onInspectMember?.(m.id)}
                    title={
                      onInspectMember
                        ? `Abrir diagnóstico de ${m.nome}${m.cargo ? ` (${m.cargo})` : ""}`
                        : m.nome
                    }
                    className={`flex flex-col items-center w-full group focus:outline-none ${
                      onInspectMember ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    {m.avatar ? (
                      <img
                        src={m.avatar}
                        alt={m.nome}
                        className="h-6 w-6 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 group-hover:ring-2 group-hover:ring-[#0B0F19] dark:group-hover:ring-white transition-all mb-1"
                      />
                    ) : (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-700 mb-1">
                        {firstName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="block w-full truncate text-center text-[10px] font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-950 dark:group-hover:text-white">
                      {m.isLider ? `👑 ${firstName}` : firstName}
                    </span>
                  </button>
                </div>
              );
            })}

            <div className="w-[64px] sm:w-[76px] shrink-0 pl-2 ml-1 border-l border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-end pb-1">
              <span className="inline-flex items-center justify-center rounded-md bg-[#0B0F19] dark:bg-white px-2 py-0.5 text-[9px] font-extrabold text-white dark:text-slate-950 uppercase tracking-wider">
                {averageLabel}
              </span>
            </div>
          </div>

          {/* 9 Axis Rows */}
          <div className="space-y-1.5">
            {eixoAvgs.map(({ eixo, avg, tier: avgTier }) => {
              const avgIsGap = avg < 150;
              return (
                <div key={eixo} className="flex items-center gap-1.5">
                  {/* Axis Label */}
                  <div className="w-[104px] sm:w-[124px] shrink-0 pr-2">
                    <span
                      className="block truncate text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300"
                      title={eixo}
                    >
                      {eixo}
                    </span>
                  </div>

                  {/* Member Compact Tiles */}
                  {members.map((m) => {
                    const pts = m.scores[eixo] || 0;
                    const tier = getKanScaleTier(pts);
                    const isGap = pts < 150;
                    const dimmed = destacarLacunas && !isGap;
                    const isActive =
                      activeCell?.rowKey === eixo && activeCell?.colKey === m.id;

                    const cellPayload: ActiveCellInfo = {
                      rowKey: eixo,
                      colKey: m.id,
                      membro: m.nome,
                      cargo: m.cargo,
                      eixo,
                      pts,
                      index: tier.index,
                      level: tier.level,
                      color: tier.color,
                    };

                    return (
                      <div
                        key={m.id}
                        className="relative w-[58px] sm:w-[70px] shrink-0 flex justify-center"
                      >
                        <button
                          type="button"
                          onMouseEnter={() => setActiveCell(cellPayload)}
                          onMouseLeave={() => setActiveCell(null)}
                          onClick={() =>
                            setActiveCell((prev) =>
                              prev?.rowKey === eixo && prev?.colKey === m.id
                                ? null
                                : cellPayload
                            )
                          }
                          aria-label={`${m.nome}, ${eixo}: ${tier.level}, índice ${tier.index}`}
                          className={`flex h-9 w-[54px] sm:w-[66px] items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition-all duration-150 cursor-pointer hover:scale-[1.06] hover:z-10 ${getPaceTileClasses(
                            tier.level,
                            false
                          )} ${
                            destacarLacunas && isGap
                              ? "ring-2 ring-amber-400/90"
                              : isActive
                              ? "ring-2 ring-[#0B0F19] dark:ring-white"
                              : ""
                          } ${dimmed ? "opacity-20" : "opacity-100"}`}
                        >
                          {tier.index}
                        </button>

                        {/* Floating PaceUI-style Tooltip */}
                        {isActive && (
                          <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-40 w-max max-w-[210px] rounded-lg border border-slate-700/80 bg-[#0B0F19] px-2.5 py-1.5 text-[11px] text-white shadow-lg">
                            <div className="font-bold truncate">{m.nome}</div>
                            <div className="text-[10px] text-slate-300 mt-0.5 flex items-center gap-1.5">
                              <span>{eixo}</span>
                              <span className="opacity-50">·</span>
                              <span
                                className="font-bold"
                                style={{ color: tier.color }}
                              >
                                {tier.level} ({tier.index}/100)
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Average Compact Tile */}
                  <div className="relative w-[64px] sm:w-[76px] shrink-0 pl-2 ml-1 border-l border-slate-200/80 dark:border-slate-800 flex justify-center">
                    {(() => {
                      const isActiveAvg =
                        activeCell?.rowKey === eixo &&
                        activeCell?.colKey === "__avg__";
                      const avgPayload: ActiveCellInfo = {
                        rowKey: eixo,
                        colKey: "__avg__",
                        membro: groupLabel,
                        eixo,
                        pts: avg,
                        index: avgTier.index,
                        level: avgTier.level,
                        color: avgTier.color,
                      };
                      return (
                        <>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveCell(avgPayload)}
                            onMouseLeave={() => setActiveCell(null)}
                            onClick={() =>
                              setActiveCell((prev) =>
                                prev?.rowKey === eixo &&
                                prev?.colKey === "__avg__"
                                  ? null
                                  : avgPayload
                              )
                            }
                            aria-label={`${groupLabel}, ${eixo}: ${avgTier.level}, índice ${avgTier.index}`}
                            className={`flex h-9 w-[56px] sm:w-[66px] items-center justify-center rounded-lg border text-xs font-extrabold tabular-nums shadow-2xs transition-all duration-150 cursor-pointer hover:scale-[1.06] hover:z-10 ${getPaceTileClasses(
                              avgTier.level,
                              true
                            )} ${
                              destacarLacunas && avgIsGap
                                ? "ring-2 ring-amber-400"
                                : isActiveAvg
                                ? "ring-2 ring-[#0B0F19] dark:ring-white"
                                : ""
                            } ${
                              destacarLacunas && !avgIsGap
                                ? "opacity-25"
                                : "opacity-100"
                            }`}
                          >
                            {avgTier.index}
                          </button>

                          {isActiveAvg && (
                            <div className="pointer-events-none absolute bottom-full right-0 mb-2 z-40 w-max max-w-[210px] rounded-lg border border-slate-700/80 bg-[#0B0F19] px-2.5 py-1.5 text-[11px] text-white shadow-lg">
                              <div className="font-bold truncate">
                                {groupLabel}
                              </div>
                              <div className="text-[10px] text-slate-300 mt-0.5 flex items-center gap-1.5">
                                <span>{eixo}</span>
                                <span className="opacity-50">·</span>
                                <span
                                  className="font-bold"
                                  style={{ color: avgTier.color }}
                                >
                                  {avgTier.level} ({avgTier.index}/100)
                                </span>
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer: Dynamic Insight + PaceUI Compact Intensity Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-slate-100 dark:border-slate-800/80 pt-3 text-xs">
        <div className="min-w-0">
          {activeCell ? (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeCell.color }}
              />
              <span className="font-bold text-slate-900 dark:text-white truncate">
                {activeCell.membro}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500 dark:text-slate-400">
                {activeCell.eixo}
              </span>
              <span
                className="font-extrabold tabular-nums"
                style={{ color: activeCell.color }}
              >
                {activeCell.level} ({activeCell.index}/100)
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300">
              {maiorForca && (
                <span>
                  Força coletiva:{" "}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {maiorForca.eixo} ({maiorForca.tier.level} ·{" "}
                    {maiorForca.tier.index})
                  </strong>
                </span>
              )}
              {maiorLacuna && (
                <span>
                  Maior lacuna:{" "}
                  <strong className="text-amber-600 dark:text-amber-400">
                    {maiorLacuna.eixo} ({maiorLacuna.tier.level} ·{" "}
                    {maiorLacuna.tier.index})
                  </strong>
                </span>
              )}
            </div>
          )}
        </div>

        {/* PaceUI-style Compact 5-step Swatch Legend */}
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 shrink-0">
          <span>Menor</span>
          <div className="flex items-center gap-1">
            {PACE_LEGEND_STEPS.map((step) => (
              <span
                key={step.level}
                title={step.short}
                className={`inline-block h-3.5 w-3.5 rounded-[4px] border ${step.swatchClass}`}
              />
            ))}
          </div>
          <span>Maior</span>
        </div>
      </div>
    </div>
  );
}
