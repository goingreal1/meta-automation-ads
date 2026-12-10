// CloudFront Function, viewer request, for the main website (dash., ads-manager., api., docs. ... and revoracrm.app/.online).
// It does what vercel.json did: redirects, host home pages, clean URLs, and the address changes for the proxied paths.
// Which origin answers (S3 pages, the API Lambda, the MCP router Lambda, the ads Lambda) is chosen by the path patterns in template.yaml.
// Keep this file under 10,000 bytes (CloudFront limit). Tested by web-aws/test/edge.test.js against vercel.json.
function handler(event) {
  var r = event.request, h = r.headers, uri = r.uri, m;
  var host = ((h['x-rv-host'] && h['x-rv-host'].value) || (h.host && h.host.value) || '').toLowerCase().replace(/:\d+$/, '');
  var qs = '', k, v, i, parts = [];
  for (k in r.querystring) {
    v = r.querystring[k];
    if (v.multiValue) { for (i = 0; i < v.multiValue.length; i++) parts.push(k + '=' + v.multiValue[i].value); }
    else parts.push(k + (v.value === '' ? '' : '=' + v.value));
  }
  if (parts.length) qs = '?' + parts.join('&');
  function go(code, to) {
    return { statusCode: code, statusDescription: code === 308 ? 'Permanent Redirect' : code === 302 ? 'Found' : 'Temporary Redirect',
      headers: { location: { value: to }, 'cache-control': { value: 'public, max-age=0, must-revalidate' } } };
  }
  var APP = 'revoracrm.app', ONL = 'revoracrm.online';

  // ---- redirects (first match wins, like vercel.json)
  if (uri === '/v1/tiktok-oauth-callback') return go(307, '/oauth/tiktok' + qs);
  // MCP sign-in: Revora's own sign-in address, forwarded to Supabase Auth (see the oauth-authorization-server answer in the mcp router)
  if (uri === '/oauth/authorize') return go(307, 'https://oicqtpjjwmgsiluvkmpu.supabase.co/auth/v1/oauth/authorize' + qs);
  if (host === 'ads-manager.' + APP && (uri === '/' || uri === '/ads-manager')) return go(307, 'https://dash.' + APP + '/ads-manager' + qs);
  if ((host === 'dash.' + APP || host === 'hq.' + APP) && uri === '/') return go(307, '/dashboard_new' + qs);
  if (host === 'sales.' + APP && uri === '/') return go(307, 'https://sales.' + APP + '/grow' + qs);
  if (host === 'api.' + APP) {
    if (uri === '/') return go(307, 'https://api.' + APP + '/v1' + qs);
    if (uri.length > 1 && !/^\/(v1|api\/v1)(\/|$)/.test(uri)) return go(307, 'https://api.' + APP + '/v1' + qs);
  }
  if (host === 'www.outreachhq.xyz' || host === 'www.' + ONL || host === 'www.' + APP) return go(308, 'https://' + host.slice(4) + uri + qs);
  if (host === APP || host === ONL) {
    m = /^\/(dashboard_new|dashboard|login|setup-company|reset-password)(\.html)?$/.exec(uri);
    if (m) return go(307, 'https://dash.' + host + '/' + m[1] + qs);
  }
  if (host === 'revora-sites.vercel.app' || host === 'sites.' + APP) {
    if (uri === '/') return go(307, 'https://dash.' + ONL + '/' + qs);
    m = /^\/(dashboard|dashboard_new|dashboard_v2|builder|login|setup-company|reset-password|index|sales-ginaris-herbal|wordpress-meta-pixel)\.html$/.exec(uri);
    if (m) return go(307, 'https://dash.' + ONL + '/' + m[1] + '.html' + qs);
  }
  // customer pages live on the sites address; the main site only points visitors there
  m = /^\/s\/([^\/]+)(?:\/([^\/]+))?\/?$/.exec(uri);
  if (m && host !== 'sites.' + APP) {
    var keep = [];
    for (k in r.querystring) { if (k === 'slug' || k === 'page') continue; v = r.querystring[k]; keep.push(k + (v.value === '' || v.value === undefined ? '' : '=' + v.value)); }
    return go(302, 'https://sites.' + APP + '/s/' + m[1] + (m[2] ? '/' + m[2] : '') + (keep.length ? '?' + keep.join('&') : ''));
  }

  // ---- paths answered by another origin (the path patterns in template.yaml pick the origin; here only the address changes)
  if (/^\/api\/v1(\/|$)/.test(uri) || (host === 'api.' + APP && /^\/v1(\/|$)/.test(uri))) {
    r.querystring.p = { value: uri.replace(/^\/(api\/)?v1\/?/, '') };
    r.uri = '/api/v1';
    return r;
  }
  if (/^\/v1(\/|$)/.test(uri)) return { statusCode: 404, statusDescription: 'Not Found', headers: { 'content-type': { value: 'text/plain; charset=utf-8' } }, body: 'Not found' };
  if (uri === '/api/geo') return r;
  if (uri === '/mcp' || uri.indexOf('/mcp/') === 0) { h['x-rv-host'] = { value: host }; r.uri = '/mcp/_site' + uri.slice(4); return r; }
  if (uri === '/.well-known/oauth-protected-resource' || uri === '/.well-known/oauth-protected-resource/mcp') { h['x-rv-host'] = { value: host }; r.uri = '/mcp/_site/.well-known/oauth-protected-resource'; return r; }
  if (uri === '/.well-known/oauth-authorization-server' || uri === '/.well-known/oauth-authorization-server/mcp') { h['x-rv-host'] = { value: host }; r.uri = '/mcp/_site/.well-known/oauth-authorization-server'; return r; }
  if (uri === '/ads-api' || uri.indexOf('/ads-api/') === 0) { r.uri = uri.slice(8) || '/'; return r; }

  // ---- pages from S3: host home pages, then clean URLs
  m = /^([a-z-]+)\.(?:revoracrm\.app|revoracrm\.online)$/.exec(host);
  var HOME = { docs: 'help', support: 'contact', developers: 'developers', academy: 'academy', dash: 'dashboard_new', hq: 'dashboard_new' };
  if (uri === '/') {
    if (m && HOME[m[1]]) { r.uri = '/' + HOME[m[1]] + '.html'; return r; }
    if (host === 'outreachhq.xyz' || host === 'go.outreachhq.xyz') { r.uri = '/run-ads.html'; return r; }
    r.uri = '/index.html'; return r;
  }
  if (uri === '/favicon.ico') { r.uri = '/icons/favicon-32.png'; return r; }
  if (uri === '/index') return go(308, '/' + qs);
  if (/\.html$/.test(uri)) return go(308, (uri === '/index.html' ? '/' : uri.slice(0, -5)) + qs);
  if (uri.charAt(uri.length - 1) === '/') uri = uri.slice(0, -1);
  if (!/\.[A-Za-z0-9]+$/.test(uri.slice(uri.lastIndexOf('/') + 1))) uri += '.html';
  r.uri = uri;
  return r;
}
