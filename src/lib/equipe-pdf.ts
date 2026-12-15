export interface EquipePdfMember {
  nome: string;
  cargo: string;
  avatar?: string;
  isLider?: boolean;
  perfilPredominante: string;
  kanNome: string;
  forcas: string;
  contexto: string;
  riscoPrior: string;
  scoresEixos: Record<string, number>;
}

export interface EquipePdfSoftSkill {
  nome: string;
  pontos: number;
  membrosCount: number;
  totalMembros: number;
}

export interface EquipePdfHarmonia {
  totalPts: number;
  maxPts: number;
  scorePct: number;
  faixa: "Baixa" | "Média" | "Alta";
  classificacao?: string;
  criterios?: Array<{
    titulo: string;
    nota: string;
    pts?: number;
    sub?: string;
  }>;
  alertas?: Array<{
    severidade?: "critico" | "atencao";
    texto: string;
  }>;
}

export interface EquipePdfParams {
  equipeNome: string;
  departamento?: string;
  empresa?: string;
  membros: EquipePdfMember[];
  eixosOrdem: readonly string[];
  triangleSvgHtml?: string;
  softSkills?: EquipePdfSoftSkill[];
  harmonia?: EquipePdfHarmonia;
}

function esc(val?: string | number | null): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getKanKind(kanNome?: string | null): "criacao" | "movimento" | "finalidade" {
  const norm = (kanNome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (norm.includes("criac")) return "criacao";
  if (norm.includes("movim")) return "movimento";
  return "finalidade";
}

function getKanSvgHtml(kanNome?: string | null, color = "#f97316", size = 13): string {
  const kind = getKanKind(kanNome);
  const attrs = `xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;flex-shrink:0;"`;
  if (kind === "criacao") {
    return `<svg ${attrs}><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`;
  }
  if (kind === "movimento") {
    return `<svg ${attrs}><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>`;
  }
  return `<svg ${attrs}><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`;
}

function getHeatmapColors(pts: number): { bg: string; text: string; label: string } {
  if (pts >= 600) return { bg: "#009e3c", text: "#ffffff", label: "Muito Alto" };
  if (pts >= 450) return { bg: "#42d374", text: "#ffffff", label: "Alto" };
  if (pts >= 300) return { bg: "#8ce2ad", text: "#064e3b", label: "Médio" };
  if (pts >= 150) return { bg: "#c3eed4", text: "#065f46", label: "Discreto" };
  return { bg: "#e6f7ed", text: "#065f46", label: "Baixo" };
}

export function buildEquipePdfBodyHtml(params: EquipePdfParams): string {
  const {
    equipeNome,
    departamento,
    empresa,
    membros,
    eixosOrdem,
    triangleSvgHtml,
    softSkills,
    harmonia,
  } = params;

  const dataGeracao = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const subtituloParts = [
    departamento ? `Departamento: <strong style="color:#1e293b;">${esc(departamento)}</strong>` : "",
    empresa ? `Empresa: <strong style="color:#1e293b;">${esc(empresa)}</strong>` : "",
    `<strong style="color:#1e293b;">${membros.length}</strong> ${membros.length === 1 ? "membro" : "membros"}`,
    `Emitido em ${dataGeracao}`,
  ].filter(Boolean);

  // 1. Cards de Perfil Comportamental por Membro (layout limpo que nunca corta em A4)
  const membrosCardsHtml = membros
    .map(
      (m) => `
      <div class="avoid-break" style="border:1.5px solid #fb923c;border-radius:12px;background:#ffffff;overflow:hidden;margin-bottom:12px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;background:rgba(251,146,60,0.06);border-bottom:1px solid rgba(251,146,60,0.3);">
          <div style="display:flex;align-items:center;gap:10px;">
            ${
              m.avatar
                ? `<img src="${esc(m.avatar)}" alt="${esc(m.nome)}" style="width:36px;height:36px;border-radius:999px;border:2px solid #ea580c;object-fit:cover;flex-shrink:0;" />`
                : `<div style="width:36px;height:36px;border-radius:999px;border:2px solid #ea580c;background:#fff7ed;color:#ea580c;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex-shrink:0;">${esc(m.nome.charAt(0))}</div>`
            }
            <div>
              <div style="font-size:13px;font-weight:800;color:#0f172a;">
                ${esc(m.nome)} ${m.isLider ? `<span style="background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:999px;padding:1px 7px;font-size:9px;font-weight:800;margin-left:4px;">👑 LÍDER</span>` : ""}
              </div>
              <div style="font-size:11px;color:#64748b;font-weight:500;">${esc(m.cargo || "Integrante")}</div>
            </div>
          </div>
          <div style="display:inline-flex;align-items:center;gap:5px;background:#fff7ed;border:1px solid rgba(249,115,22,0.35);border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;color:#c2410c;">
            ${getKanSvgHtml(m.kanNome, "#ea580c", 12)}
            <span>KAN: ${esc(m.kanNome || "—")}</span>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <tr>
            <td style="width:22%;padding:8px 12px;font-weight:700;color:#334155;background:#f8fafc;border-right:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;">Perfil Predominante</td>
            <td style="padding:8px 12px;color:#0f172a;font-weight:700;border-bottom:1px solid #e2e8f0;">${esc(m.perfilPredominante || "—")}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;font-weight:700;color:#334155;background:#f8fafc;border-right:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;">Forças Centrais</td>
            <td style="padding:8px 12px;color:#334155;line-height:1.45;border-bottom:1px solid #e2e8f0;">${esc(m.forcas || "—")}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;font-weight:700;color:#334155;background:#f8fafc;border-right:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;">Contexto Ideal</td>
            <td style="padding:8px 12px;color:#334155;line-height:1.45;border-bottom:1px solid #e2e8f0;">${esc(m.contexto || "—")}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;font-weight:700;color:#b45309;background:#fffbeb;border-right:1px solid #e2e8f0;">Risco Prioritário</td>
            <td style="padding:8px 12px;color:#78350f;line-height:1.45;background:#fffbeb;">${esc(m.riscoPrior || "—")}</td>
          </tr>
        </table>
      </div>
    `
    )
    .join("");

  // 2. Mapa de Calor — 9 Eixos Comportamentais (membros + média da equipe)
  const eixosRowsHtml = eixosOrdem
    .map((eixo, idx) => {
      const valores = membros.map((m) => Math.round(Number(m.scoresEixos?.[eixo]) || 0));
      const media =
        valores.length > 0
          ? Math.round(valores.reduce((a, b) => a + b, 0) / valores.length)
          : 0;
      const medStyle = getHeatmapColors(media);
      const borderB = idx < eixosOrdem.length - 1 ? "border-bottom:1px solid #e2e8f0;" : "";

      const cellsHtml = valores
        .map((pts) => {
          const st = getHeatmapColors(pts);
          return `<td style="padding:6px 6px;text-align:center;${borderB}border-right:1px solid #e2e8f0;background:${st.bg};color:${st.text};font-weight:700;font-size:11px;">${pts}</td>`;
        })
        .join("");

      return `
        <tr>
          <td style="padding:7px 10px;font-weight:700;color:#0f172a;background:#f8fafc;${borderB}border-right:1px solid #e2e8f0;font-size:11px;white-space:nowrap;">${esc(eixo)}</td>
          ${cellsHtml}
          <td style="padding:6px 8px;text-align:center;${borderB}background:${medStyle.bg};color:${medStyle.text};font-weight:800;font-size:11px;">${media} <span style="font-size:9px;opacity:0.9;">(${medStyle.label})</span></td>
        </tr>
      `;
    })
    .join("");

  const membrosHeadersHtml = membros
    .map(
      (m) =>
        `<th style="padding:7px 6px;text-align:center;font-size:10px;font-weight:700;color:#334155;border-right:1px solid #e2e8f0;border-bottom:1.5px solid #fb923c;background:#f8fafc;">${esc(
          m.nome.split(" ").slice(0, 2).join(" ")
        )}</th>`
    )
    .join("");

  // 3. Harmonia (Score Oficial + 5 Critérios + Alertas)
  const harmoniaHtml = harmonia
    ? (() => {
        const faixaColor =
          harmonia.faixa === "Alta"
            ? "#059669"
            : harmonia.faixa === "Média"
            ? "#ea580c"
            : "#dc2626";
        const faixaBg =
          harmonia.faixa === "Alta"
            ? "#d1fae5"
            : harmonia.faixa === "Média"
            ? "#ffedd5"
            : "#fee2e2";
        const barPct = Math.min(100, Math.max(0, Math.round(harmonia.scorePct || 0)));

        return `
    <div class="avoid-break" style="margin-top:20px;">
      <h2 style="font-size:14px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#0f172a;margin:0 0 10px 0;">
        SCORE E ANÁLISE DE HARMONIA DA EQUIPE
      </h2>
      <div style="border:1.5px solid #fb923c;border-radius:12px;padding:14px 16px;background:#ffffff;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#64748b;">
              Score Oficial de Harmonia da Equipe
            </div>
            <div style="display:flex;align-items:baseline;gap:8px;margin-top:2px;">
              <span style="font-size:26px;font-weight:800;color:${faixaColor};">${harmonia.scorePct}%</span>
              <span style="font-size:12px;font-weight:700;color:#475569;">(${harmonia.totalPts} / ${harmonia.maxPts} pts)</span>
              <span style="background:${faixaBg};color:${faixaColor};border:1px solid ${faixaColor}40;border-radius:999px;padding:2px 10px;font-size:10.5px;font-weight:800;">
                Harmonia ${esc(harmonia.faixa)}
              </span>
            </div>
            ${
              harmonia.classificacao
                ? `<div style="margin-top:3px;font-size:11px;color:#475569;font-weight:500;">${esc(harmonia.classificacao)}</div>`
                : ""
            }
          </div>
          <div style="width:180px;">
            <div style="height:9px;width:100%;background:#e2e8f0;border-radius:999px;overflow:hidden;">
              <div style="height:100%;width:${barPct}%;background:${faixaColor};border-radius:999px;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:3px;font-size:9px;color:#94a3b8;font-weight:600;">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>
        </div>
        ${
          harmonia.criterios && harmonia.criterios.length > 0
            ? `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:10px;">
                ${harmonia.criterios
                  .map(
                    (c) => `
                  <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 6px;background:#f8fafc;text-align:center;">
                    <div style="font-size:9.5px;font-weight:700;color:#475569;line-height:1.25;">${esc(c.titulo)}</div>
                    <div style="font-size:14px;font-weight:800;color:#18345B;margin-top:4px;">${esc(c.nota)}</div>
                    ${
                      c.sub
                        ? `<div style="font-size:9px;color:#64748b;margin-top:3px;line-height:1.25;">${esc(c.sub)}</div>`
                        : ""
                    }
                  </div>
                `
                  )
                  .join("")}
              </div>`
            : ""
        }
        ${
          harmonia.alertas && harmonia.alertas.length > 0
            ? `<div style="margin-top:10px;padding:8px 12px;border-radius:8px;background:#fff7ed;border:1px solid #fed7aa;font-size:11px;color:#9a3412;">
                <strong>Pontos de Atenção / Sobreposição:</strong>
                <ul style="margin:4px 0 0 16px;padding:0;">
                  ${harmonia.alertas
                    .map(
                      (a) =>
                        `<li style="margin-bottom:2px;${
                          a.severidade === "critico" ? "color:#b91c1c;font-weight:600;" : ""
                        }">${esc(a.texto)}</li>`
                    )
                    .join("")}
                </ul>
              </div>`
            : ""
        }
      </div>
    </div>
    `;
      })()
    : "";

  // 4. Ranking de Soft Skills da Equipe (se disponível)
  const softSkillsHtml =
    softSkills && softSkills.length > 0
      ? `
    <div class="avoid-break" style="margin-top:20px;">
      <h2 style="font-size:14px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#0f172a;margin:0 0 10px 0;">
        RANKING CONSOLIDADO DE SOFT SKILLS DA EQUIPE
      </h2>
      <div style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#ffffff;">
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead>
            <tr style="background:#f8fafc;border-bottom:1.5px solid #fb923c;">
              <th style="padding:8px 12px;text-align:left;color:#475569;font-weight:700;">Soft Skill</th>
              <th style="padding:8px 12px;text-align:center;color:#475569;font-weight:700;">Intensidade na Equipe</th>
              <th style="padding:8px 12px;text-align:right;color:#475569;font-weight:700;">Membros com a Skill</th>
            </tr>
          </thead>
          <tbody>
            ${softSkills
              .slice(0, 15)
              .map(
                (sk, idx, arr) => `
              <tr style="${idx < arr.length - 1 ? "border-bottom:1px solid #e2e8f0;" : ""}">
                <td style="padding:7px 12px;font-weight:600;color:#0f172a;">${esc(sk.nome)}</td>
                <td style="padding:7px 12px;text-align:center;font-weight:700;color:#ea580c;">
                  ${sk.pontos >= 600 ? "Muito Alta" : sk.pontos >= 300 ? "Alta" : "Presente"}
                </td>
                <td style="padding:7px 12px;text-align:right;color:#475569;">${sk.membrosCount} de ${sk.totalMembros}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
    `
      : "";

  // 5. Triângulos Harmônicos (SVG vetorial capturado da tela)
  const triangleSectionHtml = triangleSvgHtml
    ? `
    <div class="avoid-break" style="margin-top:20px;">
      <h2 style="font-size:14px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#0f172a;margin:0 0 10px 0;">
        ANÁLISE DE HARMONIA — TRIÂNGULOS NO PLANO KAN
      </h2>
      <div style="border:1.5px solid #e2e8f0;border-radius:12px;padding:16px;background:#ffffff;text-align:center;">
        <div style="max-width:460px;margin:0 auto;">
          ${triangleSvgHtml}
        </div>
        <div style="margin-top:8px;font-size:10px;color:#64748b;">
          Projeção gráfica dos integrantes no Plano KAN. A esfera preta indica o KAN de cada membro.
        </div>
      </div>
    </div>
    `
    : "";

  return `
  <!-- HEADER NO MESMO ESTILO DO DIAGNÓSTICO -->
  <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:16px 20px;margin-bottom:22px;">
    <div style="display:flex;align-items:center;gap:14px;">
      <div style="width:52px;height:52px;border-radius:14px;border:2px solid #ea580c;background:#fff7ed;color:#ea580c;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;flex-shrink:0;">
        EQ
      </div>
      <div>
        <div style="font-size:19px;font-weight:800;letter-spacing:-0.3px;color:#0f172a;">
          Análise de Equipe: <span style="color:#ea580c;">${esc(equipeNome)}</span>
        </div>
        <div style="margin-top:4px;font-size:11.5px;color:#64748b;font-weight:500;">
          ${subtituloParts.join(" • ")}
        </div>
      </div>
    </div>
    <div style="text-align:right;flex-shrink:0;">
      <div style="font-size:12px;font-weight:800;color:#18345B;">Kantech<span style="color:#ea580c;">RH</span></div>
      <div style="font-size:9.5px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.6px;">Relatório Comportamental</div>
    </div>
  </div>

  <!-- SEÇÃO 1: PERFIL COMPORTAMENTAL DOS INTEGRANTES -->
  <h2 style="font-size:14px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#0f172a;margin:0 0 10px 0;">
    PERFIL COMPORTAMENTAL DA EQUIPE
  </h2>
  ${membrosCardsHtml}

  <!-- SEÇÃO 2: MAPA DE CALOR — 9 EIXOS COMPORTAMENTAIS -->
  <div class="avoid-break" style="margin-top:20px;">
    <h2 style="font-size:14px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#0f172a;margin:0 0 10px 0;">
      MAPA DE CALOR — 9 EIXOS COMPORTAMENTAIS
    </h2>
    <div style="border:1.5px solid #fb923c;border-radius:12px;overflow:hidden;background:#ffffff;">
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr>
            <th style="padding:8px 10px;text-align:left;font-size:10px;font-weight:800;text-transform:uppercase;color:#475569;border-right:1px solid #e2e8f0;border-bottom:1.5px solid #fb923c;background:#f8fafc;">Eixo</th>
            ${membrosHeadersHtml}
            <th style="padding:8px 8px;text-align:center;font-size:10px;font-weight:800;text-transform:uppercase;color:#ea580c;border-bottom:1.5px solid #fb923c;background:#fff7ed;">Média Equipe</th>
          </tr>
        </thead>
        <tbody>
          ${eixosRowsHtml}
        </tbody>
      </table>
    </div>
  </div>

  ${harmoniaHtml}
  ${softSkillsHtml}
  ${triangleSectionHtml}
  `;
}

export function openEquipePdfPrintWindow(params: EquipePdfParams): void {
  const printWin = window.open("", "_blank", "width=1024,height=900");
  if (!printWin) return;

  const bodyHtml = buildEquipePdfBodyHtml(params);

  const htmlDoc = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Análise de Equipe - ${esc(params.equipeNome)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap');
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 24px 32px;
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
    svg {
      max-width: 100%;
      height: auto;
    }
    @page {
      size: A4;
      margin: 14mm 14mm;
    }
    .page-break {
      page-break-before: always;
    }
    .avoid-break {
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  ${bodyHtml}
  <script>
    window.addEventListener('load', function() {
      setTimeout(function() {
        window.focus();
        window.print();
      }, 350);
    });
  </script>
</body>
</html>`;

  printWin.document.open();
  printWin.document.write(htmlDoc);
  printWin.document.close();
}
