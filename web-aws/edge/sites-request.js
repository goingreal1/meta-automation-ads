// CloudFront Function, viewer request, for the customer-sites address (sites.revoracrm.app and customer domains).
// The renderer needs the domain the visitor typed. A customer domain on Cloudflare sends it as x-rv-host; otherwise it is the Host header.
// Pages come from the site Lambda; /rv, /icons, /images and a few landing files come from S3 (the path patterns in template.yaml pick which).
function handler(event) {
  var r = event.request, h = r.headers;
  var host = ((h['x-rv-host'] && h['x-rv-host'].value) || (h.host && h.host.value) || '').toLowerCase().replace(/:\d+$/, '');
  h['x-rv-host'] = { value: host };
  return r;
}
