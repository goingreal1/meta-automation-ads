// Customer websites on AWS: /s/<site>/<page> and customer domains. Runs api/site.js (the same renderer Vercel ran) behind CloudFront.
// The build copies api/site.js and rv/ next to this file and adds the ".rv-sites" marker, which switches on custom-domain handling.
"use strict";
const fs = require("fs");
const path = require("path");
const { wrap } = require("./adapter");
const render = wrap(require("./api/site.js"));

// outreachhq.xyz shows the Revora ads landing page at its root (sites-app/build.js did the same with a route).
const LANDING_HOSTS = new Set(["outreachhq.xyz", "go.outreachhq.xyz"]);
let landing = null;

exports.handler = async (event) => {
  const h = event.headers || {};
  const host = String(h["x-rv-host"] || h.host || "").toLowerCase().replace(/:\d+$/, "");
  if (LANDING_HOSTS.has(host) && (event.rawPath || "/") === "/") {
    landing = landing || fs.readFileSync(path.join(__dirname, "run-ads.html"), "utf8");
    return { statusCode: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=60" }, body: landing };
  }
  return render(event);
};
