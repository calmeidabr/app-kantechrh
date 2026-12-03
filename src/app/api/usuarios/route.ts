import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { PLAN_LIMITS, getPlanLimits } from "@/lib/auth-security";

export const dynamic = "force-dynamic";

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

/**
 * GET /api/usuarios
 * Retorna todos os usuários de `public.usuarios` combinados com os tenants (`public.tenants`) e `auth.users`.
 */
export async function GET() {
  try {
    const supabaseAdmin = getSupabaseAdmin();

    const [{ data: usuariosData, error: usrErr }, { data: tenantsData }, { data: authList }] =
      await Promise.all([
        supabaseAdmin
          .from("usuarios")
          .select("*")
          .order("created_at", { ascending: true }),
        supabaseAdmin
          .from("tenants")
          .select("*")
          .order("created_at", { ascending: false }),
        supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);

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
      const planInfo = getPlanLimits(resolvedTier);

      return {
        id,
        usuario: String(row.usuario || ""),
        nome_completo: String(row.nome_completo || row.usuario || "Usuário"),
        email: String(row.email || authUser?.email || ""),
        celular: String(row.celular || ""),
        data_nascimento: String(row.data_nascimento || "01/01/1985"),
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
      const normalizedTier = normalizePlanTier(String(t.tier || "free"));
      const limits = getPlanLimits(normalizedTier);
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
        tier: normalizedTier,
        plan_label: limits.label,
        max_users: limits.maxUsuarios,
        max_talentos: limits.maxTalentosMes,
        max_equipes: limits.maxEquipesMes,
        max_processos: limits.maxProcessosMes,
        created_at: String(t.created_at || "").slice(0, 10),
        usuarios: tUsers,
      };
    });

    return NextResponse.json({
      source: usrErr ? "fallback" : "supabase",
      warning: usrErr?.message,
      usuarios,
      tenants,
    });
  } catch (err) {
    return NextResponse.json(
      {
        source: "exception-fallback",
        error: err instanceof Error ? err.message : "Erro ao listar usuários",
        usuarios: [],
        tenants: [],
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/usuarios
 * Suporta:
 * - `action: "create-tenant"` -> Cria novo Tenant em `public.tenants` com plano compatível
 * - `action: "update-tenant-tier"` -> Atualiza plano (`tier`) de um Tenant existente
 * - `action: "update-password"` -> Altera senha no Supabase Auth (`auth.users`)
 * - Criação / atualização de usuário vinculado a um Tenant existente (criação manual restrita ao plano `free`)
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const supabaseAdmin = getSupabaseAdmin();

    // Ação 1: Criar novo Tenant com plano compatível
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
      const limits = getPlanLimits(normalizedTier);
      const newTenantId = crypto.randomUUID();
      const slugBase =
        rawName
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "tenant";
      const slug = `${slugBase}-${Math.floor(1000 + Math.random() * 9000)}`;

      const { data: createdTenant, error: createTenantErr } = await supabaseAdmin
        .from("tenants")
        .insert({
          id: newTenantId,
          name: rawName,
          slug,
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

      // Garante registro base da empresa em public.empresas para o novo Tenant
      const cleanCompanyName = stripWorkspaceSuffix(rawName);
      try {
        await supabaseAdmin.from("empresas").insert({
          nome_empresa: cleanCompanyName,
          razao_social: cleanCompanyName,
          segmento: "Corporativo",
          num_colaboradores: String(limits.maxTalentosMes),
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
          slug: String(createdTenant.slug || slug),
          tier: normalizedTier,
          plan_label: limits.label,
          max_users: limits.maxUsuarios,
          max_talentos: limits.maxTalentosMes,
          max_equipes: limits.maxEquipesMes,
          max_processos: limits.maxProcessosMes,
          created_at: String(createdTenant.created_at || new Date().toISOString()).slice(0, 10),
          usuarios: [],
        },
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
      const limits = getPlanLimits(normalizedTier);
      const { error } = await supabaseAdmin
        .from("tenants")
        .update({ tier: normalizedTier })
        .eq("id", tenantId);

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        tier: normalizedTier,
        plan_label: limits.label,
        max_users: limits.maxUsuarios,
        max_talentos: limits.maxTalentosMes,
        max_equipes: limits.maxEquipesMes,
        max_processos: limits.maxProcessosMes,
      });
    }

    // Ação 4: Criar novo usuário manual ou atualizar usuário existente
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

    // Verificar se é edição de usuário já existente (por ID explícito ou quando não é action === "create-user")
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

    // Se estiver criando um novo usuário manualmente, exige Tenant existente do plano FREE
    let resolvedTenant: { id: string; name: string; tier: string } | null = null;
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
            error: "Selecione um Tenant existente para vincular o novo usuário.",
          },
          { status: 400 }
        );
      }

      const { data: tenantRow } = await supabaseAdmin
        .from("tenants")
        .select("id, name, tier")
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

      const normalizedTenantTier = normalizePlanTier(String(tenantRow.tier || "free"));
      const planLimits = getPlanLimits(normalizedTenantTier);

      // Regra de negócio atual: permitir criação manual de usuários somente para o plano FREE
      if (normalizedTenantTier !== "free") {
        return NextResponse.json(
          {
            success: false,
            error: `Por enquanto, a criação manual de usuários é permitida somente para o plano FREE. O Tenant "${tenantRow.name}" está no plano ${planLimits.label}.`,
          },
          { status: 403 }
        );
      }

      // Verifica limite de usuários ativos do plano no Tenant selecionado
      const { count: activeTenantUsersCount } = await supabaseAdmin
        .from("usuarios")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", selectedTenantId)
        .neq("status", "Inativo");

      if ((activeTenantUsersCount ?? 0) >= planLimits.maxUsuarios) {
        return NextResponse.json(
          {
            success: false,
            error: `O Tenant "${tenantRow.name}" já atingiu o limite de ${planLimits.maxUsuarios} usuário(s) do plano ${planLimits.label}. Crie um novo Tenant FREE para cadastrar outro usuário.`,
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
        tier: normalizedTenantTier,
      };
    } else if (tenant_id && String(tenant_id).trim() && String(tenant_id) !== String(existingUser?.tenant_id || "")) {
      // Se estiver alterando o Tenant de um usuário existente manualmente, também valida plano FREE (exceto adminkan)
      const isTargetAdminKan =
        String(existingUser?.usuario || cleanUser).trim().toLowerCase() === "adminkan";
      const { data: newTenantRow } = await supabaseAdmin
        .from("tenants")
        .select("id, name, tier")
        .eq("id", String(tenant_id).trim())
        .maybeSingle();

      if (newTenantRow?.id) {
        const normTier = normalizePlanTier(String(newTenantRow.tier || "free"));
        if (!isTargetAdminKan && normTier !== "free") {
          return NextResponse.json(
            {
              success: false,
              error: `Por enquanto, a vinculação manual de usuários é permitida somente para Tenants do plano FREE.`,
            },
            { status: 403 }
          );
        }
        resolvedTenant = {
          id: String(newTenantRow.id),
          name: String(newTenantRow.name || "Workspace"),
          tier: normTier,
        };
      }
    }

    let authId = existingUser?.id ? String(existingUser.id) : id ? String(id) : "";
    const resolvedEmpresaName = resolvedTenant
      ? stripWorkspaceSuffix(resolvedTenant.name)
      : String(empresa || existingUser?.empresa || "Mundo Kan").trim();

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
          // Caso o e-mail tenha ficado órfão em auth.users sem registro em public.usuarios, localiza e atualiza a senha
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

    const userPayload: Record<string, unknown> = {
      usuario: cleanUser,
      nome_completo: nome_completo || targetRow?.nome_completo || cleanUser,
      email: cleanEmail,
      celular: celular ?? targetRow?.celular ?? null,
      data_nascimento: data_nascimento ?? targetRow?.data_nascimento ?? null,
      empresa: resolvedEmpresaName,
      cargo: cargo ?? targetRow?.cargo ?? "Gestor Corporativo",
      departamento: departamento ?? targetRow?.departamento ?? "Diretoria Executiva",
      direitos: direitos || targetRow?.direitos || "Editor",
      status: status || targetRow?.status || "Ativo",
      grupo:
        grupo ||
        (finalTenantId !== "00000000-0000-0000-0000-000000000000" ? "Empresas" : "Geral"),
      tenant_id: finalTenantId,
      is_main_user: Boolean(targetRow?.is_main_user ?? true),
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

    const effectiveTier = resolvedTenant?.tier || "free";
    const enrichedUser = {
      ...savedUser,
      plano: effectiveTier,
      plano_label: getPlanLimits(effectiveTier).label,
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
