// Builds everything the AWS website needs into web-aws/build (git-ignored). Run from anywhere: node web-aws/build.js
//   build/site-lambda   the customer-site renderer (api/site.js + rv/ + adapter)
//   build/api-lambda    the public REST API and geo helper
//   build/static/web    pages for the main site (uploaded to s3://<bucket>/web/)
//   build/static/sites  the few files the sites address serves from S3 (uploaded to s3://<bucket>/sites/)
//   build/template.yaml the CloudFormation template with the CloudFront Function code filled in
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), HERE = __dirname, OUT = path.join(HERE, "build");
const rm = (p) => fs.rmSync(p, { recursive: true, force: true });
const mk = (p) => fs.mkdirSync(p, { recursive: true });
const copy = (from, to) => { mk(path.dirname(to)); fs.cpSync(from, to, { recursive: true }); };
const R = (...p) => path.join(ROOT, ...p);

rm(OUT); mk(OUT);

// ---- Lambdas
const site = path.join(OUT, "site-lambda");
copy(path.join(HERE, "lambda", "site", "index.js"), path.join(site, "index.js"));
copy(path.join(HERE, "lambda", "adapter.js"), path.join(site, "adapter.js"));
copy(R("api", "site.js"), path.join(site, "api", "site.js"));
copy(R("rv"), path.join(site, "rv"));
copy(R("run-ads.html"), path.join(site, "run-ads.html"));
fs.writeFileSync(path.join(site, ".rv-sites"), "1");   // switches api/site.js to customer-domain mode

const api = path.join(OUT, "api-lambda");
copy(path.join(HERE, "lambda", "api", "index.js"), path.join(api, "index.js"));
copy(path.join(HERE, "lambda", "adapter.js"), path.join(api, "adapter.js"));
copy(R("api", "v1.js"), path.join(api, "api", "v1.js"));
copy(R("api", "geo.js"), path.join(api, "api", "geo.js"));

// ---- static files. An allow-list: Vercel served the whole repository (SQL, notes, source); the new site serves only what pages use.
const web = path.join(OUT, "static", "web");
const rootFile = /\.(html|js|css|txt|xml|webmanifest|ico|png|jpg|svg)$/i;
for (const f of fs.readdirSync(ROOT)) if (fs.statSync(R(f)).isFile() && rootFile.test(f) && f !== "package.json") copy(R(f), path.join(web, f));
for (const d of ["app", "blog", "icons", "images", "marketing", "oauth", "openai-plugin", "rv", "vendor"]) copy(R(d), path.join(web, d));
copy(path.join(HERE, "404.html"), path.join(OUT, "static", "404.html"));   // bucket root: S3 returns it (with status 404) for any missing file

const sites = path.join(OUT, "static", "sites");
copy(R("rv"), path.join(sites, "rv"));
copy(R("icons"), path.join(sites, "icons"));
for (const f of ["run-ads.html", "terms.html", "privacy.html", "refund.html", "contact.html", "zumifa-preview.html",
  "images/landing/lp-hero-1.jpg", "images/landing/app/home.jpg", "images/brands/revora-logo-64.png", "images/brands/revora-logo-192.png",
  "images/brands/chatgpt-icon.png", "images/brands/claude-icon.png"]) copy(R(f), path.join(sites, f));

// ---- template: put the four CloudFront Function files into it
let t = fs.readFileSync(path.join(HERE, "template.yaml"), "utf8");
for (const [token, file] of [["WEB_REQUEST", "web-request.js"], ["WEB_RESPONSE", "web-response.js"], ["SITES_REQUEST", "sites-request.js"], ["SITES_RESPONSE", "sites-response.js"]]) {
  const code = fs.readFileSync(path.join(HERE, "edge", file), "utf8").replace(/\r/g, "").trimEnd().split("\n").map((l) => (l ? "          " + l : "")).join("\n");
  if (!t.includes("__" + token + "__")) throw new Error("template.yaml has no __" + token + "__");
  t = t.replace("          __" + token + "__", () => code);
}
// the path lists: every behavior has the same shape, so they are written out here instead of by hand
const ALL = "[GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE]", READ = "[GET, HEAD, OPTIONS]";
const NO_CACHE = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad";          // CloudFront's managed "CachingDisabled"
const ALL_BUT_HOST = "b689b0a8-53d0-40ab-baf2-68738e2966ac";       // managed "AllViewerExceptHostHeader": Authorization and the rest reach the origin, Host does not
function behavior(pattern, origin, o) {
  const fn = (name) => ["            - { EventType: viewer-request, FunctionARN: !GetAtt " + name + "RequestFunction.FunctionARN }", "            - { EventType: viewer-response, FunctionARN: !GetAtt " + name + "ResponseFunction.FunctionARN }"];
  return ["          - PathPattern: " + pattern, "            TargetOriginId: " + origin, "            ViewerProtocolPolicy: redirect-to-https",
    "            AllowedMethods: " + (o.methods || READ), "            Compress: " + (o.compress !== false), "            CachePolicyId: " + o.cache,
    ...(o.origin ? ["            OriginRequestPolicyId: " + o.origin] : []), "            FunctionAssociations:", ...fn(o.fns)].join("\n");
}
const proxy = (pattern, origin, methods) => behavior(pattern, origin, { methods, cache: NO_CACHE, origin: ALL_BUT_HOST, fns: "Web", compress: origin === "api" || origin === "ads" });
const webBehaviors = [
  behavior("/api/geo", "api", { cache: NO_CACHE, origin: "!Ref GeoOriginPolicy", fns: "Web" }),   // first: it needs the visitor-location headers
  proxy("/api/*", "api", ALL), proxy("/v1", "api", ALL), proxy("/v1/*", "api", ALL),
  proxy("/mcp", "mcp", ALL), proxy("/mcp/*", "mcp", ALL), proxy("/.well-known/oauth-protected-resource*", "mcp", READ), proxy("/.well-known/oauth-authorization-server*", "mcp", READ),
  proxy("/ads-api", "ads", ALL), proxy("/ads-api/*", "ads", ALL),
];
const staticPaths = ["/rv/*", "/icons/*", "/images/*", "/zumifa-preview.html", "/terms.html", "/privacy.html", "/refund.html", "/contact.html", "/run-ads.html"];
const sitesBehaviors = staticPaths.map((p) => behavior(p, "pages", { cache: "!Ref PagesCachePolicy", fns: "Sites" }));
t = t.replace("__WEB_BEHAVIORS__", () => webBehaviors.join("\n")).replace("__SITES_BEHAVIORS__", () => sitesBehaviors.join("\n"));
if (/__[A-Z_]+__/.test(t)) throw new Error("template.yaml still has an unfilled marker: " + t.match(/__[A-Z_]+__/)[0]);
fs.writeFileSync(path.join(OUT, "template.yaml"), t);

const count = (d) => { let n = 0, b = 0; (function walk(p) { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const q = path.join(p, e.name); if (e.isDirectory()) walk(q); else { n++; b += fs.statSync(q).size; } } })(d); return n + " files, " + (b / 1048576).toFixed(1) + " MB"; };
console.log("web-aws built:\n  site-lambda  ", count(site), "\n  api-lambda   ", count(api), "\n  static/web   ", count(web), "\n  static/sites ", count(sites));
