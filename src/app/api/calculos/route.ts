import { NextRequest, NextResponse } from "next/server";
import { callMamEngine, getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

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
      // consolidando os 5 critérios em conjunto e capturando todos os alertas entre pares do grupo.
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

      const validResults = memberResponses
        .filter((r) => r.ok && r.data)
        .map((r) => r.data as Record<string, unknown>);

      if (validResults.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error:
              memberResponses[0]?.error ||
              "Motor mam-kantechrh indisponível para cálculo de harmonia da equipe.",
          },
          { status: 503 }
        );
      }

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
        return NextResponse.json(
          { success: false, error: res.error },
          { status: 503 }
        );
      }
      resultData = res.data as Record<string, unknown>;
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
