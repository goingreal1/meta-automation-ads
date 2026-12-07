// Asks the live Vercel site and the new AWS site the same questions and lists every difference.
// Read-only: it only does GET requests. The AWS side is reached through its test address (…cloudfront.net) with the domain
// you would normally type in the x-rv-host header, so no real domain has to point at AWS yet.
//   node web-aws/compare.js --web dxxxx.cloudfront.net --sites dyyyy.cloudfront.net [--slug my-site] [--page home]
// Exit code 1 if anything differs. In GitHub Actions the table also goes to the job summary.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith("--") ? a.concat([[x.slice(2), all[i + 1]]]) : a), []));
if (!args.web || !args.sites) { console.error("usage: node web-aws/compare.js --web <cloudfront domain> --sites <cloudfront domain> [--slug <site> --page <page>]"); process.exit(2); }
const ROOT = path.join(__dirname, "..");
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));

const HOSTS = ["revoracrm.app", "dash.revoracrm.app", "ads-manager.revoracrm.app", "docs.revoracrm.app", "academy.revoracrm.app", "developers.revoracrm.app", "support.revoracrm.app", "hq.revoracrm.app", "api.revoracrm.app", "revoracrm.online", "dash.revoracrm.online", "docs.revoracrm.online"];
const PAGES = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html")).map((f) => "/" + f.slice(0, -5));
const literal = [...vercel.rewrites, ...vercel.redirects].map((r) => r.source).filter((s) => !/[:(*]/.test(s));
const FILES = ["/sw.js", "/manifest.webmanifest", "/robots.txt", "/sitemap.xml", "/favicon.ico", "/icons/favicon-32.png", "/rv/form.js", "/rv/am-core.js", "/vendor/", "/app/dashboard/js/00-core.js", "/does-not-exist", "/pricing.html", "/index.html", "/api/v1?p=", "/v1", "/v1/me", "/api/geo", "/mcp", "/.well-known/oauth-protected-resource", "/s/some-site"];
const PATHS = [...new Set(["/", ...PAGES, ...literal, ...FILES])];

const norm = (loc, host) => (loc || "").replace(new RegExp("^https?://" + host.replace(/\./g, "\\."), "i"), "");
async function ask(url, headers) {
  try {
    const r = await fetch(url, { redirect: "manual", headers: Object.assign({ "user-agent": "revora-compare" }, headers) });
    const buf = Buffer.from(await r.arrayBuffer());
    return { status: r.status, type: (r.headers.get("content-type") || "").split(";")[0], loc: r.headers.get("location") || "", cache: r.headers.get("cache-control") || "", frame: r.headers.get("x-frame-options") || "", hash: crypto.createHash("sha1").update(buf).digest("hex").slice(0, 10), size: buf.length };
  } catch (e) { return { status: 0, type: "error: " + e.message, loc: "", cache: "", frame: "", hash: "", size: 0 }; }
}
const DYNAMIC = /^\/(api\/geo|mcp|\.well-known|s\/|v1)/;
// "Revalidate every time" can be written several ways (max-age=0, no-cache, no-store). Treat those as the same.
const cacheClass = (c) => (/no-store|no-cache|max-age=0/.test(c) ? "revalidate" : c);
const jsType = (t) => t.replace("application/javascript", "text/javascript");
async function compare(host, p, awsDomain) {
  const a = await ask("https://" + host + p), b = await ask("https://" + awsDomain + p, { "x-rv-host": host });
  const diffs = [], notes = [];
  if (a.status !== b.status) diffs.push(`status ${a.status} vs ${b.status}`);
  if (norm(a.loc, host) !== norm(b.loc, host)) diffs.push(`location ${a.loc || "-"} vs ${b.loc || "-"}`);
  const plainAnswer = a.status >= 300 || b.status >= 300;   // redirect and error pages: their content type is not meaningful
  if (!plainAnswer && jsType(a.type) !== jsType(b.type)) diffs.push(`type ${a.type} vs ${b.type}`);
  if (a.status < 300 && !DYNAMIC.test(p) && cacheClass(a.cache) !== cacheClass(b.cache)) diffs.push(`cache-control "${a.cache}" vs "${b.cache}"`);
  if (a.frame !== b.frame) (a.frame === "" ? notes : diffs).push(`x-frame-options "${a.frame}" vs "${b.frame}"`);   // AWS adding the header is a safety gain, not a risk
  if (a.status === 200 && b.status === 200 && !DYNAMIC.test(p) && a.hash !== b.hash) diffs.push(`body differs (${a.size} vs ${b.size} bytes)`);
  return { diffs, notes };
}

(async () => {
  const rows = [], infos = []; let total = 0;
  const queue = [];
  for (const h of HOSTS) for (const p of PATHS) queue.push([h, p, args.web]);
  for (const p of ["/rv/form.js", "/icons/favicon-32.png", "/terms.html", "/privacy.html", "/does-not-exist"]) queue.push(["sites.revoracrm.app", p, args.sites]);
  if (args.slug) for (const p of ["/s/" + args.slug + (args.page ? "/" + args.page : "")]) queue.push(["sites.revoracrm.app", p, args.sites]);
  for (let i = 0; i < queue.length; i += 8) {
    await Promise.all(queue.slice(i, i + 8).map(async ([h, p, d]) => { total++; const { diffs, notes } = await compare(h, p, d); if (diffs.length) rows.push(`| ${h} | ${p} | ${diffs.join("; ").replace(/\|/g, "/")} |`); else if (notes.length) infos.push(`${h}${p}`); }));
  }
  const md = `### Vercel vs AWS: ${total} requests, ${rows.length} differences\n\n` + (rows.length ? "| Host | Path | Difference |\n|---|---|---|\n" + rows.sort().join("\n") : "No differences.") + `\n\n${infos.length} more pages only differ because AWS adds the anti-framing header (x-frame-options) that Vercel left off clean addresses.\n`;
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  process.exit(rows.length ? 1 : 0);
})();
