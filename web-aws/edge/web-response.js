// CloudFront Function, viewer response, for the main website. Adds the headers vercel.json gave each path.
// Pages that Lambda or Supabase answer set their own cache headers, so only the safe-to-add headers go on those.
function handler(event) {
  var res = event.response, p = event.request.uri, hd = res.headers;
  function set(k, v) { hd[k] = { value: v }; }
  set('x-content-type-options', 'nosniff');
  set('referrer-policy', 'strict-origin-when-cross-origin');
  if (/^\/(api\/|v1|mcp|ads-api|functions\/|\.well-known\/)/.test(p)) return res;
  if (!/\.[A-Za-z0-9]+$/.test(p) || /\.html$/.test(p)) set('cache-control', 'no-cache, no-store, must-revalidate');
  if (/^\/((dashboard|dashboard_new|dashboard_v2|builder|login|setup-company|reset-password|index|ads-manager)(\.html)?)?$/.test(p)) {
    set('x-frame-options', 'SAMEORIGIN');
    set('content-security-policy', "frame-ancestors 'self'");
  }
  if (p === '/sw.js') {
    set('cache-control', 'no-cache, no-store, must-revalidate');
    set('content-type', 'application/javascript; charset=utf-8');
    set('service-worker-allowed', '/');
  }
  if (p === '/manifest.webmanifest') { set('content-type', 'application/manifest+json'); set('cache-control', 'public, max-age=3600'); }
  if (p.indexOf('/icons/') === 0) set('cache-control', 'public, max-age=86400');
  if (p.indexOf('/rv/am') === 0) set('cache-control', 'no-cache');
  else if (p.indexOf('/rv/') === 0) set('cache-control', 'public, max-age=300, stale-while-revalidate=86400');
  if (p.indexOf('/app/dashboard/') === 0) set('cache-control', 'no-cache');
  else if (p.indexOf('/app/') === 0) set('cache-control', 'public, max-age=0, must-revalidate');
  if (p.indexOf('/vendor/') === 0) set('cache-control', 'public, max-age=604800, immutable');
  return res;
}
