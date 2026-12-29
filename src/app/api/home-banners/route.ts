import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export interface HomeBannerItem {
  id: number;
  tipo: "citacao" | "artigo";
  texto: string;
  autor: string;
  tag: string;
  url_link: string;
  label_botao: string;
  ativo: boolean;
  ordem: number;
  created_at?: string;
}

const DEFAULT_FALLBACK_BANNERS: HomeBannerItem[] = [
  {
    id: -1,
    tipo: "artigo",
    texto:
      "Cultura não é o que você escreve na parede, mas os comportamentos que o seu time recompensa todos os dias.",
    autor: "Artigo KantechRH · O humano no centro",
    tag: "Liderança & Pessoas",
    url_link: "https://www.kantechrh.com.br",
    label_botao: "Ler artigo",
    ativo: true,
    ordem: 1,
  },
  {
    id: -2,
    tipo: "citacao",
    texto:
      "Contratar por currículo e demitir por comportamento é o custo mais caro e evitável do RH moderno.",
    autor: "Metodologia KAN · People Analytics",
    tag: "Seleção Preditiva",
    url_link: "https://www.kantechrh.com.br",
    label_botao: "Explorar método",
    ativo: true,
    ordem: 2,
  },
  {
    id: -3,
    tipo: "artigo",
    texto:
      "Equipes de alta performance não nascem de perfis idênticos, mas da complementaridade consciente de forças.",
    autor: "Blog KantechRH · Harmonia de Equipes",
    tag: "People Analytics",
    url_link: "https://www.kantechrh.com.br",
    label_botao: "Ler artigo",
    ativo: true,
    ordem: 3,
  },
];

export async function GET(req: NextRequest) {
  try {
    const includeAll = req.nextUrl.searchParams.get("all") === "1";
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from("home_banners")
      .select("*")
      .order("ordem", { ascending: true })
      .order("id", { ascending: true });

    if (!includeAll) {
      query = query.eq("ativo", true);
    }

    const { data, error } = await query;

    if (error) {
      // Se a tabela ainda não foi criada no Supabase, devolve fallback sem quebrar a Home
      return NextResponse.json({
        banners: DEFAULT_FALLBACK_BANNERS,
        fallback: true,
        warning: error.message,
      });
    }

    const list = (data || []) as HomeBannerItem[];
    if (!includeAll && list.length === 0) {
      return NextResponse.json({
        banners: DEFAULT_FALLBACK_BANNERS,
        fallback: true,
      });
    }

    return NextResponse.json({
      banners: list,
      fallback: false,
    });
  } catch (err) {
    return NextResponse.json({
      banners: DEFAULT_FALLBACK_BANNERS,
      fallback: true,
      warning: err instanceof Error ? err.message : "Erro ao carregar banners",
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const texto = String(body.texto || "").trim().slice(0, 180);
    if (!texto) {
      return NextResponse.json(
        { error: "O texto da citação/chamada é obrigatório." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const payload = {
      tipo: body.tipo === "artigo" ? "artigo" : "citacao",
      texto,
      autor: String(body.autor || "KantechRH").trim(),
      tag: String(body.tag || "Liderança & Pessoas").trim(),
      url_link: String(body.url_link || "").trim(),
      label_botao: String(body.label_botao || "Ler artigo").trim(),
      ativo: body.ativo !== false,
      ordem: Number.isFinite(Number(body.ordem)) ? Number(body.ordem) : 0,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("home_banners")
      .insert(payload)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, banner: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao criar banner" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const updateFields: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.tipo !== undefined) {
      updateFields.tipo = body.tipo === "artigo" ? "artigo" : "citacao";
    }
    if (body.texto !== undefined) {
      const txt = String(body.texto).trim().slice(0, 180);
      if (!txt) {
        return NextResponse.json(
          { error: "O texto não pode ficar vazio." },
          { status: 400 }
        );
      }
      updateFields.texto = txt;
    }
    if (body.autor !== undefined) updateFields.autor = String(body.autor).trim();
    if (body.tag !== undefined) updateFields.tag = String(body.tag).trim();
    if (body.url_link !== undefined)
      updateFields.url_link = String(body.url_link).trim();
    if (body.label_botao !== undefined)
      updateFields.label_botao = String(body.label_botao || "Ler artigo").trim();
    if (body.ativo !== undefined) updateFields.ativo = Boolean(body.ativo);
    if (body.ordem !== undefined && Number.isFinite(Number(body.ordem))) {
      updateFields.ordem = Number(body.ordem);
    }

    const { data, error } = await supabase
      .from("home_banners")
      .update(updateFields)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, banner: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao atualizar banner" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const idParam = req.nextUrl.searchParams.get("id");
    const id = Number(idParam);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("home_banners").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao excluir banner" },
      { status: 500 }
    );
  }
}
