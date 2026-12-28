"use client";

import React, { useState } from "react";

const COORDS_MAP: Record<number, [number, number]> = {
  1: [794, 176],
  2: [1037, 243],
  3: [960, 380],
  4: [794, 585],
  5: [486, 585],
  6: [320, 380],
  7: [243, 243],
  8: [486, 176],
  9: [640, 120],
  11: [1037, 243],
  22: [794, 585],
};

// Paleta equilibrada para sobreposição nítida sobre fundo suavizado
const FILL_COLORS = [
  "rgba(14, 165, 233, 0.32)", // Sky
  "rgba(249, 115, 22, 0.32)", // Orange
  "rgba(16, 185, 129, 0.32)", // Emerald
  "rgba(139, 92, 246, 0.32)", // Violet
  "rgba(236, 72, 153, 0.32)", // Pink
  "rgba(234, 179, 8, 0.32)", // Amber
  "rgba(6, 182, 212, 0.32)", // Cyan
  "rgba(99, 102, 241, 0.32)", // Indigo
];

const BORDER_COLORS = [
  "#0284C7",
  "#EA580C",
  "#059669",
  "#7C3AED",
  "#DB2777",
  "#CA8A04",
  "#0891B2",
  "#4F46E5",
];

function resolveCoord(valNum: number): [number, number] | null {
  if (valNum in COORDS_MAP) {
    return COORDS_MAP[valNum];
  }
  return COORDS_MAP[9];
}

export interface TriangleMemberInput {
  nome: string;
  vertices: [number, number, number];
  isLider?: boolean;
  isCandidatoDestaque?: boolean;
  kanNome?: string;
}

