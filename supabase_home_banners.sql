-- ============================================================================
-- TABELA: public.home_banners (Curadoria de Frases de RH & Artigos na Home)
-- Execute este script no SQL Editor do Supabase.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.home_banners (
  id BIGSERIAL PRIMARY KEY,
  tipo TEXT NOT NULL DEFAULT 'citacao' CHECK (tipo IN ('citacao', 'artigo')),
  texto TEXT NOT NULL,
  autor TEXT NOT NULL DEFAULT 'KantechRH',
  tag TEXT NOT NULL DEFAULT 'Liderança & Pessoas',
  url_link TEXT DEFAULT '',
  label_botao TEXT NOT NULL DEFAULT 'Ler artigo',
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_home_banners_ativo_ordem
  ON public.home_banners (ativo, ordem ASC, id ASC);

-- Dados iniciais (curadoria KantechRH) — inseridos apenas se a tabela estiver vazia
INSERT INTO public.home_banners (tipo, texto, autor, tag, url_link, label_botao, ativo, ordem)
SELECT * FROM (
  VALUES
    (
      'artigo',
      'Cultura não é o que você escreve na parede, mas os comportamentos que o seu time recompensa todos os dias.',
      'Artigo KantechRH · O humano no centro',
      'Liderança & Pessoas',
      'https://www.kantechrh.com.br',
      'Ler artigo',
      TRUE,
      1
    ),
    (
      'citacao',
      'Contratar por currículo e demitir por comportamento é o custo mais caro e evitável do RH moderno.',
      'Metodologia KAN · People Analytics',
      'Seleção Preditiva',
      'https://www.kantechrh.com.br',
      'Explorar método',
      TRUE,
      2
    ),
    (
      'artigo',
      'Equipes de alta performance não nascem de perfis idênticos, mas da complementaridade consciente de forças.',
      'Blog KantechRH · Harmonia de Equipes',
      'People Analytics',
      'https://www.kantechrh.com.br',
      'Ler artigo',
      TRUE,
      3
    )
) AS seed(tipo, texto, autor, tag, url_link, label_botao, ativo, ordem)
WHERE NOT EXISTS (SELECT 1 FROM public.home_banners LIMIT 1);
