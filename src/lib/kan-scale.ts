export const KAN_SCALE_CEILING = 750;

export type KanScaleLevel =
  | "Latente"
  | "Em Desenvolvimento"
  | "Moderado"
  | "Alto"
  | "Dominante";

export interface KanScaleTier {
  level: KanScaleLevel;
  index: number; // 0 a 100 normalizado pelo teto de referência (750 pts)
  barPct: number; // largura proporcional da barra (0 a 100%)
  color: string; // cor semântica principal
  badgeBg: string; // fundo translúcido para badge inline/PDF
  badgeClass: string; // classes Tailwind para Badge
}

/**
 * Marcadores sutis de corte na trilha (proporcionais ao teto de 750 pts):
 * 150 pts -> 20% (Moderado)
 * 300 pts -> 40% (Alto)
 * 550 pts -> 73.3% (Dominante)
 */
export const KAN_SCALE_TICKS = [
  { pts: 150, pct: Math.round((150 / KAN_SCALE_CEILING) * 100) },
  { pts: 300, pct: Math.round((300 / KAN_SCALE_CEILING) * 100) },
  { pts: 550, pct: Math.round((550 / KAN_SCALE_CEILING) * 100) },
] as const;

export function getKanScaleTier(rawPts: number): KanScaleTier {
  const pts = Math.max(0, Math.round(Number(rawPts) || 0));
  const index =
    pts <= 0 ? 0 : Math.min(100, Math.round((pts / KAN_SCALE_CEILING) * 100));
  const barPct =
    pts <= 0
      ? 0
      : Math.min(100, Math.max(4, Math.round((pts / KAN_SCALE_CEILING) * 100)));

  if (pts <= 0) {
    return {
      level: "Latente",
      index: 0,
      barPct: 0,
      color: "#94A3B8",
      badgeBg: "rgba(148, 163, 184, 0.16)",
      badgeClass:
        "border-slate-300/70 bg-slate-100/90 text-slate-500 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400",
    };
  }

  if (pts < 150) {
    return {
      level: "Em Desenvolvimento",
      index,
      barPct,
      color: "#64748B",
      badgeBg: "rgba(100, 116, 139, 0.16)",
      badgeClass:
        "border-slate-400/50 bg-slate-500/15 text-slate-700 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-300",
    };
  }

  if (pts < 300) {
    return {
      level: "Moderado",
      index,
      barPct,
      color: "#F59E0B",
      badgeBg: "rgba(245, 158, 11, 0.18)",
      badgeClass:
        "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300",
    };
  }

  if (pts < 550) {
    return {
      level: "Alto",
      index,
      barPct,
      color: "#0284C7",
      badgeBg: "rgba(2, 132, 199, 0.16)",
      badgeClass:
        "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300",
    };
  }

  return {
    level: "Dominante",
    index,
    barPct,
    color: "#10B981",
    badgeBg: "rgba(16, 185, 129, 0.18)",
    badgeClass:
      "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  };
}
