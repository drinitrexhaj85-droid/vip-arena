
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
    const amount = Number(body.amount);
    const playerId = body.player_id;

    if (!playerId || !Number.isSafeInteger(amount) || amount === 0 || Math.abs(amount) > 1000000000) {
      return Response.json({ error: "Të dhënat nuk janë valide." }, { status: 400 });
    }

    const playerResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/players?id=eq.${encodeURIComponent(playerId)}&select=id,coins`,
      { headers }
    );

    const players = await playerResponse.json();

    if (!playerResponse.ok || !players.length) {
      return Response.json({ error: "Lojtari nuk u gjet." }, { status: 404 });
    }

    const newBalance = Number(players[0].coins) + amount;

    if (!Number.isSafeInteger(newBalance) || newBalance < 0) {
      return Response.json({ error: "Bilanci nuk mund të jetë negativ." }, { status: 400 });
    }

    const updateResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/players?id=eq.${encodeURIComponent(playerId)}`,
      {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({ coins: newBalance })
      }
    );

    if (!updateResponse.ok) {
      return Response.json({ error: "Nuk u përditësua bilanci." }, { status: 500 });
    }

    const historyResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/coin_history`,
      {
        method: "POST",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({
          player_id: playerId,
          amount,
          description: "Ndryshim nga Admin"
        })
      }
    );

    if (!historyResponse.ok) {
      return Response.json({ error: "Bilanci u ndryshua, por historiku nuk u ruajt." }, { status: 500 });
    }

    return Response.json({ success: true, coins: newBalance });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
