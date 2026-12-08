import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { CRM_SESSION_COOKIE, verifyCrmToken } from "@/app/api/crm/auth/route";

export const dynamic = "force-dynamic";

const BUCKET_NAME = "crm-anexos";
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_INLINE_FALLBACK_BYTES = 1.5 * 1024 * 1024; // 1.5MB

function requireCrmAdmin(req: NextRequest) {
  const token = req.cookies.get(CRM_SESSION_COOKIE)?.value;
  const check = verifyCrmToken(token);
  if (!check.valid || !check.payload?.user) return null;
  return check.payload.user;
}

function sanitizeFileName(name: string): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return normalized.slice(0, 120) || "documento";
}

async function ensureBucket() {
  const supabase = getSupabaseAdmin();
  const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
  if (listErr) throw listErr;
  const exists = (buckets || []).some((b) => b.name === BUCKET_NAME);
  if (!exists) {
    const { error: createErr } = await supabase.storage.createBucket(BUCKET_NAME, {
      public: false,
      fileSizeLimit: MAX_FILE_SIZE_BYTES,
    });
    if (createErr && !String(createErr.message || "").toLowerCase().includes("already exists")) {
      throw createErr;
    }
  }
}

export async function POST(req: NextRequest) {
  const adminUser = requireCrmAdmin(req);
  if (!adminUser) {
    return NextResponse.json(
      { success: false, error: "Sessão CRM não autenticada." },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "Nenhum arquivo enviado." },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { success: false, error: "O arquivo enviado está vazio." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, error: "O arquivo excede o limite de 10 MB." },
        { status: 400 }
      );
    }

    const originalName = file.name || "documento";
    const mimeType = file.type || "application/octet-stream";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const safeName = sanitizeFileName(originalName);
    const storagePath = `movimentos/${id}_${safeName}`;

    try {
      await ensureBucket();
      const supabase = getSupabaseAdmin();
      const { error: uploadErr } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, buffer, {
          contentType: mimeType,
          upsert: false,
        });

      if (!uploadErr) {
        return NextResponse.json({
          success: true,
          anexo: {
            id,
            nome: originalName,
            tipo: mimeType,
            tamanho: file.size,
            storage_path: storagePath,
            url: `/api/crm/movimentos/anexo?path=${encodeURIComponent(storagePath)}&name=${encodeURIComponent(originalName)}`,
          },
        });
      }
    } catch {
      // Fallback para inline data URL se o storage não estiver disponível
    }

    if (file.size <= MAX_INLINE_FALLBACK_BYTES) {
      const base64 = buffer.toString("base64");
      return NextResponse.json({
        success: true,
        anexo: {
          id,
          nome: originalName,
          tipo: mimeType,
          tamanho: file.size,
          url: `data:${mimeType};base64,${base64}`,
        },
      });
    }

    return NextResponse.json(
      {
        success: false,
        error:
          "Não foi possível armazenar o arquivo no Supabase Storage (e o arquivo excede 1,5 MB para fallback).",
      },
      { status: 500 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Erro ao enviar documento.",
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const adminUser = requireCrmAdmin(req);
  if (!adminUser) {
    return NextResponse.json(
      { success: false, error: "Sessão CRM não autenticada." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const storagePath = String(searchParams.get("path") || "").trim();
    const downloadName = String(searchParams.get("name") || "documento").trim();

    if (!storagePath || !storagePath.startsWith("movimentos/") || storagePath.includes("..")) {
      return NextResponse.json(
        { success: false, error: "Caminho de anexo inválido." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .download(storagePath);

    if (error || !data) {
      return NextResponse.json(
        { success: false, error: error?.message || "Anexo não encontrado." },
        { status: 404 }
      );
    }

    const arrayBuffer = await data.arrayBuffer();
    const contentType = data.type || "application/octet-stream";
    const safeDownload = sanitizeFileName(downloadName);

    return new NextResponse(Buffer.from(arrayBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${safeDownload}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Erro ao baixar documento.",
      },
      { status: 500 }
    );
  }
}
