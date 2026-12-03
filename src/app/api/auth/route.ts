import { NextRequest, NextResponse } from "next/server";
import { supabase, getSupabaseAdmin } from "@/lib/supabase";
import {
  SESSION_COOKIE_NAME,
  attachSessionCookie,
  clearSessionCookie,
  verifySessionToken,
  verifyPassword,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearFailedLoginAttempts,
  type AuthUserSession,
} from "@/lib/auth-security";

export const dynamic = "force-dynamic";
export type { AuthUserSession };

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

/**
 * GET /api/auth
 * Valida a sessão atual via cookie HttpOnly assinado + timeout de inatividade (5 min).
 * Se `?touch=1`, renova o timestamp de atividade (`lastActive`) no cookie de sessão.
 */
export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const check = verifySessionToken(token);

  if (!check.valid || !check.payload) {
    const res = NextResponse.json(
      {
        authenticated: false,
        expired: Boolean(check.expired),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
    if (token) {
      clearSessionCookie(res);
    }
    return res;
  }

  const touch = new URL(req.url).searchParams.get("touch") === "1";
  let currentUserSession: AuthUserSession = check.payload.user;

  // Ao recarregar a aplicação (sem ?touch=1), sincroniza o Tenant e o Plano atualizados no banco
  if (!touch && currentUserSession?.id) {
    try {
      const supabaseAdmin = getSupabaseAdmin();
      const { data: dbUser } = await supabaseAdmin
        .from("usuarios")
        .select("id, usuario, nome_completo, email, empresa, direitos, status, tenant_id")
        .eq("id", currentUserSession.id)
        .maybeSingle();

      if (dbUser) {
        if (String(dbUser.status || "Ativo") === "Inativo") {
          const inactiveRes = NextResponse.json(
            { authenticated: false, expired: false },
            { status: 200, headers: { "Cache-Control": "no-store" } }
          );
          clearSessionCookie(inactiveRes);
          return inactiveRes;
        }

        const isAdminKanUser =
          String(dbUser.usuario || "").trim().toLowerCase() === "adminkan";
        const dbTenantId = dbUser.tenant_id
          ? String(dbUser.tenant_id)
          : currentUserSession.tenant_id;

        const { data: tRow } = dbTenantId
          ? await supabaseAdmin
              .from("tenants")
              .select("id, name, tier")
              .eq("id", dbTenantId)
              .maybeSingle()
          : { data: null };

        currentUserSession = {
          ...currentUserSession,
          usuario: String(dbUser.usuario || currentUserSession.usuario),
          nome_completo: String(
            dbUser.nome_completo || currentUserSession.nome_completo
          ),
          email: String(dbUser.email || currentUserSession.email),
          empresa: String(
            dbUser.empresa || tRow?.name || currentUserSession.empresa
          ),
          direitos: isAdminKanUser
            ? "admin master"
            : String(dbUser.direitos || currentUserSession.direitos),
          status: String(dbUser.status || "Ativo"),
          tenant_id: dbTenantId,
          tenant_name: String(
            tRow?.name || dbUser.empresa || currentUserSession.tenant_name
          ),
          tenant_tier: isAdminKanUser
            ? "alta_performance"
            : String(tRow?.tier || currentUserSession.tenant_tier || "free"),
        };
      }
    } catch {
      // Mantém os dados assinados no cookie caso haja oscilação momentânea de rede
    }
  }

  const res = NextResponse.json(
    {
      authenticated: true,
      user: currentUserSession,
      lastActive: check.payload.lastActive,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );

  attachSessionCookie(res, currentUserSession, check.payload.iat);

  return res;
}

/**
 * DELETE /api/auth
 * Encerra a sessão removendo o cookie HttpOnly.
 */
export async function DELETE() {
  const res = NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearSessionCookie(res);
  return res;
}

/**
 * POST /api/auth
 * Autentica exclusivamente contra o Supabase Auth (senhas criptografadas com bcrypt em `auth.users`)
 * ou hash criptográfico `scrypt$` em `public.usuarios`.
 * Zero credenciais em texto puro ou hardcoded no repositório.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawIdentifier = String(
      body.usernameOrEmail || body.usuario || ""
    ).trim();
    const password = String(body.password || body.senha || "");

    if (!rawIdentifier || !password) {
      return NextResponse.json(
        {
          success: false,
          error: "Informe o nome de usuário (ou e-mail) e a senha.",
        },
        { status: 400 }
      );
    }

    const lowerId = rawIdentifier.toLowerCase();
    const rateKey = `${getClientIp(req)}::${lowerId}`;
    const rateCheck = checkLoginRateLimit(rateKey);
    if (!rateCheck.allowed) {
      const mins = Math.ceil((rateCheck.retryAfterSeconds || 60) / 60);
      return NextResponse.json(
        {
          success: false,
          error: `Muitas tentativas de login. Aguarde ${mins} minuto(s) e tente novamente.`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateCheck.retryAfterSeconds || 60),
          },
        }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 1. Localizar usuário em public.usuarios (por usuario ou email)
    const { data: usuariosRows } = await supabaseAdmin
      .from("usuarios")
      .select(
        "id, usuario, nome_completo, email, celular, data_nascimento, empresa, cargo, departamento, direitos, status, foto, grupo, tenant_id, is_main_user"
      );

    const matchedDbUser = (usuariosRows || []).find(
      (u: Record<string, unknown>) =>
        String(u.usuario || "").toLowerCase() === lowerId ||
        String(u.email || "").toLowerCase() === lowerId
    );

    if (
      matchedDbUser &&
      String(matchedDbUser.status || "Ativo") === "Inativo"
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Este usuário encontra-se inativo no sistema. Contate o administrador.",
        },
        { status: 403 }
      );
    }

    const resolvedEmail = matchedDbUser?.email
      ? String(matchedDbUser.email).trim()
      : rawIdentifier.includes("@")
      ? rawIdentifier
      : `${lowerId}@mundokan.com.br`;

    const resolvedUsername = matchedDbUser?.usuario
      ? String(matchedDbUser.usuario)
      : rawIdentifier.split("@")[0];

    let authenticated = false;
    let authUserId = matchedDbUser?.id ? String(matchedDbUser.id) : "";

    // 2. Autenticar exclusivamente via Supabase Auth (bcrypt criptografado em auth.users)
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password,
      });

    if (!authError && authData?.user) {
      authenticated = true;
      authUserId = authData.user.id;
    }

    // 3. Suporte secundário apenas a hash criptográfico scrypt$ (nunca texto puro)
    if (!authenticated && matchedDbUser?.id) {
      const { data: hashRow } = await supabaseAdmin
        .from("usuarios")
        .select("*")
        .eq("id", matchedDbUser.id)
        .maybeSingle();

      const storedHash =
        hashRow && typeof hashRow === "object"
          ? String(
              (hashRow as Record<string, unknown>).senha_hash ||
                (hashRow as Record<string, unknown>).senha ||
                ""
            )
          : "";

      if (storedHash.startsWith("scrypt$") && verifyPassword(password, storedHash)) {
        authenticated = true;
      }
    }

    if (!authenticated) {
      recordFailedLoginAttempt(rateKey);
      return NextResponse.json(
        {
          success: false,
          error: "Usuário ou senha incorretos. Verifique suas credenciais.",
        },
        { status: 401 }
      );
    }

    clearFailedLoginAttempts(rateKey);

    // 4. Hidratar dados completos do usuário e do Tenant no Supabase
    const finalDbUser =
      matchedDbUser ||
      (usuariosRows || []).find(
        (u: Record<string, unknown>) => String(u.id) === authUserId
      );

    const finalUsername = finalDbUser?.usuario
      ? String(finalDbUser.usuario)
      : resolvedUsername;
    const isAdminKanUser = finalUsername.trim().toLowerCase() === "adminkan";

    let tenantId = finalDbUser?.tenant_id
      ? String(finalDbUser.tenant_id)
      : "00000000-0000-0000-0000-000000000000";

    // Garantir que usuários clientes (não-adminkan) nunca fiquem no tenant global 00000000-0000-0000-0000-000000000000
    if (
      !isAdminKanUser &&
      (!tenantId || tenantId === "00000000-0000-0000-0000-000000000000")
    ) {
      const userEmailToLookup = (
        finalDbUser?.email ? String(finalDbUser.email) : resolvedEmail
      )
        .trim()
        .toLowerCase();

      const { data: latestSignup } = await supabaseAdmin
        .from("signup_requests")
        .select("tenant_id, plano, empresa")
        .ilike("email_confirmacao", userEmailToLookup)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (
        latestSignup?.tenant_id &&
        String(latestSignup.tenant_id) !== "00000000-0000-0000-0000-000000000000"
      ) {
        tenantId = String(latestSignup.tenant_id);
      } else {
        const empName = String(
          latestSignup?.empresa || finalDbUser?.empresa || finalUsername || "Workspace"
        ).trim();
        const planTier = String(latestSignup?.plano || "free")
          .trim()
          .toLowerCase();
        const slug = `${empName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "org"}-${Math.floor(1000 + Math.random() * 9000)}`;

        const { data: createdTenant } = await supabaseAdmin
          .from("tenants")
          .insert({
            name: `${empName} Workspace`,
            slug,
            tier: planTier,
          })
          .select("id")
          .maybeSingle();

        if (createdTenant?.id) {
          tenantId = String(createdTenant.id);
        }
      }

      if (
        finalDbUser?.id &&
        tenantId &&
        tenantId !== "00000000-0000-0000-0000-000000000000"
      ) {
        await supabaseAdmin
          .from("usuarios")
          .update({ tenant_id: tenantId })
          .eq("id", finalDbUser.id);
      }
    }

    const { data: tenantData } = await supabaseAdmin
      .from("tenants")
      .select("id, name, tier")
      .eq("id", tenantId)
      .maybeSingle();

    const userSession: AuthUserSession = {
      id: authUserId || String(finalDbUser?.id || resolvedUsername),
      usuario: finalUsername,
      nome_completo: finalDbUser?.nome_completo
        ? String(finalDbUser.nome_completo)
        : resolvedUsername,
      email: finalDbUser?.email ? String(finalDbUser.email) : resolvedEmail,
      celular: finalDbUser?.celular ? String(finalDbUser.celular) : undefined,
      data_nascimento: finalDbUser?.data_nascimento
        ? String(finalDbUser.data_nascimento)
        : undefined,
      empresa: finalDbUser?.empresa
        ? String(finalDbUser.empresa)
        : tenantData?.name || "Workspace KantechRH",
      cargo: finalDbUser?.cargo
        ? String(finalDbUser.cargo)
        : isAdminKanUser
        ? "Admin Master"
        : "Gestor de RH",
      departamento: finalDbUser?.departamento
        ? String(finalDbUser.departamento)
        : "Diretoria Executiva",
      direitos: isAdminKanUser
        ? "admin master"
        : finalDbUser?.direitos
        ? String(finalDbUser.direitos)
        : "Editor",
      status: finalDbUser?.status ? String(finalDbUser.status) : "Ativo",
      foto: finalDbUser?.foto ? String(finalDbUser.foto) : undefined,
      grupo: finalDbUser?.grupo ? String(finalDbUser.grupo) : "Geral",
      tenant_id: tenantId,
      tenant_name: tenantData?.name
        ? String(tenantData.name)
        : finalDbUser?.empresa
        ? String(finalDbUser.empresa)
        : "Workspace KantechRH",
      tenant_tier: isAdminKanUser
        ? "alta_performance"
        : tenantData?.tier
        ? String(tenantData.tier)
        : "free",
      is_main_user: Boolean(finalDbUser?.is_main_user ?? true),
    };

    const res = NextResponse.json(
      {
        success: true,
        user: userSession,
      },
      { headers: { "Cache-Control": "no-store" } }
    );

    // Anexa cookie HttpOnly de sessão (sem Max-Age -> expira ao reiniciar o navegador)
    attachSessionCookie(res, userSession);

    return res;
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erro interno ao autenticar usuário.",
      },
      { status: 500 }
    );
  }
}
