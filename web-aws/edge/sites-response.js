// CloudFront Function, viewer response, for the customer-sites address (the headers sites-app/build.js set).
function handler(event) {
  var res = event.response, p = event.request.uri, hd = res.headers;
  function set(k, v) { hd[k] = { value: v }; }
  set('x-content-type-options', 'nosniff');
  set('referrer-policy', 'strict-origin-when-cross-origin');
  if (p.indexOf('/rv/') === 0) set('cache-control', 'public, max-age=300, stale-while-revalidate=86400');
  if (p.indexOf('/icons/') === 0) set('cache-control', 'public, max-age=86400');
  if (p === '/zumifa-preview.html') set('cache-control', 'no-cache, no-store, must-revalidate');
  return res;
}
