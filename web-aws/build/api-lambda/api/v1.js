/* Revora public REST API (v1). Official address: https://api.revoracrm.app/v1/<path>. Also reachable at /api/v1/<path> on the main site (both rewritten here by vercel.json).
   The API key is the credential: send it as "Authorization: Bearer rvk_...". The work happens in the database
   function rv_api(), which checks the key, rate-limits it and only ever touches that key's own company. */
const SUPABASE_URL = process.env.SUPABASE_URL || "https://oicqtpjjwmgsiluvkmpu.supabase.co";
const ANON = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pY3F0cGpqd21nc2lsdXZrbXB1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ5NDQyOTUsImV4cCI6MjExMDUyMDI5NX0.2Psx3_IHVSTL0wY0G6Y8M7IjNCtQi2RDKM0GG4WtMto";

const send = (res, status, body) => { res.status(status).json(body); };

module.exports = async (req, res) => {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
  res.setHeader("access-control-allow-headers", "Authorization, Content-Type");
  res.setHeader("cache-control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET" && req.method !== "POST") return send(res, 405, { error: { code: "method_not_allowed", message: "Use GET or POST." } });

  const p0 = req.query && req.query.p;
  const p0s = Array.isArray(p0) ? p0.join("/") : String(p0 || "");
  if (p0s === "") return send(res, 200, { name: "Revora API", version: "v1", docs: "https://developers.revoracrm.app" });
  if (p0s === "__not_found") return send(res, 404, { error: { code: "not_found", message: "Unknown address. The API lives under /v1, for example /v1/me." } });

  const auth = String(req.headers.authorization || "");
  const key = /^Bearer\s+/i.test(auth) ? auth.replace(/^Bearer\s+/i, "").trim() : "";
  const q = Object.assign({}, req.query || {});
  const p = q.p; delete q.p;
  const path = Array.isArray(p) ? p.join("/") : String(p || "");
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (_) { return send(res, 400, { error: { code: "bad_json", message: "The request body is not valid JSON." } }); } }
  if (!body || typeof body !== "object" || Array.isArray(body)) body = {};
  if (JSON.stringify(body).length > 50000) return send(res, 413, { error: { code: "too_large", message: "The request body is too large." } });
  const query = {};
  for (const [k, v] of Object.entries(q)) query[k] = Array.isArray(v) ? String(v[0]) : String(v);

  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/rpc/rv_api", {
      method: "POST",
      headers: { apikey: ANON, authorization: "Bearer " + ANON, "content-type": "application/json" },
      body: JSON.stringify({ p_key: key, p_method: req.method, p_path: path, p_query: query, p_body: body }),
    });
    const out = await r.json().catch(() => null);
    if (!r.ok || !out || typeof out.status !== "number") return send(res, 502, { error: { code: "upstream_error", message: "The API is temporarily unavailable. Try again in a moment." } });
    return send(res, out.status, out.body);
  } catch (_) {
    return send(res, 502, { error: { code: "upstream_error", message: "The API is temporarily unavailable. Try again in a moment." } });
  }
};
