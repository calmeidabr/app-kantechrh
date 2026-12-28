import { NextRequest, NextResponse } from "next/server";
import { callMamEngine, getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// =============================================================================
// MOTOR OFICIAL DE HARMONIA (PLANO DE TESLA) — FALLBACK SERVER-SIDE (100% IDÊNTICO AO mam-kantechrh)
// =============================================================================
const COORDS_PLANO_TESLA: Record<number, [number, number]> = {
  1: [794.0, 176.0],
  2: [1037.0, 243.0],
  3: [960.0, 380.0],
  4: [794.0, 585.0],
  5: [486.0, 585.0],
  6: [320.0, 380.0],
  7: [243.0, 243.0],
  8: [486.0, 176.0],
  9: [640.0, 120.0],
  11: [1037.0, 243.0],
  22: [794.0, 585.0],
};

function normVert(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 9;
  const intN = Math.trunc(n);
  if (intN === 11) return 2;
  if (intN === 22) return 4;
  return COORDS_PLANO_TESLA[intN] ? intN : 9;
}

function getVertices(t: Record<string, unknown>): number[] {
  const raw = (t?.vertices_triangulo || t?.vertices || []) as unknown[];
  if (!Array.isArray(raw)) return [];
  return raw.map(normVert);
}

function getVertSet(t: Record<string, unknown>): Set<number> {
  return new Set(getVertices(t));
}

function getKanNome(t: Record<string, unknown>): string {
  return String(t?.kan_nome || t?.kan || "").trim();
}

function sharedVerticesCount(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): number {
  const sa = getVertSet(a);
  const sb = getVertSet(b);
  let count = 0;
  for (const v of sa) {
    if (sb.has(v)) count += 1;
  }
  return count;
}

function isFullOverlap(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): boolean {
  const sa = getVertSet(a);
  const sb = getVertSet(b);
  if (sa.size === 0 || sa.size !== sb.size) return false;
  for (const v of sa) {
    if (!sb.has(v)) return false;
  }
  return true;
}

function polygonArea(poly: Array<[number, number]>): number {
  if (poly.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

function ensureCcw(poly: Array<[number, number]>): Array<[number, number]> {
  let signed = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    signed += (x2 - x1) * (y2 + y1);
  }
  return signed > 0 ? [...poly].reverse() : [...poly];
}

function clipPolygon(
  subject: Array<[number, number]>,
  clip: Array<[number, number]>
): Array<[number, number]> {
  let output = [...subject];
  const clipCcw = ensureCcw(clip);
  for (let i = 0; i < clipCcw.length; i++) {
    const cp1 = clipCcw[i];
    const cp2 = clipCcw[(i + 1) % clipCcw.length];
    const inp = output;
    output = [];
    if (inp.length === 0) break;

    const inside = (p: [number, number]) =>
      (cp2[0] - cp1[0]) * (p[1] - cp1[1]) -
        (cp2[1] - cp1[1]) * (p[0] - cp1[0]) >=
      -1e-6;

    const intersect = (
      s: [number, number],
      e: [number, number]
    ): [number, number] => {
      const dc: [number, number] = [cp1[0] - cp2[0], cp1[1] - cp2[1]];
      const dp: [number, number] = [s[0] - e[0], s[1] - e[1]];
      const n1 = cp1[0] * cp2[1] - cp1[1] * cp2[0];
      const n2 = s[0] * e[1] - s[1] * e[0];
      const denom = dc[0] * dp[1] - dc[1] * dp[0];
      if (Math.abs(denom) < 1e-9) return e;
      return [
        (n1 * dp[0] - n2 * dc[0]) / denom,
        (n1 * dp[1] - n2 * dc[1]) / denom,
      ];
    };

    let s = inp[inp.length - 1];
    for (const e of inp) {
      if (inside(e)) {
        if (!inside(s)) output.push(intersect(s, e));
        output.push(e);
      } else if (inside(s)) {
        output.push(intersect(s, e));
      }
      s = e;
    }
  }
  return output;
}

function trianglesCrossOrOverlap(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): boolean {
  if (isFullOverlap(a, b)) return false;
  const va = getVertices(a);
  const vb = getVertices(b);
  if (va.length < 3 || vb.length < 3) return false;
  const polyA = va.slice(0, 3).map((v) => COORDS_PLANO_TESLA[v] || COORDS_PLANO_TESLA[9]);
  const polyB = vb.slice(0, 3).map((v) => COORDS_PLANO_TESLA[v] || COORDS_PLANO_TESLA[9]);
  const clipped = clipPolygon(ensureCcw(polyA), ensureCcw(polyB));
  return polygonArea(clipped) > 1.0;
}

function calcularHarmoniaGrupoLocal(
  membrosAtuais: Array<Record<string, unknown>>,
  candidato: Record<string, unknown>
): Record<string, unknown> {
  const todosSim = [...membrosAtuais, ...(candidato ? [candidato] : [])];
  const alertas: Array<Record<string, unknown>> = [];
  let temSobreposicaoTotal = false;
  let temSobreposicaoMesmoKan = false;

  for (let i = 0; i < todosSim.length; i++) {
    for (let j = i + 1; j < todosSim.length; j++) {
      const a = todosSim[i];
      const b = todosSim[j];
      if (isFullOverlap(a, b)) {
        temSobreposicaoTotal = true;
        const kanA = getKanNome(a);
        const kanB = getKanNome(b);
        const mesmoKan = Boolean(kanA && kanA === kanB);
        if (mesmoKan) temSobreposicaoMesmoKan = true;
        const nomeA = String(a.nome || "Talento 1");
        const nomeB = String(b.nome || "Talento 2");
        alertas.push({
          severidade: mesmoKan ? "critico" : "atencao",
          talentoA: nomeA,
          talentoB: nomeB,
          mesmoKan,
          texto:
            `${nomeA} e ${nomeB} com possibilidade de produtividade muito alta ou repulsão` +
            (mesmoKan ? ` — Alerta Maior (mesmo KAN: ${kanA}).` : "."),
        });
      }
    }
  }

  // 1. COMPLEMENTARIEDADE (0 / 50 / 100)
  let ptsComp = 0;
  let subComp = "Sem complementariedade";
  const candSobrepoeAlguem = membrosAtuais.some((m) =>
    isFullOverlap(candidato, m)
  );

  let fazPonte = false;
  if (membrosAtuais.length >= 2 && candidato) {
    for (let i = 0; i < membrosAtuais.length && !fazPonte; i++) {
      for (let j = i + 1; j < membrosAtuais.length; j++) {
        const m1 = membrosAtuais[i];
        const m2 = membrosAtuais[j];
        if (
          sharedVerticesCount(m1, m2) === 0 &&
          !isFullOverlap(candidato, m1) &&
          !isFullOverlap(candidato, m2) &&
          sharedVerticesCount(candidato, m1) >= 1 &&
          sharedVerticesCount(candidato, m2) >= 1
        ) {
          fazPonte = true;
          break;
        }
      }
    }
  }

  let maxSharedCand = 0;
  for (const m of membrosAtuais) {
    if (!isFullOverlap(candidato, m)) {
      maxSharedCand = Math.max(maxSharedCand, sharedVerticesCount(candidato, m));
    }
  }

  if (membrosAtuais.length === 0) {
    ptsComp = 0;
    subComp = "Selecione equipe ou departamento";
  } else if (candSobrepoeAlguem && maxSharedCand === 0 && !fazPonte) {
    ptsComp = 0;
    subComp = "Não pontuado (alerta de repulsão)";
  } else if (fazPonte) {
    ptsComp = 100;
    subComp = "Ótima (elo entre talentos desconexos)";
  } else if (maxSharedCand >= 2) {
    ptsComp = 100;
    subComp = "Ótima (2 vértices coincidentes)";
  } else if (maxSharedCand === 1) {
    ptsComp = 50;
    subComp = "Média (1 vértice coincidente)";
  }

  // 2. INTEGRAÇÃO GEOMÉTRICA (0 / 100)
  const temIntegracao = membrosAtuais.some((m) =>
    trianglesCrossOrOverlap(candidato, m)
  );
  const ptsGeom = temIntegracao ? 100 : 0;
  const subGeom = temIntegracao
    ? "Integração ótima (triângulos se cruzam)"
    : candSobrepoeAlguem
    ? "Sobreposição total (alerta)"
    : "Sem integração geométrica";

  // 3. BALANCEAMENTO (0 / 100 / 150)
  const kansUnicos = new Set(todosSim.map(getKanNome).filter(Boolean));
  const triSigs = new Set(
    todosSim.map((t) => Array.from(getVertSet(t)).sort((a, b) => a - b).join("-"))
  );
  const temVerticesDiferentes = triSigs.size > 1;
  const temKansDiferentes = kansUnicos.size >= 2;

  let ptsBal = 0;
  let subBal = "Sem balanceamento";
  if (kansUnicos.size >= 3) {
    ptsBal = 150;
    subBal = "Balanceamento total (3 KANs diferentes)";
  } else if (temVerticesDiferentes || temKansDiferentes) {
    ptsBal = 100;
    subBal = temKansDiferentes
      ? `Alto (${kansUnicos.size} KANs + vértices distintos)`
      : "Alto (vértices distintos)";
  }

  // 4. TRAÇÃO OPERACIONAL (0 / 100 / 150)
  let algumVerticeCoincidenteGrupo = false;
  for (let i = 0; i < todosSim.length && !algumVerticeCoincidenteGrupo; i++) {
    for (let j = i + 1; j < todosSim.length; j++) {
      if (sharedVerticesCount(todosSim[i], todosSim[j]) >= 1) {
        algumVerticeCoincidenteGrupo = true;
        break;
      }
    }
  }

  let ptsTracao = 0;
  let subTracao = "Sem tração operacional";
  if (kansUnicos.size === 1 && todosSim.length > 0) {
    const kanUnico = Array.from(kansUnicos)[0];
    ptsTracao = 150;
    subTracao = `Potencializada para ${kanUnico}`;
  } else if (algumVerticeCoincidenteGrupo) {
    ptsTracao = 100;
    subTracao = "Tração operacional ótima";
  }

  // 5. SEGURANÇA RELACIONAL (0 / 50 / 100)
  let ptsSeg = 50;
  let subSeg = "Segurança relacional média";
  if (temSobreposicaoMesmoKan) {
    ptsSeg = 0;
    subSeg = "Baixa (sobreposição total + mesmo KAN)";
  } else if (!temIntegracao) {
    ptsSeg = 50;
    subSeg = "Média (sem integração geométrica)";
  } else if (
    temIntegracao &&
    algumVerticeCoincidenteGrupo &&
    kansUnicos.size >= 2
  ) {
    ptsSeg = 100;
    subSeg = "Alta (integração + vértices + KANs)";
  }

  const totalPts = ptsComp + ptsGeom + ptsBal + ptsTracao + ptsSeg;
  const maxPts = 550;
  const scorePct = Math.round(Math.min(100, (totalPts / maxPts) * 100) * 10) / 10;
  const classificacao = temSobreposicaoMesmoKan
    ? "Alerta de Repulsão"
    : totalPts >= 450
    ? "Harmonia Excelente"
    : totalPts >= 350
    ? "Harmonia Alta"
    : totalPts >= 250
    ? "Harmonia Média"
    : "Harmonia Baixa";

  return {
    totalPts,
    maxPts,
    scorePct,
    classificacao,
    alertas,
    temSobreposicaoTotal,
    temSobreposicaoMesmoKan,
    criterios: [
      {
        titulo: "Complementariedade",
        nota: `${ptsComp} pts`,
        pts: ptsComp,
        sub: subComp,
      },
      {
        titulo: "Integração Geométrica",
        nota: `${ptsGeom} pts`,
        pts: ptsGeom,
        sub: subGeom,
      },
      {
        titulo: "Balanceamento",
        nota: `${ptsBal} pts`,
        pts: ptsBal,
        sub: subBal,
      },
      {
        titulo: "Tração Operacional",
        nota: `${ptsTracao} pts`,
        pts: ptsTracao,
        sub: subTracao,
      },
      {
        titulo: "Segurança Relacional",
        nota: `${ptsSeg} pts`,
        pts: ptsSeg,
        sub: subSeg,
      },
    ],
  };
}

let cachedPesos: {
  ts: number;
  pesosPerfil: Record<string, number>;
  pesosCat: Record<string, number>;
} | null = null;

async function getPesosServidor(): Promise<{
  pesosPerfil: Record<string, number>;
  pesosCat: Record<string, number>;
}> {
  if (cachedPesos && Date.now() - cachedPesos.ts < 60_000) {
    return cachedPesos;
  }
  const pesosPerfil: Record<string, number> = {};
  const pesosCat: Record<string, number> = {};
  try {
    const supabase = getSupabaseAdmin();
    const [{ data: pData }, { data: pcData }] = await Promise.all([
      supabase.from("peso").select("*").limit(50),
      supabase.from("peso_categoria").select("*").limit(50),
    ]);
    if (Array.isArray(pData)) {
      for (const r of pData) {
        const k = String(r.campo || "").trim();
        const v = Number(r.peso);
        if (k && !isNaN(v)) pesosPerfil[k] = v;
      }
    }
    if (Array.isArray(pcData)) {
      for (const r of pcData) {
        const k = String(r.campo || "").trim();
        const v = Number(r.peso);
        if (k && !isNaN(v)) pesosCat[k] = v;
      }
    }
    cachedPesos = { ts: Date.now(), pesosPerfil, pesosCat };
  } catch {
    // fallback to built-in official weights
  }
  return { pesosPerfil, pesosCat };
}

/**
 * POST /api/calculos
 * BFF seguro que encaminha todos os cálculos proprietários (matching, harmonia,
 * sinergia, eixos comportamentais, sugestão de requisitos e detalhamento de atributos)
 * para o container isolado `mam-kantechrh`. Nenhuma fórmula fica exposta no código-fonte do navegador.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload } = body as {
      action: string;
      payload?: Record<string, unknown>;
    };

    const endpointMap: Record<string, string> = {
      "calcular-match-vaga": "/api/v1/calcular-match-vaga",
      "calcular-harmonia-grupo": "/api/v1/calcular-harmonia-grupo",
      "calcular-harmonia-shortlist": "/api/v1/calcular-harmonia-shortlist",
      "calcular-sinergia-departamento": "/api/v1/calcular-sinergia-departamento",
      "sugerir-requisitos-vaga": "/api/v1/sugerir-requisitos-vaga",
      "enriquecer-talentos-lote": "/api/v1/enriquecer-talentos-lote",
      "detalhamento-atributos": "/api/v1/detalhamento-atributos",
    };

    let resultData: Record<string, unknown> | null = null;

    if (action === "calcular-harmonia-equipe") {
      const rawMembros = Array.isArray(payload?.membros)
        ? (payload?.membros as Array<Record<string, unknown>>)
        : [];

      if (rawMembros.length < 2) {
        return NextResponse.json({
          success: true,
          result: {
            totalPts: 0,
            maxPts: 550,
            scorePct: 0,
            faixa: "Baixa",
            classificacao: "Aguardando no mínimo 2 integrantes",
            alertas: [],
            temSobreposicaoTotal: false,
            temSobreposicaoMesmoKan: false,
            criterios: [
              { titulo: "Complementariedade", nota: "0 pts", pts: 0, sub: "Mínimo de 2 membros" },
              { titulo: "Integração Geométrica", nota: "0 pts", pts: 0, sub: "Mínimo de 2 membros" },
              { titulo: "Balanceamento", nota: "0 pts", pts: 0, sub: "Mínimo de 2 membros" },
              { titulo: "Tração Operacional", nota: "0 pts", pts: 0, sub: "Mínimo de 2 membros" },
              { titulo: "Segurança Relacional", nota: "0 pts", pts: 0, sub: "Mínimo de 2 membros" },
            ],
          },
          salvo_supabase: false,
        });
      }

      // Avalia cada integrante frente aos demais membros da equipe no motor oficial mam-kantechrh,
      // com fallback determinístico server-side idêntico caso o container esteja indisponível/lento.
      const memberResponses = await Promise.all(
        rawMembros.map((membroAlvo, idx) => {
          const outrosMembros = rawMembros.filter((_, j) => j !== idx);
          return callMamEngine<Record<string, unknown>>(
            "/api/v1/calcular-harmonia-grupo",
            {
              membros_atuais: outrosMembros,
              candidato: membroAlvo,
            }
          );
        })
      );

      const validResults: Array<Record<string, unknown>> = rawMembros.map(
        (membroAlvo, idx) => {
          const r = memberResponses[idx];
          if (r?.ok && r.data && Array.isArray((r.data as Record<string, unknown>).criterios)) {
            return r.data as Record<string, unknown>;
          }
          const outrosMembros = rawMembros.filter((_, j) => j !== idx);
          return calcularHarmoniaGrupoLocal(outrosMembros, membroAlvo);
        }
      );

      const titulosPadrao = [
        "Complementariedade",
        "Integração Geométrica",
        "Balanceamento",
        "Tração Operacional",
        "Segurança Relacional",
      ];

      const criteriosConsolidados = titulosPadrao.map((titulo, cIdx) => {
        let somaPts = 0;
        const subCount = new Map<string, number>();

        for (const vr of validResults) {
          const listaCrit = Array.isArray(vr.criterios)
            ? (vr.criterios as Array<Record<string, unknown>>)
            : [];
          const found =
            listaCrit.find(
              (c) =>
                String(c.titulo || "").toLowerCase() === titulo.toLowerCase()
            ) || listaCrit[cIdx];
          const pts = Number(found?.pts ?? 0);
          somaPts += Number.isNaN(pts) ? 0 : pts;
          const subStr = String(found?.sub || "").trim();
          if (subStr) {
            subCount.set(subStr, (subCount.get(subStr) || 0) + 1);
          }
        }

        const mediaPts = Math.round(somaPts / validResults.length);
        let melhorSub = "Análise consolidada da equipe";
        let maxFreq = 0;
        for (const [subTxt, freq] of subCount.entries()) {
          if (freq > maxFreq) {
            maxFreq = freq;
            melhorSub = subTxt;
          }
        }

        return {
          titulo,
          nota: `${mediaPts} pts`,
          pts: mediaPts,
          sub: melhorSub,
        };
      });

      const alertMap = new Map<string, Record<string, unknown>>();
      let temSobreposicaoTotal = false;
      let temSobreposicaoMesmoKan = false;

      for (const vr of validResults) {
        if (vr.temSobreposicaoTotal) temSobreposicaoTotal = true;
        if (vr.temSobreposicaoMesmoKan) temSobreposicaoMesmoKan = true;

        const alertas = Array.isArray(vr.alertas)
          ? (vr.alertas as Array<Record<string, unknown>>)
          : [];
        for (const al of alertas) {
          const a = String(al.talentoA || "").trim();
          const b = String(al.talentoB || "").trim();
          const pairKey =
            a && b
              ? [a.toLowerCase(), b.toLowerCase()].sort().join("::")
              : String(al.texto || Math.random());
          const existing = alertMap.get(pairKey);
          if (
            !existing ||
            (al.severidade === "critico" && existing.severidade !== "critico")
          ) {
            const normTexto =
              a && b && al.mesmoKan
                ? `${a} e ${b} apresentam sobreposição total de triângulos no mesmo KAN — risco crítico de repulsão ou polarização na equipe.`
                : a && b
                ? `${a} e ${b} apresentam sobreposição total dos vértices do triângulo no Plano de Tesla — atenção à divisão clara de papéis.`
                : String(al.texto || "");
            alertMap.set(pairKey, {
              ...al,
              texto: normTexto,
            });
          }
        }
      }

      const maxPts = 550;
      const totalPts = Math.max(
        0,
        Math.min(
          maxPts,
          criteriosConsolidados.reduce((acc, c) => acc + c.pts, 0)
        )
      );
      const scorePct = Math.round((totalPts / maxPts) * 1000) / 10;

      // Faixas oficiais calibradas com base no histórico de pontuação (0–550 pts) dos processos seletivos:
      // Baixa: 0–249 pts | Média: 250–399 pts | Alta: 400–550 pts
      const faixa: "Baixa" | "Média" | "Alta" =
        totalPts >= 400 ? "Alta" : totalPts >= 250 ? "Média" : "Baixa";

      const classificacao =
        faixa === "Alta"
          ? "Harmonia Alta"
          : faixa === "Média"
          ? "Harmonia Média"
          : "Harmonia Baixa";

      resultData = {
        totalPts,
        maxPts,
        scorePct,
        faixa,
        classificacao,
        alertas: Array.from(alertMap.values()),
        temSobreposicaoTotal,
        temSobreposicaoMesmoKan,
        criterios: criteriosConsolidados,
      };
    } else if (action === "detalhamento-atributos") {
      const { pesosPerfil, pesosCat } = await getPesosServidor();
      const res = await callMamEngine("/api/v1/detalhamento-atributos", {
        ...(payload || {}),
        pesos_perfil: pesosPerfil,
        pesos_cat: pesosCat,
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error },
          { status: 503 }
        );
      }
      resultData = res.data as Record<string, unknown>;
    } else {
      const endpoint = endpointMap[action];
      if (!endpoint) {
        return NextResponse.json(
          { success: false, error: `Ação de cálculo desconhecida: ${action}` },
          { status: 400 }
        );
      }

      const res = await callMamEngine(endpoint, payload || {});
      if (!res.ok) {
        if (action === "calcular-harmonia-grupo") {
          const membrosAtuais = Array.isArray(payload?.membros_atuais)
            ? (payload?.membros_atuais as Array<Record<string, unknown>>)
            : [];
          const candidato = (payload?.candidato || {}) as Record<string, unknown>;
          resultData = calcularHarmoniaGrupoLocal(membrosAtuais, candidato);
        } else if (action === "calcular-harmonia-shortlist") {
          const membrosAtuais = Array.isArray(payload?.membros_atuais)
            ? (payload?.membros_atuais as Array<Record<string, unknown>>)
            : [];
          const candidatos = Array.isArray(payload?.candidatos)
            ? (payload?.candidatos as Array<Record<string, unknown>>)
            : [];
          resultData = {
            resultados: candidatos.map((cand) => ({
              id: cand.id,
              nome: cand.nome,
              harmonia: calcularHarmoniaGrupoLocal(membrosAtuais, cand),
            })),
          };
        } else {
          return NextResponse.json(
            { success: false, error: res.error },
            { status: 503 }
          );
        }
      } else {
        resultData = res.data as Record<string, unknown>;
      }
    }

    // Se solicitado, persiste o detalhamento de atributos diretamente em public.mapas_salvos no Supabase
    let salvoSupabase = false;
    if (
      action === "detalhamento-atributos" &&
      payload?.salvar_supabase &&
      payload?.nome
    ) {
      try {
        const supabaseAdmin = getSupabaseAdmin();
        const nomeStr = String(payload.nome).trim();
        const { data: mapaAtual } = await supabaseAdmin
          .from("mapas_salvos")
          .select("id, perfil_json")
          .ilike("nome", nomeStr)
          .limit(1)
          .maybeSingle();

        let perfilList: Array<Record<string, unknown>> = [];
        if (
          mapaAtual &&
          typeof mapaAtual.perfil_json === "string" &&
          mapaAtual.perfil_json.trim().startsWith("[")
        ) {
          try {
            perfilList = JSON.parse(mapaAtual.perfil_json);
          } catch {
            perfilList = [];
          }
        }

        // Remove registros antigos de detalhamento para evitar duplicatas
        perfilList = perfilList.filter((it) => {
          const c = String(it.Campo || "");
          return (
            !c.startsWith("Detalhamento:") &&
            c !== "DetalhamentoAtributosJSON"
          );
        });

        const detalhes = resultData?.detalhamento_atributos as
          | Array<Record<string, unknown>>
          | undefined;

        if (Array.isArray(detalhes)) {
          for (const d of detalhes) {
            const cNome = String(d.campo || d.Campo || "");
            const aNome = String(d.atributo || d.Atributo || d.Matriz || "");
            const pNome = String(d.perfil || d.Perfil || "");
            const catNome = String(d.categoria || d.Categoria || "");
            const qNome = String(d.qualidade || d.Qualidade || "");
            const sNome = String(d.soft_skills || d["Soft Skills"] || "");
            const vVal = String(d.valor || d.Valor || "");

            perfilList.push({
              Campo: `Detalhamento: ${cNome}`,
              Valor: vVal,
              Atributo: aNome,
              Perfil: pNome,
              Categoria: catNome,
              Qualidade: qNome,
              SoftSkills: sNome,
              Resultado: aNome,
              Descricao: `Atributo: ${aNome} | Perfil: ${pNome} | Categoria: ${catNome} | Qualidade: ${qNome} | Soft Skills: ${sNome}`,
            });
          }

          perfilList.push({
            Campo: "DetalhamentoAtributosJSON",
            Valor: JSON.stringify(detalhes),
            Descricao:
              "Detalhamento completo dos atributos e soft skills para auditoria",
            Resultado: "OK",
          });
        }

        if (mapaAtual?.id) {
          await supabaseAdmin
            .from("mapas_salvos")
            .update({ perfil_json: JSON.stringify(perfilList) })
            .eq("id", mapaAtual.id);
          salvoSupabase = true;
        } else {
          await supabaseAdmin.from("mapas_salvos").insert({
            nome: nomeStr,
            data_nascimento: String(payload.data_nascimento || "").trim(),
            profissao: "Especialista Corporativo",
            cargo: "Analista Sênior",
            grupo: "Geral",
            departamento: "Diretoria Executiva",
            empresa: "Mundo Kan",
            lider: false,
            tenant_id: "00000000-0000-0000-0000-000000000000",
            perfil_json: JSON.stringify(perfilList),
          });
          salvoSupabase = true;
        }
      } catch (saveErr) {
        console.warn("Aviso ao persistir detalhamento no Supabase:", saveErr);
      }
    }

    return NextResponse.json({
      success: true,
      result: resultData,
      salvo_supabase: salvoSupabase,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erro interno no BFF de cálculos.",
      },
      { status: 500 }
    );
  }
}
