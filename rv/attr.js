// Remembers which ad / page brought a visitor (utm_*, fbclid, first landing page), so a sign-up can be tied to the ad that earned it.
// Loaded on the landing pages, login and setup-company. Nothing personal is stored, and nothing is sent anywhere from here.
(function () {
  var KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "rv_page"], LS = "rv_attr";
  function read() { try { return JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) { return null; } }
  var q = new URLSearchParams(location.search), cur = read() || {}, add = {}, any = false;
  KEYS.forEach(function (k) { var v = q.get(k); if (v) { add[k] = String(v).slice(0, 200); any = true; } });
  var now = new Date().toISOString();
  if (!cur.first_at) { cur.first_at = now; cur.landing = location.pathname.replace(/^\//, "") || "home"; cur.referrer = String(document.referrer || "").slice(0, 200); if (any) cur.first = add; }
  if (any) cur.last = Object.assign({ at: now }, add);
  try { localStorage.setItem(LS, JSON.stringify(cur)); } catch (e) {}
  // The recorder's visitor id travels with the sign-up, so the new account can be matched to its recording.
  window.rvAttr = function () {
    var r = read() || cur, o = Object.assign({}, r);
    try { var v = localStorage.getItem("rv_vid"); if (v) o.vid = String(v).slice(0, 64); } catch (e) {}
    return o;
  };
  // Meta Pixel (only where the page sets REVORA_PIXEL_ID)
  var id = window.REVORA_PIXEL_ID;
  if (id && !window.fbq) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", id); fbq("track", "PageView");
  }
  // Sign-up buttons carry the ad details to the sign-up page and tell Meta a lead clicked.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-cta]"); if (!a) return;
    try {
      var u = new URL(a.getAttribute("href"), location.href), r = window.rvAttr(), src = r.last || r.first || {};
      KEYS.forEach(function (k) { if (src[k] && !u.searchParams.get(k)) u.searchParams.set(k, src[k]); });
      u.searchParams.set("rv_page", r.landing || "home");
      a.setAttribute("href", u.pathname + u.search);
    } catch (_) {}
    if (window.fbq) fbq("track", "Lead", { content_name: a.getAttribute("data-cta") });
  }, true);
})();
