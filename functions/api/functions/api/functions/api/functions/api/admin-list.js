
export async function onRequestGet({ request, env }) {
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

    const adminRows = await adminResponse.json();

    if (!adminResponse.ok || !adminRows.some(row => row.is_admin === true)) {
      return Response.json({ error: "Nuk ke leje Admin." }, { status: 403 });
    }

    const playersResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/players?select=id,username,coins&order=created_at.desc`,
      { headers }
    );

    const players = await playersResponse.json();

    if (!playersResponse.ok) {
      return Response.json({ error: "Gabim gjatë leximit të lojtarëve." }, { status: 500 });
    }

    return Response.json({ players });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
