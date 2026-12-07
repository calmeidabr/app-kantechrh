import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabase, getSupabaseAdmin } from "@/lib/supabase";
import {
  verifyPassword,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearFailedLoginAttempts,
  IDLE_TIMEOUT_MS,
  type AuthUserSession,
} from "@/lib/auth-security";

export const dynamic = "force-dynamic";

export const CRM_SESSION_COOKIE = "kantech_crm_session";

interface CrmSignedPayload {
  user: AuthUserSession;
  iat: number;
  lastActive: number;
  scope: "crm-admin";
}

function getCrmSecret(): string {
  const base =
    process.env.AUTH_SESSION_SECRET ||
    process.env.MAM_INTERNAL_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    `kantech-crm-${process.pid}`;
  return crypto
    .createHash("sha256")
    .update(`crm-isolated::${base}`)
    .digest("hex");
}

export function isAdminClassification(
  usuario?: string | null,
  direitos?: string | null
): boolean {
  const u = String(usuario || "")
    .trim()
    .toLowerCase();
  const d = String(direitos || "")
    .trim()
    .toLowerCase();
  return u === "adminkan" || d.includes("admin");
}

export function signCrmToken(payload: CrmSignedPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getCrmSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyCrmToken(token?: string | null): {
  valid: boolean;
  expired?: boolean;
  payload?: CrmSignedPayload;
} {
  if (!token || !token.includes(".")) return { valid: false };
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false };
  const [encoded, providedSig] = parts;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getCrmSecret())
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(providedSig, "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return { valid: false };
    }

    const decoded = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as CrmSignedPayload;

    if (
      decoded?.scope !== "crm-admin" ||
      !decoded?.user?.usuario ||
      !isAdminClassification(decoded.user.usuario, decoded.user.direitos)
    ) {
      return { valid: false };
    }

    // Sessão do CRM com tolerância de 30 minutos de inatividade
    const crmTimeout = Math.max(IDLE_TIMEOUT_MS, 30 * 60 * 1000);
    if (Date.now() - decoded.lastActive > crmTimeout) {
      return { valid: false, expired: true };
    }

    return { valid: true, payload: decoded };
  } catch {
    return { valid: false };
  }
}

function attachCrmCookie(
  res: NextResponse,
  user: AuthUserSession,
  iat?: number
) {
  const now = Date.now();
  const token = signCrmToken({
    user,
    iat: iat || now,
    lastActive: now,
    scope: "crm-admin",
  });
  res.cookies.set(CRM_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

function clearCrmCookie(res: NextResponse) {
  res.cookies.set(CRM_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get(CRM_SESSION_COOKIE)?.value;
  const check = verifyCrmToken(token);

  if (!check.valid || !check.payload) {
    const res = NextResponse.json(
      { authenticated: false, expired: Boolean(check.expired) },
      { headers: { "Cache-Control": "no-store" } }
    );
    if (token) clearCrmCookie(res);
    return res;
  }

  // Revalida no banco se o usuário continua Ativo e com classificação Admin
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data: dbUser } = await supabaseAdmin
      .from("usuarios")
      .select("id, usuario, nome_completo, email, direitos, status")
      .eq("id", check.payload.user.id)
      .maybeSingle();

    if (dbUser) {
      const active = String(dbUser.status || "Ativo") !== "Inativo";
      const adminOk = isAdminClassification(
        String(dbUser.usuario || ""),
        String(dbUser.direitos || "")
      );
      if (!active || !adminOk) {
        const denied = NextResponse.json(
          { authenticated: false, expired: false },
          { headers: { "Cache-Control": "no-store" } }
        );
        clearCrmCookie(denied);
        return denied;
      }
    }
  } catch {
    // Mantém cookie assinado em caso de oscilação de rede
  }

  const res = NextResponse.json(
    { authenticated: true, user: check.payload.user },
    { headers: { "Cache-Control": "no-store" } }
  );
  attachCrmCookie(res, check.payload.user, check.payload.iat);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearCrmCookie(res);
  return res;
}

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
          error: "Informe seu usuário (ou e-mail) e senha de administrador.",
        },
        { status: 400 }
      );
    }

    const lowerId = rawIdentifier.toLowerCase();
    const rateKey = `crm::${getClientIp(req)}::${lowerId}`;
    const rateCheck = checkLoginRateLimit(rateKey);
    if (!rateCheck.allowed) {
      const mins = Math.ceil((rateCheck.retryAfterSeconds || 60) / 60);
      return NextResponse.json(
        {
          success: false,
          error: `Muitas tentativas. Aguarde ${mins} minuto(s) e tente novamente.`,
        },
        { status: 429 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: usuariosRows } = await supabaseAdmin
      .from("usuarios")
      .select(
        "id, usuario, nome_completo, email, celular, empresa, cargo, departamento, direitos, status, grupo, tenant_id, is_main_user"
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
        { success: false, error: "Este usuário encontra-se inativo." },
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

    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password,
      });

    if (!authError && authData?.user) {
      authenticated = true;
      authUserId = authData.user.id;
    }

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

      if (
        storedHash.startsWith("scrypt$") &&
        verifyPassword(password, storedHash)
      ) {
        authenticated = true;
      }
    }

    if (!authenticated) {
      recordFailedLoginAttempt(rateKey);
      return NextResponse.json(
        {
          success: false,
          error: "Usuário ou senha incorretos.",
        },
        { status: 401 }
      );
    }

    clearFailedLoginAttempts(rateKey);

    const finalDbUser =
      matchedDbUser ||
      (usuariosRows || []).find(
        (u: Record<string, unknown>) => String(u.id) === authUserId
      );

    const finalUsername = finalDbUser?.usuario
      ? String(finalDbUser.usuario)
      : resolvedUsername;
    const finalDireitos =
      finalUsername.trim().toLowerCase() === "adminkan"
        ? "admin master"
        : String(finalDbUser?.direitos || "");

    if (!isAdminClassification(finalUsername, finalDireitos)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Acesso negado: o módulo CRM Kantech é exclusivo para usuários com classificação Admin.",
        },
        { status: 403 }
      );
    }

    const userSession: AuthUserSession = {
      id: authUserId || String(finalDbUser?.id || finalUsername),
      usuario: finalUsername,
      nome_completo: String(finalDbUser?.nome_completo || finalUsername),
      email: String(finalDbUser?.email || resolvedEmail),
      empresa: String(finalDbUser?.empresa || "KantechRH"),
      direitos: finalDireitos,
      status: String(finalDbUser?.status || "Ativo"),
      grupo: String(finalDbUser?.grupo || "Geral"),
      tenant_id: String(
        finalDbUser?.tenant_id || "00000000-0000-0000-0000-000000000000"
      ),
      tenant_name: "CRM KantechRH",
      tenant_tier: "alta_performance",
      is_main_user: true,
    };

    const res = NextResponse.json(
      { success: true, user: userSession },
      { headers: { "Cache-Control": "no-store" } }
    );
    attachCrmCookie(res, userSession);
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erro interno ao autenticar no CRM.",
      },
      { status: 500 }
    );
  }
}
