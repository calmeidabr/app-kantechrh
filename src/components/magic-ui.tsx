"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * NumberTicker (Magic UI inspired)
 * Anima suavemente valores numéricos ao carregar ou alterar filtros.
 */
export function NumberTicker({
  value,
  duration = 650,
  decimals = 0,
  prefix = "",
  suffix = "",
  className = "",
}: {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(0);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = Number.isFinite(value) ? value : 0;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutExpo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = startVal + (endVal - startVal) * eased;
      setDisplay(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString("pt-BR");

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * BlurFade (Magic UI inspired)
 * Entrada suave com blur + fade-in + leve deslocamento vertical e delay em cascata.
 */
export function BlurFade({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), Math.max(10, delay * 1000));
    return () => clearTimeout(t);
  }, [delay]);

  return (
    <div
      className={`transition-all duration-500 ease-out will-change-transform ${className}`}
      style={{
        opacity: visible ? 1 : 0,
        filter: visible ? "blur(0px)" : "blur(6px)",
        transform: visible ? "translateY(0px)" : "translateY(10px)",
      }}
    >
      {children}
    </div>
  );
}

/**
 * BorderBeam (Magic UI inspired)
 * Feixe luminoso animado percorrendo a borda do card dark executivo.
 */
export function BorderBeam({
  colorFrom = "#00F0FF",
  colorVia = "#10B981",
  colorTo = "#F59E0B",
  durationSec = 8,
}: {
  colorFrom?: string;
  colorVia?: string;
  colorTo?: string;
  durationSec?: number;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] p-[1.2px] overflow-hidden"
      style={{
        WebkitMask:
          "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
        WebkitMaskComposite: "xor",
        maskComposite: "exclude",
      }}
    >
      <div
        className="absolute -inset-[100%] animate-spin"
        style={{
          animationDuration: `${durationSec}s`,
          background: `conic-gradient(from 0deg, transparent 0deg, transparent 220deg, ${colorFrom} 280deg, ${colorVia} 320deg, ${colorTo} 350deg, transparent 360deg)`,
        }}
      />
    </div>
  );
}

/**
 * MagicCard (Magic UI inspired)
 * Card Dark Executivo (#0B0F19) com spotlight radial acompanhando o cursor + BorderBeam opcional.
 */
