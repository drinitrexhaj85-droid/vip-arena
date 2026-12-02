
export async function onRequestGet({ request, env }) {
  const headers = { "Content-Type": "application/json" };

  try {
    const token = request.headers.get("Authorization") || "";

    if (!token.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Nuk je i kyçur." }), {
        status: 401, headers
      });
    }

    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(JSON.stringify({ error: "Mungon konfigurimi i serverit." }), {
        status: 500, headers
      });
    }

    const auth = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: token
      }
    });

    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Sesioni nuk është valid." }), {
        status: 401, headers
      });
    }

    const user = await auth.json();

    const adminCheck = await fetch(
      `${env.SUPABASE_URL}/rest/v1/players?select=id&auth_user_id=eq.${encodeURIComponent(user.id)}&is_admin=eq.true`,
      {
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
        }
      }
    );

    const admins = await adminCheck.json();

    if (!adminCheck.ok || !admins.length) {
      return new Response(JSON.stringify({ error: "Nuk ke leje administratori." }), {
        status: 403, headers
      });
    }

    const result = await fetch(
      `${env.SUPABASE_URL}/rest/v1/players?select=id,username,coins,created_at&order=created_at.desc`,
      {
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
        }
      }
    );

    const players = await result.json();

    if (!result.ok) {
      return new Response(JSON.stringify({ error: "Gabim gjatë leximit të lojtarëve." }), {
        status: 500, headers
      });
    }

    return new Response(JSON.stringify({ players }), {
      status: 200, headers
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: "Gabim në server." }), {
      status: 500, headers
    });
  }
}