export function KanTrianglesSvg({
  membros,
  layout = "stacked",
  sidebarExtra,
}: {
  membros: TriangleMemberInput[];
  layout?: "stacked" | "sidebar";
  sidebarExtra?: React.ReactNode;
}) {
  const [hoveredMember, setHoveredMember] = useState<string | null>(null);
  const [hiddenMembers, setHiddenMembers] = useState<Record<string, boolean>>({});

  // Ordenar alfabeticamente primeiro e colocar líder/candidato por último (por cima)
  const sortedMembros = [...membros]
    .sort((a, b) => (a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0))
    .sort((a, b) => {
      const scoreA = a.isCandidatoDestaque ? 2 : a.isLider ? 1 : 0;
      const scoreB = b.isCandidatoDestaque ? 2 : b.isLider ? 1 : 0;
      return scoreA - scoreB;
    });

  const toggleMemberVisibility = (nome: string) => {
    setHiddenMembers((prev) => ({ ...prev, [nome]: !prev[nome] }));
  };

  const svgCanvas = (
    <div className="relative w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B0F19] shadow-xs">
      <svg
        viewBox="0 0 1280 760"
        className={`w-full h-auto block select-none ${
          layout === "sidebar" ? "max-h-[480px] mx-auto" : ""
        }`}
      >
        <defs>
          <filter id="kanGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Plano KAN suavizado (opacidade reduzida sobre fundo neutro para nitidez máxima dos triângulos) */}
        <image
          href="/images/plano_kan_fundo.jpg"
          x="0"
          y="10"
          width="1280"
          height="720"
          opacity="0.34"
        />

        {sortedMembros.map((m, idx) => {
          if (hiddenMembers[m.nome]) return null;

          const pts = m.vertices
            .map((v) => resolveCoord(Number(v)))
            .filter(Boolean) as [number, number][];

          if (pts.length !== 3) return null;

          // Desloca +10 no Y para casar com o image y="10" e dar folga inferior aos rótulos
          const shiftedPts: [number, number][] = pts.map(([x, y]) => [x, y + 10]);
          const ptsStr = shiftedPts.map((p) => `${p[0]},${p[1]}`).join(" ");
          const cx = Math.floor(
            (shiftedPts[0][0] + shiftedPts[1][0] + shiftedPts[2][0]) / 3
          );
          const cy = Math.floor(
            (shiftedPts[0][1] + shiftedPts[1][1] + shiftedPts[2][1]) / 3
          );

          const isHovered = hoveredMember === m.nome;
          const isDimmed = Boolean(hoveredMember && hoveredMember !== m.nome);
          const colorIdx = idx % FILL_COLORS.length;
          const fillColor = m.isCandidatoDestaque
            ? "rgba(234, 88, 12, 0.42)"
            : FILL_COLORS[colorIdx];
          const strokeColor = m.isCandidatoDestaque
            ? "#EA580C"
            : BORDER_COLORS[colorIdx];
          const strokeWidth = isHovered
            ? 5
            : m.isLider || m.isCandidatoDestaque
            ? 4
            : 2.8;

          const primeiroNome = String(m.nome).trim().split(/\s+/)[0] || m.nome;
          const displayLabel = m.isLider
            ? `👑 ${primeiroNome}`
            : m.isCandidatoDestaque
            ? `★ ${primeiroNome}`
            : primeiroNome;

          return (
            <g
              key={m.nome}
              onMouseEnter={() => setHoveredMember(m.nome)}
              onMouseLeave={() => setHoveredMember(null)}
              className="cursor-pointer transition-opacity duration-200"
              style={{
                opacity: isDimmed ? 0.22 : 1,
                filter: isHovered ? "url(#kanGlow)" : undefined,
              }}
            >
              <polygon
                points={ptsStr}
                fill={fillColor}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                fillOpacity={isHovered ? 0.85 : 1}
              />

              {/* Esfera preta no vértice do KAN (pts[0]) */}
              <circle
                cx={shiftedPts[0][0]}
                cy={shiftedPts[0][1]}
                r={7}
                fill="#0B0F19"
                stroke="#FFFFFF"
                strokeWidth={2}
              />

              <text
                x={cx}
                y={cy}
                fontFamily="Inter, Arial, sans-serif"
                fontSize={isHovered ? 38 : 30}
                fontWeight="800"
                fill="#0F172A"
                textAnchor="middle"
                dominantBaseline="central"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                {displayLabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );

  if (layout === "sidebar") {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8">{svgCanvas}</div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Integrantes ({sortedMembros.length})
              </span>
              <span className="text-[10px] text-slate-400">
                marque p/ exibir
              </span>
            </div>

            <div className="space-y-1.5">
              {sortedMembros.map((m, idx) => {
                const isHidden = Boolean(hiddenMembers[m.nome]);
                const isHovered = hoveredMember === m.nome;
                const dotColor = m.isCandidatoDestaque
                  ? "#EA580C"
                  : BORDER_COLORS[idx % BORDER_COLORS.length];

                return (
                  <div
                    key={m.nome}
                    onMouseEnter={() => !isHidden && setHoveredMember(m.nome)}
                    onMouseLeave={() => setHoveredMember(null)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-all ${
                      isHovered
                        ? "border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-800 shadow-2xs"
                        : "border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60"
                    } ${isHidden ? "opacity-50" : ""}`}
                  >
                    <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!isHidden}
                        onChange={() => toggleMemberVisibility(m.nome)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#0B0F19] focus:ring-0 cursor-pointer shrink-0"
                      />
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                      />
                      <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                        {m.isLider ? "👑 " : m.isCandidatoDestaque ? "★ " : ""}
                        {m.nome}
                      </span>
                    </label>
                    {m.kanNome && (
                      <span className="shrink-0 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {m.kanNome}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {sidebarExtra && (
            <div className="border-t border-slate-200/80 dark:border-slate-800 pt-3.5">
              {sidebarExtra}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {svgCanvas}

      {/* Interactive Legend Chips (Stacked mode) */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-[11px] font-semibold text-slate-400 mr-1">
          Passe o mouse para destacar o triângulo:
        </span>
        {sortedMembros.map((m, idx) => (
          <button
            key={m.nome}
            type="button"
            onMouseEnter={() => setHoveredMember(m.nome)}
            onMouseLeave={() => setHoveredMember(null)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all ${
              hoveredMember === m.nome
                ? "border-[#0B0F19] bg-[#0B0F19] text-white shadow-xs"
                : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor: m.isCandidatoDestaque
                  ? "#EA580C"
                  : BORDER_COLORS[idx % BORDER_COLORS.length],
              }}
            />
            <span>
              {m.isLider ? "👑 " : m.isCandidatoDestaque ? "★ " : ""}
              {m.nome}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