export function MagicCard({
  children,
  className = "",
  spotlightColor = "rgba(2, 132, 199, 0.10)",
  withBorderBeam = true,
}: {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  withBorderBeam?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setSpot({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      className={`relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-xs dark:border-slate-800/90 dark:bg-[#0B0F19] dark:text-white dark:shadow-lg ${className}`}
    >
      {withBorderBeam && <BorderBeam />}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(280px circle at ${spot.x}px ${spot.y}px, ${spotlightColor}, transparent 75%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * KanArcGauge (Arc Gauge animado executivo para Distribuição de Força Primordial KAN)
 */
export function KanArcGauge({
  criacao,
  movimento,
  finalidade,
}: {
  criacao: number;
  movimento: number;
  finalidade: number;
}) {
  const total = Math.max(1, criacao + movimento + finalidade);
  const items = [
    {
      key: "Criação",
      count: criacao,
      pct: Math.round((criacao / total) * 100),
      color: "#00F0FF",
      gradientId: "kanGradCriacao",
    },
    {
      key: "Movimento",
      count: movimento,
      pct: Math.round((movimento / total) * 100),
      color: "#F59E0B",
      gradientId: "kanGradMovimento",
    },
    {
      key: "Finalidade",
      count: finalidade,
      pct: Math.round((finalidade / total) * 100),
      color: "#10B981",
      gradientId: "kanGradFinalidade",
    },
  ];

  const dominant = [...items].sort((a, b) => b.count - a.count)[0];
  const radius = 84;
  const cx = 120;
  const cy = 110;
  const semiCircumference = Math.PI * radius; // 180 deg arc

  let accLen = 0;
  const segments = items.map((it) => {
    const frac = (criacao + movimento + finalidade) > 0 ? it.count / total : 0;
    const len = frac * semiCircumference;
    const offset = accLen;
    accLen += len;
    return { ...it, len, offset };
  });

  return (
    <div className="flex flex-col items-center justify-between gap-3">
      <div className="relative w-full max-w-[260px]">
        <svg viewBox="0 0 240 132" className="w-full h-auto overflow-visible">
          <defs>
            <linearGradient id="kanGradCriacao" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#00F0FF" />
            </linearGradient>
            <linearGradient id="kanGradMovimento" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <linearGradient id="kanGradFinalidade" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>

          {/* Trilha de fundo 180° */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Segmentos proporcionais animados */}
          {segments.map((seg) =>
            seg.len > 0 ? (
              <path
                key={seg.key}
                d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                fill="none"
                stroke={`url(#${seg.gradientId})`}
                strokeWidth="16"
                strokeLinecap="butt"
                strokeDasharray={`${Math.max(0, seg.len - 2)} ${semiCircumference}`}
                strokeDashoffset={-seg.offset}
                className="transition-all duration-700 ease-out"
              />
            ) : null
          )}
        </svg>

        {/* Centro do Arc Gauge */}
        <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center text-center">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Força Líder
          </span>
          <span
            className="text-lg font-extrabold tracking-tight leading-tight mt-0.5"
            style={{ color: dominant.color }}
          >
            {dominant.key}
          </span>
          <span className="text-2xl font-black text-slate-900 dark:text-white leading-none mt-0.5">
            <NumberTicker value={dominant.pct} suffix="%" />
          </span>
        </div>
      </div>

      {/* Legenda inferior */}
      <div className="grid w-full grid-cols-3 gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/90">
        {items.map((it) => (
          <div
            key={it.key}
            className="rounded-lg border border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60 px-2 py-1.5 text-center"
          >
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: it.color }}
              />
              <span>{it.key}</span>
            </div>
            <div className="mt-0.5 text-xs font-extrabold text-slate-900 dark:text-white font-mono">
              {it.count}{" "}
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                ({it.pct}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * KanAnimatedBeamCard (AnimatedBeam Magic UI inspired)
 * Conecta os 3 polos KAN (Criação, Movimento, Finalidade) ao núcleo KAN e às Top Soft Skills do recorte.
 */
export function KanAnimatedBeamCard({
  kanCounts,
  topSkills,
}: {
  kanCounts: { criacao: number; movimento: number; finalidade: number };
  topSkills: Array<{ nome: string; count: number; kanOrigem?: string }>;
}) {
  const [hoveredKan, setHoveredKan] = useState<string | null>(null);

  const polos = [
    { nome: "Criação", count: kanCounts.criacao, color: "#00F0FF", y: 44 },
    { nome: "Movimento", count: kanCounts.movimento, color: "#F59E0B", y: 120 },
    { nome: "Finalidade", count: kanCounts.finalidade, color: "#10B981", y: 196 },
  ];

  const skillsList =
    topSkills.length > 0
      ? topSkills.slice(0, 5)
      : [
          { nome: "Pensamento Crítico", count: 0 },
          { nome: "Comunicação Assertiva", count: 0 },
          { nome: "Visão Sistêmica", count: 0 },
          { nome: "Resolução de Problemas", count: 0 },
          { nome: "Liderança", count: 0 },
        ];

  const skillYs =
    skillsList.length === 1
      ? [120]
      : skillsList.map((_, i) => 28 + (i * 184) / Math.max(1, skillsList.length - 1));

  return (
    <MagicCard className="p-5" spotlightColor="rgba(16, 185, 129, 0.14)">
      <style>{`
        @keyframes kanBeamFlow {
          0% { stroke-dashoffset: 240; }
          100% { stroke-dashoffset: 0; }
        }
        .kan-beam-pulse {
          stroke-dasharray: 28 212;
          animation: kanBeamFlow 3.2s linear infinite;
        }
      `}</style>

      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Fluxo Comportamental: Polos KAN → Top Soft Skills
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Conexão ao vivo entre as 3 forças primordiais e as competências predominantes no recorte
          </p>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 text-[#0284C7] dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-[#00F0FF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
          <span className="h-1.5 w-1.5 rounded-full bg-[#0284C7] dark:bg-[#00F0FF] animate-pulse" />
          Live Beam
        </span>
      </div>

      <div className="relative grid grid-cols-12 items-center gap-2 min-h-[240px]">
        {/* SVG Beams Background */}
        <svg
          viewBox="0 0 600 240"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Left -> Center Hub (x: 135 -> 300) */}
          {polos.map((p, idx) => {
            const active = !hoveredKan || hoveredKan === p.nome;
            const d = `M 135 ${p.y} C 215 ${p.y}, 225 120, 300 120`;
            return (
              <g key={p.nome} opacity={active ? 1 : 0.2}>
                <path
                  d={d}
                  fill="none"
                  stroke="rgba(148,163,184,0.18)"
                  strokeWidth="2"
                />
                <path
                  d={d}
                  fill="none"
                  stroke={p.color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="kan-beam-pulse"
                  style={{ animationDelay: `${idx * 0.65}s` }}
                />
              </g>
            );
          })}

          {/* Center Hub -> Right Skills (x: 300 -> 445) */}
          {skillsList.map((sk, idx) => {
            const y = skillYs[idx];
            const d = `M 300 120 C 370 120, 385 ${y}, 445 ${y}`;
            const beamColor =
              hoveredKan === "Criação"
                ? "#00F0FF"
                : hoveredKan === "Movimento"
                ? "#F59E0B"
                : hoveredKan === "Finalidade"
                ? "#10B981"
                : idx % 3 === 0
                ? "#00F0FF"
                : idx % 3 === 1
                ? "#10B981"
                : "#F59E0B";
            return (
              <g key={sk.nome}>
                <path
                  d={d}
                  fill="none"
                  stroke="rgba(148,163,184,0.18)"
                  strokeWidth="1.8"
                />
                <path
                  d={d}
                  fill="none"
                  stroke={beamColor}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  className="kan-beam-pulse"
                  style={{ animationDelay: `${0.4 + idx * 0.45}s` }}
                />
              </g>
            );
          })}
        </svg>

        {/* Coluna Esquerda: 3 Polos KAN */}
        <div className="col-span-4 sm:col-span-3 z-10 flex flex-col justify-between gap-3 py-2">
          {polos.map((p) => (
            <button
              key={p.nome}
              type="button"
              onMouseEnter={() => setHoveredKan(p.nome)}
              onMouseLeave={() => setHoveredKan(null)}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                hoveredKan === p.nome
                  ? "border-slate-300 bg-slate-100 dark:border-slate-500 dark:bg-slate-800/90 scale-[1.03]"
                  : "border-slate-200/90 bg-slate-50/90 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700"
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white truncate">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: p.color,
                    boxShadow: `0 0 8px ${p.color}`,
                  }}
                />
                <span className="truncate">{p.nome}</span>
              </span>
              <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                {p.count}
              </span>
            </button>
          ))}
        </div>

        {/* Núcleo Central KAN */}
        <div className="col-span-3 sm:col-span-4 z-10 flex items-center justify-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-200 bg-white shadow-[0_0_24px_rgba(2,132,199,0.14)] dark:border-cyan-500/40 dark:bg-slate-950 dark:shadow-[0_0_28px_rgba(0,240,255,0.2)]">
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase tracking-widest text-[#0284C7] dark:text-cyan-400">
                Motor
              </div>
              <div className="text-sm font-black tracking-tight text-slate-900 dark:text-white">
                KAN
              </div>
            </div>
          </div>
        </div>

        {/* Coluna Direita: Top 5 Soft Skills */}
        <div className="col-span-5 z-10 flex flex-col justify-between gap-1.5 py-1">
          {skillsList.map((sk) => (
            <div
              key={sk.nome}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/90 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-900/90 px-2.5 py-1.5 text-[11px]"
            >
              <span className="truncate font-semibold text-slate-700 dark:text-slate-200" title={sk.nome}>
                {sk.nome}
              </span>
              <span className="shrink-0 rounded bg-sky-50 text-[#0284C7] dark:bg-slate-800 dark:text-[#00F0FF] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                {sk.count}
              </span>
            </div>
          ))}
        </div>
      </div>
    </MagicCard>
  );
}
