
export async function onRequestPost({ request, env }) {
  const headers = { "Content-Type": "application/json" };

  try {
    const token = request.headers.get("Authorization") || "";

    if (!token.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Nuk je i kyçur." }), { status: 401, headers });
    }

    const { username, password } = await request.json();

    if (
      typeof username !== "string" ||
      !/^[a-zA-Z0-9_]{3,20}$/.test(username) ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return new Response(JSON.stringify({ error: "Username ose fjalëkalim i pavlefshëm." }), { status: 400, headers });
    }

    const base = env.SUPABASE_URL;
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    const anon = env.SUPABASE_ANON_KEY;

    if (!base || !key || !anon) {
      return new Response(JSON.stringify({ error: "Mungon konfigurimi i serverit." }), { status: 500, headers });
    }

    const auth = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: token }
    });

    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Sesioni nuk është valid." }), { status: 401, headers });
    }

    const user = await auth.json();

    const adminHeaders = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json"
    };

    const check = await fetch(
      `${base}/rest/v1/players?select=id&auth_user_id=eq.${encodeURIComponent(user.id)}&is_admin=eq.true`,
      { headers: adminHeaders }
    );

    const admins = await check.json();

    if (!check.ok || !admins.length) {
      return new Response(JSON.stringify({ error: "Nuk ke leje administratori." }), { status: 403, headers });
    }

    const email = `${username.toLowerCase()}@viparena.invalid`;

    const created = await fetch(`${base}/auth/v1/admin/users`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        email,
        password,
        email_confirm: true
      })
    });

    const account = await created.json();

    if (!created.ok) {
      return new Response(JSON.stringify({ error: "Nuk u krijua llogaria. Username mund të jetë i zënë." }), { status: 400, headers });
    }

    const inserted = await fetch(`${base}/rest/v1/players`, {
      method: "POST",
      headers: { ...adminHeaders, Prefer: "return=minimal" },
      body: JSON.stringify({
        auth_user_id: account.id,
        username: username.toLowerCase(),
        coins: 0,
        is_admin: false
      })
    });

    if (!inserted.ok) {
      await fetch(`${base}/auth/v1/admin/users/${account.id}`, {
        method: "DELETE",
        headers: adminHeaders
      });

      return new Response(JSON.stringify({ error: "Llogaria nuk u regjistrua në listën e lojtarëve." }), { status: 500, headers });
    }

    return new Response(JSON.stringify({
      success: true,
      username: username.toLowerCase(),
      coins: 0
    }), { status: 201, headers });

  } catch {
    return new Response(JSON.stringify({ error: "Gabim në server." }), { status: 500, headers });
  }
}
