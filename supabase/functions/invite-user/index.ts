import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Não autorizado." }, 401);
    }
    const token = authHeader.replace("Bearer ", "");
    const { data: { user: caller }, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !caller) return json({ error: "Token inválido." }, 401);

    const { data: callerRole } = await supabase
      .from("user_roles")
      .select("role, company_id")
      .eq("user_id", caller.id)
      .maybeSingle();

    if (!callerRole || (callerRole.role !== "super_admin" && callerRole.role !== "admin_empresa")) {
      return json({ error: "Sem permissão para convidar usuários." }, 403);
    }

    const body = await req.json();
    const username = body.username ? String(body.username).trim().toLowerCase() : "";
    const password = body.password ? String(body.password) : "";
    const email = username
      ? `${username}@usuarios.invexgestor.local`
      : String(body.email || "").trim().toLowerCase();
    const nome = String(body.nome || "").trim();
    const role = String(body.role || "solicitante");
    const cargo = body.cargo ? String(body.cargo).trim() : null;
    const requestedCompanyId = typeof body.company_id === "string" ? body.company_id : null;
    const redirectTo = safeRedirect(body.redirect_to);

    const allowedRoles = new Set(["admin_empresa","usuario_almox","solicitante","logistica","rh","financeiro","visualizador","manutencao","clinica","enfermagem","enfermeiro","recepcionista"]);
    if (!allowedRoles.has(role)) return json({ error: "Perfil não permitido." }, 400);

    if (username) {
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
        return json({ error: "Usuário inválido: use 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado." }, 400);
      }
      if (password.length < 6) return json({ error: "A senha deve ter pelo menos 6 caracteres." }, 400);
      if (role === "super_admin") return json({ error: "Perfil não permitido para login por usuário." }, 400);
    }

    if (!email || !nome) return json({ error: "Informe nome e e-mail." }, 400);
    if (email.length > 254 || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(email)) {
      return json({ error: "E-mail inválido." }, 400);
    }
    if (nome.length > 120) return json({ error: "Nome muito longo." }, 400);

    const companyId = callerRole.role === "super_admin"
      ? (requestedCompanyId || callerRole.company_id)
      : callerRole.company_id;
    if (!companyId) return json({ error: "Empresa não identificada." }, 400);

    const { data: listRes } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    const existing = listRes?.users?.find((u) => u.email?.toLowerCase() === email);
    if (existing) {
      return json({ error: username ? "Este nome de usuário já está em uso." : "Já existe um usuário com este e-mail." }, 400);
    }

    // Limite diário de convites por e-mail, para a conta não ser usada para disparos em massa
    if (!username) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("created_by", caller.id)
        .gte("invited_at", since);
      const limit = callerRole.role === "super_admin" ? 200 : 30;
      if ((count ?? 0) >= limit) {
        return json({ error: "Limite diário de convites atingido. Tente novamente amanhã." }, 429);
      }
    }

    // deno-lint-ignore no-explicit-any
    let invited: any = null;
    let inviteErr: { message: string } | null = null;
    if (username) {
      const r = await supabase.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { nome, username, invited_by: caller.id, must_change_password: body.must_change_password === true },
      });
      invited = r.data; inviteErr = r.error;
    } else {
      const r = await supabase.auth.admin.inviteUserByEmail(email, {
        redirectTo: redirectTo || undefined,
        data: { nome, invited_by: caller.id },
      });
      invited = r.data; inviteErr = r.error;
    }

    if (inviteErr || !invited?.user) {
      return json({ error: inviteErr?.message || "Falha ao criar usuário." }, 400);
    }

    // handle_new_user trigger already created the profile row. Update with company + invite meta.
    const inviteToken = crypto.randomUUID();
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    await supabase.from("profiles").upsert({
      user_id: invited.user.id,
      email,
      nome,
      company_id: companyId,
      cargo,
      invite_token: inviteToken,
      invite_expires_at: expires,
      invited_at: new Date().toISOString(),
      created_by: caller.id,
      provider: "email",
      email_verified: !!username,
      accepted_invite_at: username ? new Date().toISOString() : undefined,
    }, { onConflict: "user_id" });

    // Insert role (unique key is user_id + company_id)
    const { error: roleErr } = await supabase.from("user_roles").upsert({
      user_id: invited.user.id,
      role,
      company_id: companyId,
    }, { onConflict: "user_id,company_id" });
    if (roleErr) {
      return json({ error: "Usuário criado, mas falhou ao atribuir o perfil: " + roleErr.message }, 500);
    }

    return json({ ok: true, msg: username ? `Usuário "${username}" criado. Já pode entrar com usuário e senha.` : `Convite enviado para ${email}.` });
  } catch (err) {
    return json({ error: "Erro interno: " + (err as Error).message }, 500);
  }
});

// O link do convite só pode apontar para a tela de aceite do próprio sistema.
function safeRedirect(value: unknown): string {
  try {
    const u = new URL(String(value || ""));
    const host = u.hostname.toLowerCase();
    const okHost = host === "invexgestor.site" || host.endsWith(".invexgestor.site") ||
      host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com");
    if (u.protocol !== "https:" || !okHost || u.pathname !== "/accept-invite") return "";
    return `${u.origin}/accept-invite`;
  } catch {
    return "";
  }
}

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
