import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  PLAN_LIMITS,
  getPlanLimits,
  getTenantPlanLimits,
  encodeTrialSlug,
} from "@/lib/auth-security";

export const dynamic = "force-dynamic";

const MANUAL_USER_ALLOWED_TIERS = new Set(["free", "trial"]);

function normalizePlanTier(raw?: string | null): string {
  const norm = String(raw || "free")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
  if (norm in PLAN_LIMITS) return norm;
  return "free";
}

function stripWorkspaceSuffix(name: string): string {
  return name.replace(/\s+workspace$/i, "").trim() || name.trim();
}

function clampPositiveInt(val: unknown, fallback: number): number {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, 10000);
}

/**
 * GET /api/usuarios
 * Retorna todos os usuários (`public.usuarios`), tenants (`public.tenants` com uso e limites efetivos,
 * incluindo cotas configuráveis do plano Trial) e planos (`public.planos`).
 */
export async function GET() {
  try {
    const supabaseAdmin = getSupabaseAdmin();

    const [
      { data: usuariosData, error: usrErr },
      { data: tenantsData },
      { data: authList },
      { data: planosData },
      { data: mapasRows },
      { data: equipesRows },
      { data: vagasRows },
    ] = await Promise.all([
      supabaseAdmin
        .from("usuarios")
        .select("*")
        .order("created_at", { ascending: true }),
      supabaseAdmin
        .from("tenants")
        .select("*")
        .order("created_at", { ascending: false }),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      supabaseAdmin
        .from("planos")
        .select("*")
        .order("custo_mensal", { ascending: true }),
      supabaseAdmin.from("mapas_salvos").select("tenant_id"),
      supabaseAdmin.from("equipes").select("tenant_id"),
      supabaseAdmin.from("vagas").select("tenant_id"),
    ]);

    // Garante que o plano Trial conste em public.planos caso ainda não exista
    const hasTrialInPlanos = (planosData || []).some(
      (p: Record<string, unknown>) => String(p.id || "").toLowerCase() === "trial"
    );
    if (!hasTrialInPlanos) {
      try {
        await supabaseAdmin.from("planos").upsert({
          id: "trial",
          nome: "Trial",
          max_usuarios: 1,
          max_talentos: 10,
          max_processos_ano: 2,
          max_equipes: 2,
          custo_mensal: 0,
        });
      } catch {
        // ignore if RLS/permissions restrict
      }
    }

    const talentosCountByTenant = new Map<string, number>();
    for (const r of mapasRows || []) {
      const tid = String((r as Record<string, unknown>).tenant_id || "");
      if (tid) talentosCountByTenant.set(tid, (talentosCountByTenant.get(tid) || 0) + 1);
    }

    const equipesCountByTenant = new Map<string, number>();
    for (const r of equipesRows || []) {
      const tid = String((r as Record<string, unknown>).tenant_id || "");
      if (tid) equipesCountByTenant.set(tid, (equipesCountByTenant.get(tid) || 0) + 1);
    }

    const vagasCountByTenant = new Map<string, number>();
    for (const r of vagasRows || []) {
      const tid = String((r as Record<string, unknown>).tenant_id || "");
      if (tid) vagasCountByTenant.set(tid, (vagasCountByTenant.get(tid) || 0) + 1);
    }

    const tenantsMap = new Map<string, Record<string, unknown>>();
    if (tenantsData) {
      for (const t of tenantsData) {
        if (t.id) tenantsMap.set(String(t.id), t as Record<string, unknown>);
      }
    }

    const authMap = new Map<string, Record<string, unknown>>();
    if (authList?.users) {
      for (const au of authList.users) {
        authMap.set(au.id, au as unknown as Record<string, unknown>);
      }
    }

    const usuarios = (usuariosData || []).map((row: Record<string, unknown>) => {
      const id = String(row.id || "");
      const isGlobalAdmin =
        String(row.usuario || "").trim().toLowerCase() === "adminkan";
      const tId = String(row.tenant_id || "00000000-0000-0000-0000-000000000000");
      const tenant = tenantsMap.get(tId);
      const authUser = authMap.get(id);
      const resolvedTier = isGlobalAdmin
        ? "alta_performance"
        : tenant?.tier
        ? normalizePlanTier(String(tenant.tier))
        : tId === "00000000-0000-0000-0000-000000000000"
        ? "alta_performance"
        : "free";
      const planInfo = tenant
        ? getTenantPlanLimits(tenant, resolvedTier)
        : getPlanLimits(resolvedTier);

      return {
        id,
        usuario: String(row.usuario || ""),
        nome_completo: String(row.nome_completo || row.usuario || "Usuário"),
        email: String(row.email || authUser?.email || ""),
        celular: String(row.celular || ""),
        data_nascimento: String(row.data_nascimento || ""),
        empresa: String(
          row.empresa ||
            (tenant?.name ? stripWorkspaceSuffix(String(tenant.name)) : "") ||
            (tId === "00000000-0000-0000-0000-000000000000" ? "Mundo Kan" : "Workspace")
        ),
        cargo: String(
          row.cargo ||
            (row.direitos === "admin master" ? "Admin Master" : "Gestor Corporativo")
        ),
        departamento: String(row.departamento || "Diretoria Executiva"),
        direitos: (row.direitos || "Editor") as
          | "admin master"
          | "Editor"
          | "Analista"
          | "Comum",
        status: (String(row.status || "Ativo") === "Inativo" ? "Inativo" : "Ativo") as
          | "Ativo"
          | "Inativo",
        foto: String(row.foto || "☖"),
        grupo: (String(row.grupo || "Empresas") === "Empresas" ? "Empresas" : "Geral") as
          | "Geral"
          | "Empresas",
        tenant_id: tId,
        tenant_name: String(tenant?.name || row.empresa || "Workspace"),
        plano: resolvedTier,
        plano_label: planInfo.label,
        is_main_user: Boolean(row.is_main_user ?? true),
      };
    });

    const tenants = (tenantsData || []).map((t: Record<string, unknown>) => {
      const tId = String(t.id);
      const limits = getTenantPlanLimits(t, "free");
      const tUsers = usuarios
        .filter((u) => u.tenant_id === tId && u.status === "Ativo")
        .map((u) => ({
          id: u.id,
          usuario: u.usuario,
          nome_completo: u.nome_completo,
          email: u.email,
        }));

      return {
        id: tId,
        name: String(t.name || "Organização"),
        slug: String(t.slug || "org"),
        tier: limits.tier,
        plan_label: limits.label,
        max_users: limits.maxUsuarios,
        max_talentos: limits.maxTalentosMes,
        max_equipes: limits.maxEquipesMes,
        max_processos: limits.maxProcessosMes,
        used_talentos: talentosCountByTenant.get(tId) || 0,
        used_equipes: equipesCountByTenant.get(tId) || 0,
        used_processos: vagasCountByTenant.get(tId) || 0,
        created_at: String(t.created_at || "").slice(0, 10),
        usuarios: tUsers,
      };
    });

    return NextResponse.json({
      source: usrErr ? "fallback" : "supabase",
      warning: usrErr?.message,
      usuarios,
      tenants,
      planos: planosData || [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        source: "exception-fallback",
        error: err instanceof Error ? err.message : "Erro ao listar usuários",
        usuarios: [],
        tenants: [],
        planos: [],
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/usuarios
 * Suporta:
 * - `action: "create-tenant"` -> Cria novo Tenant em `public.tenants` (com cotas configuráveis se `tier === "trial"`)
 * - `action: "update-trial-quotas"` -> Atualiza cotas de talentos, equipes, processos e usuários de um Tenant Trial
 * - `action: "update-tenant-tier"` -> Atualiza plano (`tier`) de um Tenant existente
 * - `action: "update-password"` -> Altera senha no Supabase Auth (`auth.users`)
 * - Criação / atualização completa de usuário vinculado a um Tenant existente (`free` ou `trial`)
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const supabaseAdmin = getSupabaseAdmin();

    // Ação 1: Criar novo Tenant com plano compatível (incluindo Trial configurável)
    if (body.action === "create-tenant") {
      const rawName = String(body.name || body.nome_empresa || body.empresa || "").trim();
      if (!rawName) {
        return NextResponse.json(
          { success: false, error: "Informe o nome da empresa / Tenant." },
          { status: 400 }
        );
      }

      const rawTierInput = String(body.tier || body.plano || "free")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[\s-]+/g, "_");

      if (!(rawTierInput in PLAN_LIMITS)) {
        return NextResponse.json(
          { success: false, error: "Selecione um plano válido para o Tenant." },
          { status: 400 }
        );
      }

      const normalizedTier = normalizePlanTier(rawTierInput);
      const baseLimits = getPlanLimits(normalizedTier);
      const newTenantId = crypto.randomUUID();
      const slugBase =
        rawName
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "tenant";
      const baseSlugWithRand = `${slugBase}-${Math.floor(1000 + Math.random() * 9000)}`;

      let finalSlug = baseSlugWithRand;
      if (normalizedTier === "trial") {
        const trialQuotas = {
          maxUsuarios: clampPositiveInt(body.max_usuarios, baseLimits.maxUsuarios),
          maxTalentos: clampPositiveInt(body.max_talentos, baseLimits.maxTalentosMes),
          maxEquipes: clampPositiveInt(body.max_equipes, baseLimits.maxEquipesMes),
          maxProcessos: clampPositiveInt(body.max_processos, baseLimits.maxProcessosMes),
        };
        finalSlug = encodeTrialSlug(baseSlugWithRand, trialQuotas);

        // Garante que o plano Trial exista na tabela public.planos
        try {
          await supabaseAdmin.from("planos").upsert({
            id: "trial",
            nome: "Trial",
            max_usuarios: 1,
            max_talentos: 10,
            max_processos_ano: 2,
            max_equipes: 2,
            custo_mensal: 0,
          });
        } catch {
          // ignore
        }
      }

      const { data: createdTenant, error: createTenantErr } = await supabaseAdmin
        .from("tenants")
        .insert({
          id: newTenantId,
          name: rawName,
          slug: finalSlug,
          tier: normalizedTier,
        })
        .select("*")
        .single();

      if (createTenantErr) {
        return NextResponse.json(
          { success: false, error: createTenantErr.message },
          { status: 400 }
        );
      }

      const effectiveLimits = getTenantPlanLimits(createdTenant, normalizedTier);

      // Garante registro base da empresa em public.empresas para o novo Tenant
      const cleanCompanyName = stripWorkspaceSuffix(rawName);
      try {
        await supabaseAdmin.from("empresas").insert({
          nome_empresa: cleanCompanyName,
          razao_social: cleanCompanyName,
          segmento: "Corporativo",
          num_colaboradores: String(effectiveLimits.maxTalentosMes),
          status: "Ativa",
          tenant_id: newTenantId,
          updated_at: new Date().toISOString(),
        });
      } catch {
        // Não bloqueia caso tabela empresas já possua registro equivalente
      }

      return NextResponse.json({
        success: true,
        tenant: {
          id: String(createdTenant.id || newTenantId),
          name: String(createdTenant.name || rawName),
          slug: String(createdTenant.slug || finalSlug),
          tier: effectiveLimits.tier,
          plan_label: effectiveLimits.label,
          max_users: effectiveLimits.maxUsuarios,
          max_talentos: effectiveLimits.maxTalentosMes,
          max_equipes: effectiveLimits.maxEquipesMes,
          max_processos: effectiveLimits.maxProcessosMes,
          used_talentos: 0,
          used_equipes: 0,
          used_processos: 0,
          created_at: String(createdTenant.created_at || new Date().toISOString()).slice(0, 10),
          usuarios: [],
        },
      });
    }

    // Ação 1B: Atualizar limites configuráveis de um Tenant Trial existente
    if (body.action === "update-trial-quotas") {
      const tenantId = String(body.tenantId || body.id || "").trim();
      if (!tenantId) {
        return NextResponse.json(
          { success: false, error: "tenantId é obrigatório." },
          { status: 400 }
        );
      }

      const { data: existingTenant } = await supabaseAdmin
        .from("tenants")
        .select("id, name, slug, tier")
        .eq("id", tenantId)
        .maybeSingle();

      if (!existingTenant?.id) {
        return NextResponse.json(
          { success: false, error: "Tenant não localizado." },
          { status: 404 }
        );
      }

      const updatedQuotas = {
        maxUsuarios: clampPositiveInt(body.max_usuarios, 1),
        maxTalentos: clampPositiveInt(body.max_talentos, 10),
        maxEquipes: clampPositiveInt(body.max_equipes, 2),
        maxProcessos: clampPositiveInt(body.max_processos, 2),
      };
      const newSlug = encodeTrialSlug(String(existingTenant.slug || "trial"), updatedQuotas);

      const { error: updErr } = await supabaseAdmin
        .from("tenants")
        .update({ tier: "trial", slug: newSlug })
        .eq("id", tenantId);

      if (updErr) {
        return NextResponse.json(
          { success: false, error: updErr.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        tenantId,
        tier: "trial",
        plan_label: "TRIAL",
        max_users: updatedQuotas.maxUsuarios,
        max_talentos: updatedQuotas.maxTalentos,
        max_equipes: updatedQuotas.maxEquipes,
        max_processos: updatedQuotas.maxProcessos,
      });
    }

    // Ação 2: Alterar senha de um usuário existente no Supabase Auth (criptografada com bcrypt)
    if (body.action === "update-password") {
      const targetUserId = body.userId || body.id;
      const { usuario, newPassword } = body;
      if (!newPassword || String(newPassword).trim().length < 6) {
        return NextResponse.json(
          {
            success: false,
            error: "A nova senha deve ter no mínimo 6 caracteres.",
          },
          { status: 400 }
        );
      }

      let targetId = targetUserId;
      if (!targetId && usuario) {
        const { data: uRow } = await supabaseAdmin
          .from("usuarios")
          .select("id")
          .eq("usuario", usuario)
          .maybeSingle();
        targetId = uRow?.id;
      }

      if (!targetId) {
        return NextResponse.json(
          { success: false, error: "ID do usuário não localizado." },
          { status: 404 }
        );
      }

      const { error: pwdErr } = await supabaseAdmin.auth.admin.updateUserById(
        String(targetId),
        {
          password: String(newPassword).trim(),
          email_confirm: true,
        }
      );

      if (pwdErr) {
        return NextResponse.json(
          { success: false, error: pwdErr.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Senha atualizada com sucesso no Supabase Auth!",
      });
    }

    // Ação 3: Alterar plano (tier) de um Tenant
    if (body.action === "update-tenant-tier") {
      const { tenantId, tier } = body;
      if (!tenantId) {
        return NextResponse.json(
          { success: false, error: "tenantId é obrigatório." },
          { status: 400 }
        );
      }
      const normalizedTier = normalizePlanTier(tier);
      const { data: currentTenant } = await supabaseAdmin
        .from("tenants")
        .select("slug")
        .eq("id", tenantId)
        .maybeSingle();

      const updateFields: Record<string, unknown> = { tier: normalizedTier };
      if (normalizedTier === "trial") {
        updateFields.slug = encodeTrialSlug(String(currentTenant?.slug || "trial"), {
          maxUsuarios: clampPositiveInt(body.max_usuarios, 1),
          maxTalentos: clampPositiveInt(body.max_talentos, 10),
          maxEquipes: clampPositiveInt(body.max_equipes, 2),
          maxProcessos: clampPositiveInt(body.max_processos, 2),
        });
      }

      const { data: updatedTenant, error } = await supabaseAdmin
        .from("tenants")
        .update(updateFields)
        .eq("id", tenantId)
        .select("tier, slug")
        .maybeSingle();

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        );
      }

      const limits = getTenantPlanLimits(updatedTenant, normalizedTier);
      return NextResponse.json({
        success: true,
        tier: limits.tier,
        plan_label: limits.label,
        max_users: limits.maxUsuarios,
        max_talentos: limits.maxTalentosMes,
        max_equipes: limits.maxEquipesMes,
        max_processos: limits.maxProcessosMes,
      });
    }

    // Ação 4: Criar novo usuário manual ou atualizar usuário existente (todos os campos)
    const {
      id,
      usuario,
      nome_completo,
      email,
      senha,
      password: passwordField,
      celular,
      data_nascimento,
      empresa,
      cargo,
      departamento,
      direitos,
      status,
      grupo,
      tenant_id,
      tenant_tier,
    } = body;

    const rawSenha = String(senha || passwordField || "").trim();
    const cleanEmailInput = email ? String(email).trim().toLowerCase() : "";
    const cleanUser = String(
      usuario || (cleanEmailInput ? cleanEmailInput.split("@")[0] : "")
    ).trim();

    if (!cleanUser) {
      return NextResponse.json(
        { success: false, error: "Informe o login de usuário ou e-mail." },
        { status: 400 }
      );
    }

    const cleanEmail =
      cleanEmailInput || `${cleanUser.toLowerCase()}@mundokan.com.br`;

    // Verificar se é edição de usuário já existente
    let existingUser: Record<string, unknown> | null = null;
    if (id) {
      const { data: byId } = await supabaseAdmin
        .from("usuarios")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      existingUser = (byId as Record<string, unknown> | null) || null;
    } else if (body.action !== "create-user") {
      const { data: byUsername } = await supabaseAdmin
        .from("usuarios")
        .select("*")
        .eq("usuario", cleanUser)
        .maybeSingle();
      existingUser = (byUsername as Record<string, unknown> | null) || null;
    }

    const isCreatingNewUser = !existingUser || body.action === "create-user";

    // Se estiver criando um novo usuário manualmente, exige Tenant existente do plano FREE ou TRIAL
    let resolvedTenant: {
      id: string;
      name: string;
      tier: string;
      slug?: string;
    } | null = null;
    let isFirstTenantUser = true;

    if (isCreatingNewUser) {
      // Verifica duplicidade de login ou e-mail em public.usuarios
      const [{ data: dupLogin }, { data: dupEmail }] = await Promise.all([
        supabaseAdmin
          .from("usuarios")
          .select("id, usuario")
          .ilike("usuario", cleanUser)
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from("usuarios")
          .select("id, email")
          .ilike("email", cleanEmail)
          .limit(1)
          .maybeSingle(),
      ]);

      if (dupLogin?.id) {
        return NextResponse.json(
          {
            success: false,
            error: `Já existe um usuário cadastrado com o login "${cleanUser}". Escolha outro login.`,
          },
          { status: 400 }
        );
      }
      if (dupEmail?.id) {
        return NextResponse.json(
          {
            success: false,
            error: `Já existe um usuário cadastrado com o e-mail "${cleanEmail}".`,
          },
          { status: 400 }
        );
      }

      const selectedTenantId = String(tenant_id || "").trim();
      if (
        !selectedTenantId ||
        selectedTenantId === "00000000-0000-0000-0000-000000000000"
      ) {
        return NextResponse.json(
          {
            success: false,
            error: "Selecione um Tenant existente (plano FREE ou TRIAL) para vincular o novo usuário.",
          },
          { status: 400 }
        );
      }

      const { data: tenantRow } = await supabaseAdmin
        .from("tenants")
        .select("id, name, tier, slug")
        .eq("id", selectedTenantId)
        .maybeSingle();

      if (!tenantRow?.id) {
        return NextResponse.json(
          {
            success: false,
            error: "O Tenant selecionado não foi encontrado no banco de dados.",
          },
          { status: 404 }
        );
      }

      const planLimits = getTenantPlanLimits(tenantRow, "free");

      // Regra de negócio: permitir criação manual de usuários somente para os planos FREE e TRIAL
      if (!MANUAL_USER_ALLOWED_TIERS.has(planLimits.tier)) {
        return NextResponse.json(
          {
            success: false,
            error: `Por enquanto, a criação manual de usuários é permitida somente para os planos FREE e TRIAL. O Tenant "${tenantRow.name}" está no plano ${planLimits.label}.`,
          },
          { status: 403 }
        );
      }

      // Verifica limite de usuários ativos configurado para o plano no Tenant selecionado
      const { count: activeTenantUsersCount } = await supabaseAdmin
        .from("usuarios")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", selectedTenantId)
        .neq("status", "Inativo");

      const currentUsers = activeTenantUsersCount ?? 0;
      isFirstTenantUser = currentUsers === 0;

      if (currentUsers >= planLimits.maxUsuarios) {
        return NextResponse.json(
          {
            success: false,
            error: `O Tenant "${tenantRow.name}" já atingiu o limite de ${planLimits.maxUsuarios} usuário(s) do plano ${planLimits.label}.`,
          },
          { status: 400 }
        );
      }

      if (rawSenha.length < 6) {
        return NextResponse.json(
          {
            success: false,
            error: "Informe uma senha segura com no mínimo 6 caracteres para o novo usuário.",
          },
          { status: 400 }
        );
      }

      resolvedTenant = {
        id: String(tenantRow.id),
        name: String(tenantRow.name || "Workspace"),
        tier: planLimits.tier,
        slug: String(tenantRow.slug || ""),
      };
    } else if (
      tenant_id &&
      String(tenant_id).trim() &&
      String(tenant_id) !== String(existingUser?.tenant_id || "")
    ) {
      const isTargetAdminKan =
        String(existingUser?.usuario || cleanUser).trim().toLowerCase() === "adminkan";
      const { data: newTenantRow } = await supabaseAdmin
        .from("tenants")
        .select("id, name, tier, slug")
        .eq("id", String(tenant_id).trim())
        .maybeSingle();

      if (newTenantRow?.id) {
        const planLimits = getTenantPlanLimits(newTenantRow, "free");
        if (!isTargetAdminKan && !MANUAL_USER_ALLOWED_TIERS.has(planLimits.tier)) {
          return NextResponse.json(
            {
              success: false,
              error: "Por enquanto, a vinculação manual de usuários é permitida somente para Tenants dos planos FREE e TRIAL.",
            },
            { status: 403 }
          );
        }
        resolvedTenant = {
          id: String(newTenantRow.id),
          name: String(newTenantRow.name || "Workspace"),
          tier: planLimits.tier,
          slug: String(newTenantRow.slug || ""),
        };
      }
    }

    let authId = existingUser?.id ? String(existingUser.id) : id ? String(id) : "";
    const resolvedEmpresaName =
      empresa && String(empresa).trim()
        ? String(empresa).trim()
        : resolvedTenant
        ? stripWorkspaceSuffix(resolvedTenant.name)
        : String(existingUser?.empresa || "Mundo Kan").trim();

    if (isCreatingNewUser) {
      const { data: createdAuth, error: createAuthErr } =
        await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          password: rawSenha,
          email_confirm: true,
          user_metadata: {
            full_name: nome_completo || cleanUser,
            empresa: resolvedEmpresaName,
          },
        });

      if (createAuthErr) {
        if (createAuthErr.message.toLowerCase().includes("already")) {
          const { data: allAuth } = await supabaseAdmin.auth.admin.listUsers({
            page: 1,
            perPage: 1000,
          });
          const orphan = allAuth?.users?.find(
            (u) => String(u.email || "").trim().toLowerCase() === cleanEmail
          );
          if (!orphan?.id) {
            return NextResponse.json(
              { success: false, error: createAuthErr.message },
              { status: 400 }
            );
          }
          authId = orphan.id;
          await supabaseAdmin.auth.admin.updateUserById(authId, {
            password: rawSenha,
            email_confirm: true,
            user_metadata: {
              full_name: nome_completo || cleanUser,
              empresa: resolvedEmpresaName,
            },
          });
        } else {
          return NextResponse.json(
            { success: false, error: createAuthErr.message },
            { status: 400 }
          );
        }
      } else if (createdAuth?.user?.id) {
        authId = createdAuth.user.id;
      }
    } else if (authId && rawSenha.length >= 6) {
      await supabaseAdmin.auth.admin.updateUserById(authId, {
        password: rawSenha,
        email_confirm: true,
      });
    }

    // Aguardar breve propagação caso exista trigger handle_new_user em auth.users
    const { data: afterTriggerUser } = authId
      ? await supabaseAdmin
          .from("usuarios")
          .select("*")
          .eq("id", authId)
          .maybeSingle()
      : { data: null };

    const targetRow = (afterTriggerUser || existingUser) as Record<string, unknown> | null;
    const finalTenantId =
      resolvedTenant?.id ||
      (tenant_id ? String(tenant_id) : "") ||
      (targetRow?.tenant_id ? String(targetRow.tenant_id) : "00000000-0000-0000-0000-000000000000");

    const cleanCelular =
      celular !== undefined
        ? String(celular).trim() || null
        : (targetRow?.celular ?? null);
    const cleanDataNasc =
      data_nascimento !== undefined
        ? String(data_nascimento).trim() || null
        : (targetRow?.data_nascimento ?? null);
    const cleanCargo =
      cargo !== undefined && String(cargo).trim()
        ? String(cargo).trim()
        : String(targetRow?.cargo || "Gestor Corporativo");
    const cleanDepto =
      departamento !== undefined && String(departamento).trim()
        ? String(departamento).trim()
        : String(targetRow?.departamento || "Diretoria Executiva");

    const userPayload: Record<string, unknown> = {
      usuario: cleanUser,
      nome_completo:
        (nome_completo && String(nome_completo).trim()) ||
        String(targetRow?.nome_completo || cleanUser),
      email: cleanEmail,
      celular: cleanCelular,
      data_nascimento: cleanDataNasc,
      empresa: resolvedEmpresaName,
      cargo: cleanCargo,
      departamento: cleanDepto,
      direitos: direitos || targetRow?.direitos || "Editor",
      status: status || targetRow?.status || "Ativo",
      grupo:
        grupo ||
        (finalTenantId !== "00000000-0000-0000-0000-000000000000" ? "Empresas" : "Geral"),
      tenant_id: finalTenantId,
      is_main_user: isCreatingNewUser
        ? isFirstTenantUser
        : Boolean(targetRow?.is_main_user ?? true),
      updated_at: new Date().toISOString(),
    };

    let savedUser: Record<string, unknown> | null = null;
    if (targetRow?.id) {
      const { data, error } = await supabaseAdmin
        .from("usuarios")
        .update(userPayload)
        .eq("id", String(targetRow.id))
        .select()
        .single();
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
      }
      savedUser = data as Record<string, unknown>;

      if (
        tenant_tier &&
        savedUser?.tenant_id &&
        String(savedUser.tenant_id) !== "00000000-0000-0000-0000-000000000000"
      ) {
        await supabaseAdmin
          .from("tenants")
          .update({
            tier: normalizePlanTier(tenant_tier),
          })
          .eq("id", String(savedUser.tenant_id));
      }
    } else {
      if (authId) userPayload.id = authId;
      userPayload.created_at = new Date().toISOString();

      const { data, error } = await supabaseAdmin
        .from("usuarios")
        .insert(userPayload)
        .select()
        .single();
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
      }
      savedUser = data as Record<string, unknown>;
    }

    // Atualiza dados de contato da empresa em public.empresas se for novo usuário principal do Tenant
    if (isCreatingNewUser && resolvedTenant?.id) {
      try {
        await supabaseAdmin
          .from("empresas")
          .update({
            responsavel_nome: String(userPayload.nome_completo || ""),
            responsavel_email: cleanEmail,
            responsavel_celular: cleanCelular || "",
            email: cleanEmail,
            telefone: cleanCelular || "",
            updated_at: new Date().toISOString(),
          })
          .eq("tenant_id", resolvedTenant.id);
      } catch {
        // ignore non-critical sync
      }
    }

    const effectivePlan = resolvedTenant
      ? getTenantPlanLimits(resolvedTenant, resolvedTenant.tier)
      : getPlanLimits("free");

    const enrichedUser = {
      ...savedUser,
      plano: effectivePlan.tier,
      plano_label: effectivePlan.label,
      tenant_name: resolvedTenant?.name || resolvedEmpresaName,
    };

    return NextResponse.json({
      success: true,
      usuario: enrichedUser,
      data: enrichedUser,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Erro ao salvar usuário.",
      },
      { status: 500 }
    );
  }
}
