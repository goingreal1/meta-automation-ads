// Checks the CloudFront functions against vercel.json (the rules they replace). Run: node web-aws/test/edge.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..", "..");
const load = (f) => new Function(fs.readFileSync(path.join(root, "web-aws", "edge", f), "utf8") + "\nreturn handler;")();
const webReq = load("web-request.js"), webRes = load("web-response.js"), sitesReq = load("sites-request.js"), sitesRes = load("sites-response.js");
const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));

let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error("FAIL:", name, "\n  ", e.message); process.exitCode = 1; } };
function req(uri, host, query, extra) {
  const querystring = {};
  for (const [k, v] of Object.entries(query || {})) querystring[k] = { value: v };
  return { request: { method: "GET", uri, querystring, headers: Object.assign({ host: { value: host || "revoracrm.app" } }, extra || {}) } };
}
const run = (uri, host, query) => webReq(req(uri, host, query));
const loc = (r) => r.headers && r.headers.location && r.headers.location.value;

// ---- size limit
for (const f of fs.readdirSync(path.join(root, "web-aws", "edge"))) ok("size " + f, () => assert(fs.statSync(path.join(root, "web-aws", "edge", f)).size < 9500, f + " is too big for CloudFront Functions"));

// ---- every simple host rule in vercel.json gives the same answer
const hostOf = (has) => (has || []).filter((x) => x.type === "host").map((x) => x.value)[0];
const plainHost = (h) => h && !/[()\\|]/.test(h);
for (const rd of vercel.redirects) {
  const h = hostOf(rd.has);
  if (rd.has && !plainHost(h)) continue;                       // regex hosts are tested below
  if (/[:(*]/.test(rd.source)) continue;                       // patterns are tested below
  ok("redirect " + (h || "any") + " " + rd.source, () => {
    const r = run(rd.source, h);
    assert.strictEqual(r.statusCode, rd.permanent ? 308 : 307);
    assert.strictEqual(loc(r), rd.destination);
  });
}
for (const rw of vercel.rewrites) {
  const h = hostOf(rw.has);
  if (rw.has && !plainHost(h)) continue;
  if (/[(]/.test(rw.source) || /api\/v1|^\/v1/.test(rw.source) || rw.source.startsWith("/s/")) continue;   // /s/... is tested below (the main site redirects it)
  const shadowed = rw.has && vercel.redirects.some((rd) => rd.source === rw.source && hostOf(rd.has) === h);   // a redirect answers first
  const proxied = /^https:/.test(rw.destination);
  ok("rewrite " + (h || "any") + " " + rw.source, () => {
    const src = rw.source.replace(":path*", "a/b");
    const r = run(src, h);
    if (shadowed) return assert([307, 308].includes(r.statusCode));
    if (proxied) return assert.strictEqual(r.uri, new URL(rw.destination.replace(":path*", "a/b")).pathname);
    assert.strictEqual(r.uri, rw.destination);   // "/pricing" and friends: the clean URL gives the same page
  });
}

// ---- patterns
ok("www redirects", () => { const r = run("/pricing", "www.revoracrm.app", { a: "1" }); assert.strictEqual(r.statusCode, 308); assert.strictEqual(loc(r), "https://revoracrm.app/pricing?a=1"); });
ok("www outreachhq", () => assert.strictEqual(loc(run("/x", "www.outreachhq.xyz")), "https://outreachhq.xyz/x"));
ok("apex to dash (.app)", () => assert.strictEqual(loc(run("/login", "revoracrm.app")), "https://dash.revoracrm.app/login"));
ok("apex to dash (.html)", () => assert.strictEqual(loc(run("/dashboard.html", "revoracrm.app")), "https://dash.revoracrm.app/dashboard"));
ok("apex to dash (.online)", () => assert.strictEqual(loc(run("/setup-company", "revoracrm.online")), "https://dash.revoracrm.online/setup-company"));
ok("dash host does not loop", () => assert.strictEqual(run("/login", "dash.revoracrm.app").uri, "/login.html"));
ok("api host root", () => assert.strictEqual(loc(run("/", "api.revoracrm.app")), "https://api.revoracrm.app/v1"));
ok("api host other path", () => assert.strictEqual(loc(run("/foo", "api.revoracrm.app")), "https://api.revoracrm.app/v1"));
ok("api host /v1/me", () => { const r = run("/v1/me", "api.revoracrm.app", { x: "1" }); assert.strictEqual(r.uri, "/api/v1"); assert.strictEqual(r.querystring.p.value, "me"); assert.strictEqual(r.querystring.x.value, "1"); });
ok("api host /v1", () => { const r = run("/v1", "api.revoracrm.app"); assert.strictEqual(r.uri, "/api/v1"); assert.strictEqual(r.querystring.p.value, ""); });
ok("main /api/v1/orders/5", () => { const r = run("/api/v1/orders/5", "revoracrm.app"); assert.strictEqual(r.uri, "/api/v1"); assert.strictEqual(r.querystring.p.value, "orders/5"); });
ok("a client-sent p is replaced", () => assert.strictEqual(run("/api/v1/me", "revoracrm.app", { p: "evil" }).querystring.p.value, "me"));
ok("/v1/x on a normal host is 404", () => assert.strictEqual(run("/v1/x", "revoracrm.app").statusCode, 404));
ok("tiktok callback keeps query", () => assert.strictEqual(loc(run("/v1/tiktok-oauth-callback", "api.revoracrm.app", { code: "abc" })), "/oauth/tiktok?code=abc"));
ok("mcp", () => { assert.strictEqual(run("/mcp", "revoracrm.app").uri, "/mcp/_site"); assert.strictEqual(run("/mcp/x/y", "revoracrm.app").uri, "/mcp/_site/x/y"); });
ok("mcp is not mcpx", () => assert.strictEqual(run("/mcpx", "revoracrm.app").uri, "/mcpx.html"));
ok("oauth well-known", () => assert.strictEqual(run("/.well-known/oauth-protected-resource/mcp", "revoracrm.app").uri, "/mcp/_site/.well-known/oauth-protected-resource"));
ok("oauth server well-known", () => { const r = run("/.well-known/oauth-authorization-server", "dash.revoracrm.app"); assert.strictEqual(r.uri, "/mcp/_site/.well-known/oauth-authorization-server"); assert.strictEqual(r.headers["x-rv-host"].value, "dash.revoracrm.app"); });
ok("oauth authorize keeps query", () => { const r = run("/oauth/authorize", "revoracrm.app", { client_id: "c1", state: "s" }); assert.strictEqual(r.statusCode, 307); assert.strictEqual(loc(r), "https://oicqtpjjwmgsiluvkmpu.supabase.co/auth/v1/oauth/authorize?client_id=c1&state=s"); });
ok("ads-api", () => { assert.strictEqual(run("/ads-api/snap/accounts", "revoracrm.app").uri, "/snap/accounts"); assert.strictEqual(run("/ads-api", "revoracrm.app").uri, "/"); });
ok("customer site link on the main host goes to sites", () => assert.strictEqual(loc(run("/s/shop/about", "revoracrm.app", { fbclid: "1" })), "https://sites.revoracrm.app/s/shop/about?fbclid=1"));
ok("sites host leftovers", () => { assert.strictEqual(loc(run("/", "sites.revoracrm.app")), "https://dash.revoracrm.online/"); assert.strictEqual(loc(run("/builder.html", "sites.revoracrm.app")), "https://dash.revoracrm.online/builder.html"); });
ok("home page", () => assert.strictEqual(run("/", "revoracrm.app").uri, "/index.html"));
ok("docs home", () => assert.strictEqual(run("/", "docs.revoracrm.online").uri, "/help.html"));
ok("outreachhq home", () => assert.strictEqual(run("/", "outreachhq.xyz").uri, "/run-ads.html"));
ok("test header overrides host", () => assert.strictEqual(webReq(req("/", "d123.cloudfront.net", {}, { "x-rv-host": { value: "docs.revoracrm.app" } })).uri, "/help.html"));
ok("clean url", () => { assert.strictEqual(run("/pricing").uri, "/pricing.html"); assert.strictEqual(run("/blog/what-is-real-roas").uri, "/blog/what-is-real-roas.html"); assert.strictEqual(run("/blog/").uri, "/blog.html"); });
ok(".html redirects to clean", () => { assert.strictEqual(loc(run("/pricing.html", "revoracrm.app", { a: "1" })), "/pricing?a=1"); assert.strictEqual(loc(run("/index.html")), "/"); });
ok("files keep their name", () => { for (const p of ["/rv/form.js", "/app/dashboard/js/00-core.js", "/sw.js", "/manifest.webmanifest", "/robots.txt", "/icons/favicon-32.png", "/vendor/x.min.js"]) assert.strictEqual(run(p).uri, p); });
ok("/index goes to /", () => assert.strictEqual(loc(run("/index")), "/"));
ok("favicon", () => assert.strictEqual(run("/favicon.ico").uri, "/icons/favicon-32.png"));

// ---- sites distribution
ok("sites keeps the typed domain", () => { const r = sitesReq(req("/about", "shop.customer.com")); assert.strictEqual(r.headers["x-rv-host"].value, "shop.customer.com"); });
ok("sites prefers x-rv-host from Cloudflare", () => assert.strictEqual(sitesReq(req("/", "origin.example", {}, { "x-rv-host": { value: "Shop.Customer.com:443" } })).headers["x-rv-host"].value, "shop.customer.com"));

// ---- response headers
const resp = (fn, uri, extra) => fn({ request: { uri }, response: { statusCode: 200, headers: Object.assign({}, extra || {}) } }).headers;
const val = (h, k) => h[k] && h[k].value;
ok("html no-store + framing", () => { const h = resp(webRes, "/dashboard_new.html"); assert.strictEqual(val(h, "cache-control"), "no-cache, no-store, must-revalidate"); assert.strictEqual(val(h, "x-frame-options"), "SAMEORIGIN"); assert.strictEqual(val(h, "content-security-policy"), "frame-ancestors 'self'"); });
ok("root framing", () => assert.strictEqual(val(resp(webRes, "/"), "x-frame-options"), "SAMEORIGIN"));
ok("clean url framing", () => assert.strictEqual(val(resp(webRes, "/ads-manager"), "x-frame-options"), "SAMEORIGIN"));
ok("pricing is not framed", () => assert.strictEqual(val(resp(webRes, "/pricing.html"), "x-frame-options"), undefined));
ok("sw.js", () => { const h = resp(webRes, "/sw.js"); assert.strictEqual(val(h, "service-worker-allowed"), "/"); assert.strictEqual(val(h, "cache-control"), "no-cache, no-store, must-revalidate"); });
ok("manifest", () => assert.strictEqual(val(resp(webRes, "/manifest.webmanifest"), "content-type"), "application/manifest+json"));
ok("icons", () => assert.strictEqual(val(resp(webRes, "/icons/a.png"), "cache-control"), "public, max-age=86400"));
ok("rv", () => assert.strictEqual(val(resp(webRes, "/rv/form.js"), "cache-control"), "public, max-age=300, stale-while-revalidate=86400"));
ok("rv/am", () => assert.strictEqual(val(resp(webRes, "/rv/am-core.js"), "cache-control"), "no-cache"));
ok("app/dashboard", () => assert.strictEqual(val(resp(webRes, "/app/dashboard/js/x.js"), "cache-control"), "no-cache"));
ok("app other", () => assert.strictEqual(val(resp(webRes, "/app/other/x.js"), "cache-control"), "public, max-age=0, must-revalidate"));
ok("vendor", () => assert.strictEqual(val(resp(webRes, "/vendor/x.js"), "cache-control"), "public, max-age=604800, immutable"));
ok("api keeps its own cache header", () => { const h = resp(webRes, "/api/v1", { "cache-control": { value: "no-store" } }); assert.strictEqual(val(h, "cache-control"), "no-store"); assert.strictEqual(val(h, "x-content-type-options"), "nosniff"); });
ok("sites headers", () => { assert.strictEqual(val(resp(sitesRes, "/rv/form.js"), "cache-control"), "public, max-age=300, stale-while-revalidate=86400"); assert.strictEqual(val(resp(sitesRes, "/s/a"), "cache-control"), undefined); assert.strictEqual(val(resp(sitesRes, "/s/a"), "x-content-type-options"), "nosniff"); });

console.log(process.exitCode ? "edge tests FAILED" : `edge tests passed (${n})`);
