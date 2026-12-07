// Runs the Vercel-style handlers (api/site.js, api/v1.js, api/geo.js) unchanged on a Lambda Function URL.
// They expect req.url / req.headers / req.query / req.body and res.setHeader / res.status().json() / res.end().
"use strict";

function parseQuery(raw) {
  const q = {};
  for (const [k, v] of new URLSearchParams(raw || "")) q[k] = k in q ? [].concat(q[k], v) : v;
  return q;
}

function parseBody(buf, type) {
  if (!buf.length) return undefined;
  const text = buf.toString("utf8");
  if (/json/i.test(type)) { try { return JSON.parse(text); } catch (_) { return text; } }
  if (/x-www-form-urlencoded/i.test(type)) return parseQuery(text);
  return text;
}

exports.wrap = function wrap(handler) {
  return async function (event) {
    const headers = {};
    for (const [k, v] of Object.entries(event.headers || {})) headers[k.toLowerCase()] = v;
    if (event.cookies && event.cookies.length) headers.cookie = event.cookies.join("; ");
    // CloudFront reaches the Lambda under the Lambda's own host name; the domain the visitor typed arrives as x-rv-host.
    if (headers["x-rv-host"]) headers.host = headers["x-rv-host"];

    const raw = event.rawQueryString || "";
    const method = (event.requestContext && event.requestContext.http && event.requestContext.http.method) || "GET";
    const body = event.body ? Buffer.from(event.body, event.isBase64Encoded ? "base64" : "utf8") : Buffer.alloc(0);
    const req = { method, url: (event.rawPath || "/") + (raw ? "?" + raw : ""), headers, query: parseQuery(raw), body: parseBody(body, headers["content-type"] || "") };

    let done, ended = false;
    const finished = new Promise((r) => { done = r; });
    const out = { statusCode: 200, headers: {} };
    const res = {
      get statusCode() { return out.statusCode; },
      set statusCode(v) { out.statusCode = v; },
      setHeader(k, v) { out.headers[String(k).toLowerCase()] = Array.isArray(v) ? v : String(v); return res; },
      getHeader(k) { return out.headers[String(k).toLowerCase()]; },
      removeHeader(k) { delete out.headers[String(k).toLowerCase()]; },
      writeHead(code, h) { out.statusCode = code; for (const [k, v] of Object.entries(h || {})) res.setHeader(k, v); return res; },
      status(code) { out.statusCode = code; return res; },
      json(o) { if (!res.getHeader("content-type")) res.setHeader("content-type", "application/json; charset=utf-8"); return res.end(JSON.stringify(o)); },
      send(b) { return res.end(b); },
      end(b) { if (ended) return res; ended = true; out.body = b === undefined || b === null ? "" : b; done(); return res; },
    };

    await handler(req, res);
    if (!ended) res.end();
    await finished;

    const cookies = [].concat(out.headers["set-cookie"] || []);
    delete out.headers["set-cookie"];
    const isBuf = Buffer.isBuffer(out.body);
    const result = { statusCode: out.statusCode, headers: out.headers, body: isBuf ? out.body.toString("base64") : String(out.body), isBase64Encoded: isBuf };
    if (cookies.length) result.cookies = cookies;
    return result;
  };
};
