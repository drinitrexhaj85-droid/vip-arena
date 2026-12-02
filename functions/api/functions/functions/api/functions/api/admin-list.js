
export async function onRequestPost({ request, env }) {
  try {
    const token = request.headers.get("Authorization")?.replace("Bearer ", "");

    if (!token) {
      return Response.json({ error: "Nuk je i kyçur." }, { status: 401 });
    }

    const headers = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json"
    };

    const userResponse = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`
      }
    });

    if (!userResponse.ok) {
      return Response.json({ error: "Sesioni nuk është valid." }, { status: 401 });
    }

    const user = await userResponse.json();

    const adminResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/players?auth_user_id=eq.${user.id}&select=is_admin`,
      { headers }
    );

    const admins = await adminResponse.json();

    if (!adminResponse.ok || !admins.some(row => row.is_admin === true)) {
      return Response.json({ error: "Nuk ke leje Admin." }, { status: 403 });
    }

    const body = await request.json();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      return Response.json({ error: "Username duhet të ketë 3-20 shkronja, numra ose _." }, { status: 400 });
    }

    if (password.length < 8 || password.length > 72) {
      return Response.json({ error: "Password duhet të ketë 8-72 karaktere." }, { status: 400 });
    }

    const createResponse = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: `${username.toLowerCase()}@viparena.invalid`,
        password,
        email_confirm: true
      })
    });

    const created = await createResponse.json();

    if (!createResponse.ok || !created.id) {
      return Response.json({
        error: created.msg || created.message || "Nuk u krijua llogaria."
      }, { status: 400 });
    }

    const insertResponse = await fetch(`${env.SUPABASE_URL}/rest/v1/players`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        auth_user_id: created.id,
        username,
        coins: 0,
        is_admin: false
      })
    });

    if (!insertResponse.ok) {
      await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users/${created.id}`, {
        method: "DELETE",
        headers
      });

      return Response.json({ error: "Llogaria nuk u regjistrua në listën e lojtarëve." }, { status: 500 });
    }

    return Response.json({ success: true, username });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
