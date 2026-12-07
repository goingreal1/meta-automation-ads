// Runs the two website Lambdas locally with a fake Function URL event and a fake Supabase. Run: node web-aws/test/lambda.test.js
const path = require("path"), assert = require("assert"), { execFileSync } = require("child_process");
execFileSync("node", [path.join(__dirname, "..", "build.js")], { stdio: "ignore" });
const B = path.join(__dirname, "..", "build");
const site = require(path.join(B, "site-lambda", "index.js")).handler;
const api = require(path.join(B, "api-lambda", "index.js")).handler;

let n = 0, calls = [];
const ok = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error("FAIL:", name, "\n  ", e.stack.split("\n").slice(0, 3).join("\n   ")); process.exitCode = 1; } };
const fakeSupabase = (answer) => { global.fetch = async (url, init) => { calls.push({ url: String(url), init }); return answer(String(url), init); }; };
const json = (status, body) => ({ status, ok: status < 400, json: async () => body });
const event = (rawPath, o = {}) => ({ version: "2.0", rawPath, rawQueryString: o.qs || "", headers: o.headers || {}, requestContext: { http: { method: o.method || "GET" } }, body: o.body, isBase64Encoded: false });
const SITE = { site: { id: 1, name: "Shop", settings: {} }, page: { id: 2, slug: "home", kind: "page", html: "<h1>Hello shop</h1>", css: "h1{color:red}", seo: { title: "Shop home" } }, snippets: [], product: null, pixel_id: "123456" };

(async () => {
  await ok("site renders /s/<slug>/<page>", async () => {
    calls = []; fakeSupabase(() => json(200, SITE));
    const r = await site(event("/s/shop/home", { headers: { "x-rv-host": "sites.revoracrm.app" } }));
    assert.strictEqual(r.statusCode, 200);
    assert(/text\/html/.test(r.headers["content-type"]));
    assert(r.body.includes("<h1>Hello shop</h1>") && r.body.includes("<title>Shop home</title>") && r.body.includes("fbq('init','123456')"));
    assert(calls[0].url.includes("get-site-public?slug=shop&page=home") && !calls[0].url.includes("&host="));
    assert.strictEqual(r.headers["cache-control"], "public, max-age=0, s-maxage=30, stale-while-revalidate=300");
  });
  await ok("site on a customer domain asks for that host", async () => {
    calls = []; fakeSupabase(() => json(200, SITE));
    const r = await site(event("/about", { headers: { host: "abc.lambda-url.af-south-1.on.aws", "x-rv-host": "shop.customer.com" } }));
    assert.strictEqual(r.statusCode, 200);
    assert(calls[0].url.includes("page=about") && calls[0].url.includes("&host=shop.customer.com"), calls[0].url);
  });
  await ok("customer home page", async () => {
    calls = []; fakeSupabase(() => json(200, SITE));
    assert.strictEqual((await site(event("/", { headers: { "x-rv-host": "shop.customer.com" } }))).statusCode, 200);
    assert(calls[0].url.includes("&host=shop.customer.com"));
  });
  await ok("unknown page is a 404 page", async () => {
    fakeSupabase(() => json(404, { error: "x" }));
    const r = await site(event("/s/nope", { headers: { "x-rv-host": "sites.revoracrm.app" } }));
    assert.strictEqual(r.statusCode, 404); assert(r.body.includes("available"));
  });
  await ok("preview is private", async () => {
    fakeSupabase(() => json(200, SITE));
    const r = await site(event("/s/shop/home", { qs: "preview=1&pt=tok", headers: { "x-rv-host": "sites.revoracrm.app" } }));
    assert.strictEqual(r.headers["cache-control"], "private, no-store");
    assert(r.body.includes('<meta name="robots" content="noindex">'));
  });
  await ok("outreachhq.xyz root is the ads landing page", async () => {
    const r = await site(event("/", { headers: { "x-rv-host": "outreachhq.xyz" } }));
    assert.strictEqual(r.statusCode, 200); assert(r.body.length > 1000 && /<html/i.test(r.body));
  });

  await ok("api: key and path reach rv_api, p is not passed on", async () => {
    calls = []; fakeSupabase(() => json(200, { status: 200, body: { data: [1] } }));
    const r = await api(event("/api/v1", { qs: "p=orders%2F5&limit=10", headers: { authorization: "Bearer rvk_test", "content-type": "application/json" } }));
    assert.strictEqual(r.statusCode, 200); assert.deepStrictEqual(JSON.parse(r.body), { data: [1] });
    const sent = JSON.parse(calls[0].init.body);
    assert.strictEqual(sent.p_key, "rvk_test"); assert.strictEqual(sent.p_path, "orders/5"); assert.deepStrictEqual(sent.p_query, { limit: "10" }); assert.strictEqual(sent.p_method, "GET");
    assert.strictEqual(r.headers["access-control-allow-origin"], "*"); assert.strictEqual(r.headers["cache-control"], "no-store");
  });
  await ok("api: POST json body", async () => {
    calls = []; fakeSupabase(() => json(200, { status: 201, body: { id: 9 } }));
    const r = await api(event("/api/v1", { method: "POST", qs: "p=orders", headers: { authorization: "Bearer rvk_t", "content-type": "application/json" }, body: JSON.stringify({ a: 1 }) }));
    assert.strictEqual(r.statusCode, 201); assert.deepStrictEqual(JSON.parse(calls[0].init.body).p_body, { a: 1 });
  });
  await ok("api: bad json is a 400", async () => {
    fakeSupabase(() => json(200, { status: 200, body: {} }));
    const r = await api(event("/api/v1", { method: "POST", qs: "p=orders", headers: { "content-type": "application/json" }, body: "{oops" }));
    assert.strictEqual(r.statusCode, 400); assert.strictEqual(JSON.parse(r.body).error.code, "bad_json");
  });
  await ok("api: root answers with the name", async () => {
    const r = await api(event("/api/v1", { qs: "p=" })); assert.strictEqual(r.statusCode, 200); assert.strictEqual(JSON.parse(r.body).name, "Revora API");
  });
  await ok("api: OPTIONS", async () => {
    const r = await api(event("/api/v1", { method: "OPTIONS", qs: "p=me" })); assert.strictEqual(r.statusCode, 204); assert(/Authorization/.test(r.headers["access-control-allow-headers"]));
  });
  await ok("api: upstream failure is a 502", async () => {
    fakeSupabase(() => json(500, null));
    const r = await api(event("/api/v1", { qs: "p=me", headers: { authorization: "Bearer rvk_t" } }));
    assert.strictEqual(r.statusCode, 502);
  });
  await ok("geo from CloudFront headers", async () => {
    const r = await api(event("/api/geo", { headers: { "cloudfront-viewer-country": "NG", "cloudfront-viewer-city": "Lagos", "cloudfront-viewer-country-region": "LA" } }));
    assert.strictEqual(r.statusCode, 200); assert.deepStrictEqual(JSON.parse(r.body), { country: "NG", city: "Lagos", region: "LA" });
    assert.strictEqual(r.headers["cache-control"], "private, max-age=3600");
  });

  console.log(process.exitCode ? "lambda tests FAILED" : `lambda tests passed (${n})`);
})();
