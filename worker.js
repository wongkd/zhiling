const corsHeaders = {
  "Access-Control-Allow-Origin": "https://zhiling.huangqidong.cn",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function authorized(request, env) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return Boolean(env.WORKSPACE_TOKEN) && token === env.WORKSPACE_TOKEN;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...corsHeaders }
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

    const url = new URL(request.url);
    if (url.pathname !== "/api/workspace") return json({ error: "Not found" }, 404);
    if (!authorized(request, env)) return json({ error: "Unauthorized" }, 401);

    if (request.method === "GET") {
      const row = await env.ZHILING_DB.prepare("SELECT payload, updated_at FROM workspace WHERE id = 1").first();
      return json({ workspace: row ? JSON.parse(row.payload) : null, updatedAt: row?.updated_at || null });
    }

    if (request.method === "PUT") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
      if (!body || !Array.isArray(body.projects) || !Array.isArray(body.templates) || !Array.isArray(body.recent)) {
        return json({ error: "Invalid workspace shape" }, 400);
      }
      const payload = JSON.stringify(body);
      const updatedAt = new Date().toISOString();
      await env.ZHILING_DB.prepare(
        "INSERT INTO workspace (id, payload, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at"
      ).bind(payload, updatedAt).run();
      return json({ ok: true, updatedAt });
    }

    return json({ error: "Method not allowed" }, 405);
  }
};
