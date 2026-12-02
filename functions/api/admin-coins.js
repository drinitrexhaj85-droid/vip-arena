
export async function onRequestPost({ request, env }) {
  const headers = { "Content-Type": "application/json" };

  try {
    const token = request.headers.get("Authorization") || "";
    if (!token.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Nuk je i kyçur." }), { status: 401, headers });
    }

    const body = await request.json();
    const { player_id, amount, description } = body;

    if (!player_id || !Number.isSafeInteger(amount) || amount === 0) {
      return new Response(JSON.stringify({ error: "Të dhëna të pavlefshme." }), { status: 400, headers });
    }

    if (Math.abs(amount) > 100000000) {
      return new Response(JSON.stringify({ error: "Shuma është shumë e madhe." }), { status: 400, headers });
    }

    const base = env.SUPABASE_URL;
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    const anon = env.SUPABASE_ANON_KEY;

    if (!base || !key || !anon) {
      return new Response(JSON.stringify({ error: "Mungon konfigurimi." }), { status: 500, headers });
    }

    const auth = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: token }
    });

    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Sesioni nuk është valid." }), { status: 401, headers });
    }

    const user = await auth.json();
    const apiHeaders = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json"
    };

    const check = await fetch(
      `${base}/rest/v1/players?select=id&auth_user_id=eq.${encodeURIComponent(user.id)}&is_admin=eq.true`,
      { headers: apiHeaders }
    );
    const admins = await check.json();

    if (!check.ok || !admins.length) {
      return new Response(JSON.stringify({ error: "Nuk ke leje administratori." }), { status: 403, headers });
    }

    const playerResponse = await fetch(
      `${base}/rest/v1/players?id=eq.${encodeURIComponent(player_id)}&select=id,coins`,
      { headers: apiHeaders }
    );
    const players = await playerResponse.json();

    if (!playerResponse.ok || !players.length) {
      return new Response(JSON.stringify({ error: "Lojtari nuk u gjet." }), { status: 404, headers });
    }

    const newBalance = Number(players[0].coins) + amount;
    if (!Number.isSafeInteger(newBalance) || newBalance < 0) {
      return new Response(JSON.stringify({ error: "Bilanci nuk mund të jetë negativ." }), { status: 400, headers });
    }

    const update = await fetch(
      `${base}/rest/v1/players?id=eq.${encodeURIComponent(player_id)}`,
      {
        method: "PATCH",
        headers: { ...apiHeaders, Prefer: "return=minimal" },
        body: JSON.stringify({ coins: newBalance })
      }
    );

    if (!update.ok) {
      return new Response(JSON.stringify({ error: "Nuk u përditësua bilanci." }), { status: 500, headers });
    }

    const history = await fetch(`${base}/rest/v1/coin_history`, {
      method: "POST",
      headers: { ...apiHeaders, Prefer: "return=minimal" },
      body: JSON.stringify({
        player_id,
        amount,
        description: String(description || "Ndryshim nga administratori").slice(0, 200)
      })
    });

    if (!history.ok) {
      return new Response(JSON.stringify({ error: "Bilanci u ndryshua, por historia nuk u ruajt." }), { status: 500, headers });
    }

    return new Response(JSON.stringify({ success: true, balance: newBalance }), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ error: "Gabim në server." }), { status: 500, headers });
  }
}
