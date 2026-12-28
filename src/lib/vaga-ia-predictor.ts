export interface AtributoMatchIA {
  nome: string;
  score: number;
  palavras: string[];
}

export interface VagaIaSuggestionResult {
  kan_ideal: string[];
  perfis_ideais: string[];
  categorias_ideais: string[];
  soft_skills_ideais: string[];
  palavras_identificadas: Array<{
    palavra: string;
    atributos: string[];
  }>;
  detalhes: {
    perfis: AtributoMatchIA[];
    categorias: AtributoMatchIA[];
    soft_skills: AtributoMatchIA[];
    kans: AtributoMatchIA[];
  };
  resumo: string;
}

function norm(text?: string | null): string {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

interface LexicalRule {
  keywords: string[];
  weight?: number;
  kans?: string[];
  perfis?: string[];
  categorias?: string[];
  soft_skills?: string[];
}

const LEXICAL_RULES: LexicalRule[] = [
  // Liderança / Gestão / Executivo
  {
    keywords: [
      "lideranca",
      "liderar",
      "lider",
      "gestao de pessoas",
      "gestao de equipe",
      "gestor",
      "gerente",
      "diretor",
      "head",
      "coordenador",
      "supervisao",
      "c-level",
      "ceo",
      "cfo",
      "cto",
      "vp",
      "mentoria",
      "desenvolvimento de equipe",
      "tomada de decisao",
      "decisoes estrategicas",
    ],
    weight: 3,
    kans: ["Finalidade", "Movimento"],
    perfis: ["Lider", "Resultado"],
    categorias: ["Visionário", "Realizador"],
    soft_skills: ["Liderança", "Tomada de decisão", "Visão sistêmica"],
  },
  // Execução / Operação / Processos / Entregas
  {
    keywords: [
      "execucao",
      "executar",
      "operacao",
      "operacional",
      "rotina",
      "implantacao",
      "implementacao",
      "entregas",
      "prazo",
      "prazos",
      "produtividade",
      "eficiencia",
      "sla",
      "producao",
      "logistica",
      "supply chain",
      "mao na massa",
      "hands-on",
      "disciplina",
    ],
    weight: 3,
    kans: ["Finalidade"],
    perfis: ["Executor", "Resultado"],
    categorias: ["Realizador", "Organizado"],
    soft_skills: ["Produtividade", "Disciplina", "Organização", "Gestão do tempo"],
  },
  // Finanças / Controladoria / Fiscal / Auditoria / Compliance
  {
    keywords: [
      "financeiro",
      "financas",
      "controladoria",
      "controller",
      "contabil",
      "contabilidade",
      "fiscal",
      "tributario",
      "auditoria",
      "compliance",
      "governanca",
      "orcamento",
      "budget",
      "dre",
      "fluxo de caixa",
      "balanco",
      "fechamento",
      "riscos",
      "normas",
      "etica",
      "regulatorio",
      "juridico",
    ],
    weight: 3,
    kans: ["Finalidade"],
    perfis: ["Executor", "Resultado"],
    categorias: ["Analítico", "Organizado", "Justo"],
    soft_skills: [
      "Atenção / foco",
      "Organização",
      "Ética / responsabilidade",
      "Disciplina",
      "Pensamento crítico",
      "Tomada de decisão",
    ],
  },
  // Dados / Análise / Tecnologia / Engenharia / Desenvolvimento
  {
    keywords: [
      "dados",
      "analytics",
      "bi",
      "power bi",
      "sql",
      "python",
      "analise",
      "analitico",
      "indicadores",
      "kpi",
      "metricas",
      "relatorios",
      "diagnostico",
      "tecnologia",
      "software",
      "desenvolvimento",
      "desenvolvedor",
      "engenharia",
      "sistemas",
      "arquitetura",
      "cloud",
      "automacao",
      "ia",
      "inteligencia artificial",
    ],
    weight: 3,
    kans: ["Criação", "Finalidade"],
    perfis: ["Criativo", "Executor"],
    categorias: ["Analítico", "Conhecimento", "Inovador"],
    soft_skills: [
      "Resolução de problemas",
      "Pensamento crítico",
      "Visão sistêmica",
      "Atenção / foco",
      "Aprendizado contínuo",
    ],
  },
  // Inovação / Produto / Estratégia / Criatividade / Marketing
  {
    keywords: [
      "inovacao",
      "inovar",
      "criativo",
      "criatividade",
      "design",
      "ux",
      "ui",
      "produto",
      "product",
      "estrategia",
      "estrategico",
      "novos negocios",
      "transformacao",
      "melhoria continua",
      "projetos",
      "ideacao",
      "branding",
      "marketing",
      "campanha",
    ],
    weight: 3,
    kans: ["Criação"],
    perfis: ["Criativo", "Influenciador"],
    categorias: ["Inovador", "Visionário", "Intuitivo"],
    soft_skills: [
      "Criatividade",
      "Inovação / melhoria contínua",
      "Visão sistêmica",
      "Aprendizado contínuo",
      "Adaptabilidade / flexibilidade",
    ],
  },
  // Comercial / Vendas / Negociação / Metas / Growth
  {
    keywords: [
      "comercial",
      "vendas",
      "vendedor",
      "b2b",
      "b2c",
      "prospeccao",
      "hunter",
      "farmer",
      "account",
      "executivo de contas",
      "negociacao",
      "negociar",
      "fechamento",
      "funil",
      "pipeline",
      "crm",
      "metas",
      "faturamento",
      "receita",
      "growth",
      "expansao",
      "clientes",
      "carteira",
    ],
    weight: 3,
    kans: ["Movimento", "Finalidade"],
    perfis: ["Vendedor", "Resultado", "Influenciador"],
    categorias: ["Realizador", "Comunicativo", "Magnético"],
    soft_skills: [
      "Comunicação assertiva",
      "Relacionamento interpessoal",
      "Proatividade",
      "Resiliência",
      "Comunicação eficaz",
    ],
  },
  // Comunicação / Relacionamento / RH / Gente & Cultura / Atendimento
  {
    keywords: [
      "comunicacao",
      "apresentacao",
      "stakeholders",
      "relacionamento",
      "parcerias",
      "networking",
      "influencia",
      "articula",
      "rh",
      "recursos humanos",
      "gente e gestao",
      "cultura",
      "people",
      "recrutamento",
      "selecao",
      "treinamento",
      "onboarding",
      "atendimento",
      "customer success",
      "cs",
      "sucesso do cliente",
      "colaboracao",
      "trabalho em equipe",
      "empatia",
      "escuta",
      "conflitos",
    ],
    weight: 3,
    kans: ["Movimento", "Criação"],
    perfis: ["Comunicador", "Influenciador"],
    categorias: ["Diplomático", "Empático", "Harmônico", "Comunicativo"],
    soft_skills: [
      "Comunicação eficaz",
      "Relacionamento interpessoal",
      "Empatia",
      "Escuta ativa",
      "Inteligência emocional",
      "Trabalho em equipe",
      "Colaboração",
    ],
  },
  // Agilidade / Mudança / Versatilidade / Pressão
  {
    keywords: [
      "agil",
      "scrum",
      "kanban",
      "dinamico",
      "mudanca",
      "mudancas",
      "adaptacao",
      "flexibilidade",
      "versatil",
      "multidisciplinar",
      "pressao",
      "desafios",
      "autonomia",
      "proativo",
      "proatividade",
      "iniciativa",
      "resiliencia",
    ],
    weight: 2,
    kans: ["Movimento"],
    perfis: ["Executor", "Comunicador"],
    categorias: ["Versátil", "Realizador"],
    soft_skills: [
      "Adaptabilidade / flexibilidade",
      "Proatividade",
      "Resiliência",
      "Resolução de problemas",
    ],
  },
];

export function preverRequisitosVagaPorTexto(params: {
  nome_vaga: string;
  departamento?: string;
  senioridade?: string;
  descricao_vaga: string;
}): VagaIaSuggestionResult {
  const tituloNorm = norm(params.nome_vaga);
  const deptoNorm = norm(params.departamento);
  const senioridadeNorm = norm(params.senioridade);
  const descNorm = norm(params.descricao_vaga);

  const kanScores = new Map<string, { score: number; palavras: Set<string> }>();
  const perfilScores = new Map<string, { score: number; palavras: Set<string> }>();
  const catScores = new Map<string, { score: number; palavras: Set<string> }>();
  const skScores = new Map<string, { score: number; palavras: Set<string> }>();
  const keywordHits = new Map<string, Set<string>>();

  const addScore = (
    map: Map<string, { score: number; palavras: Set<string> }>,
    key: string,
    pts: number,
    kw: string
  ) => {
    const cur = map.get(key) || { score: 0, palavras: new Set<string>() };
    cur.score += pts;
    cur.palavras.add(kw);
    map.set(key, cur);
  };

  for (const rule of LEXICAL_RULES) {
    const baseW = rule.weight ?? 2;
    for (const kw of rule.keywords) {
      const inTitle = tituloNorm.includes(kw);
      const inDepto = deptoNorm.includes(kw);
      const inDesc = descNorm.includes(kw);
      if (!inTitle && !inDepto && !inDesc) continue;

      const pts =
        (inTitle ? baseW * 2.2 : 0) +
        (inDepto ? baseW * 1.4 : 0) +
        (inDesc ? baseW * 1.2 : 0);

      const linkedAttrs = keywordHits.get(kw) || new Set<string>();
      for (const k of rule.kans || []) {
        addScore(kanScores, k, pts, kw);
      }
      for (const p of rule.perfis || []) {
        addScore(perfilScores, p, pts, kw);
        linkedAttrs.add(p);
      }
      for (const c of rule.categorias || []) {
        addScore(catScores, c, pts, kw);
        linkedAttrs.add(c);
      }
      for (const s of rule.soft_skills || []) {
        addScore(skScores, s, pts, kw);
        linkedAttrs.add(s);
      }
      keywordHits.set(kw, linkedAttrs);
    }
  }

  // Peso adicional pela senioridade
  if (senioridadeNorm === "executivo" || senioridadeNorm === "senior") {
    const tag = params.senioridade || "Sênior";
    addScore(perfilScores, "Lider", 2.5, tag);
    addScore(catScores, "Visionário", 1.8, tag);
    addScore(skScores, "Tomada de decisão", 2.0, tag);
    addScore(skScores, "Visão sistêmica", 1.8, tag);
  } else if (senioridadeNorm === "junior") {
    addScore(perfilScores, "Executor", 2.0, "Júnior");
    addScore(skScores, "Aprendizado contínuo", 2.5, "Júnior");
    addScore(skScores, "Trabalho em equipe", 2.0, "Júnior");
  }

  const toRanked = (
    map: Map<string, { score: number; palavras: Set<string> }>,
    limit: number
  ): AtributoMatchIA[] =>
    Array.from(map.entries())
      .map(([nome, info]) => ({
        nome,
        score: Math.round(info.score * 10) / 10,
        palavras: Array.from(info.palavras).slice(0, 5),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

  let kansRanked = toRanked(kanScores, 2);
  let perfisRanked = toRanked(perfilScores, 3);
  let catsRanked = toRanked(catScores, 3);
  let skillsRanked = toRanked(skScores, 6);

  // Fallbacks seguros caso o texto seja muito curto
  if (kansRanked.length === 0) {
    kansRanked = [
      { nome: "Finalidade", score: 1, palavras: ["padrão"] },
      { nome: "Movimento", score: 1, palavras: ["padrão"] },
    ];
  }
  if (perfisRanked.length === 0) {
    perfisRanked = [
      { nome: "Lider", score: 1, palavras: ["padrão"] },
      { nome: "Executor", score: 1, palavras: ["padrão"] },
    ];
  }
  if (catsRanked.length === 0) {
    catsRanked = [
      { nome: "Realizador", score: 1, palavras: ["padrão"] },
      { nome: "Analítico", score: 1, palavras: ["padrão"] },
    ];
  }
  if (skillsRanked.length === 0) {
    skillsRanked = [
      { nome: "Comunicação assertiva", score: 1, palavras: ["padrão"] },
      { nome: "Resolução de problemas", score: 1, palavras: ["padrão"] },
      { nome: "Proatividade", score: 1, palavras: ["padrão"] },
      { nome: "Trabalho em equipe", score: 1, palavras: ["padrão"] },
    ];
  }

  const palavrasIdentificadas = Array.from(keywordHits.entries())
    .map(([palavra, attrs]) => ({
      palavra,
      atributos: Array.from(attrs).slice(0, 4),
    }))
    .slice(0, 14);

  const resumo =
    palavrasIdentificadas.length > 0
      ? `Foram identificadas ${palavrasIdentificadas.length} palavras-chave no texto da vaga para sugerir ${perfisRanked.length} perfis, ${catsRanked.length} categorias e ${skillsRanked.length} soft skills de maior aderência.`
      : "Sugestão inicial gerada pelo cargo e senioridade. Cole a descrição completa da vaga para uma análise preditiva mais detalhada.";

  return {
    kan_ideal: kansRanked.map((x) => x.nome),
    perfis_ideais: perfisRanked.map((x) => x.nome),
    categorias_ideais: catsRanked.map((x) => x.nome),
    soft_skills_ideais: skillsRanked.map((x) => x.nome),
    palavras_identificadas: palavrasIdentificadas,
    detalhes: {
      perfis: perfisRanked,
      categorias: catsRanked,
      soft_skills: skillsRanked,
      kans: kansRanked,
    },
    resumo,
  };
}
