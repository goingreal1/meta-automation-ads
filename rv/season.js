// Seasonal logo: during a holiday season the Revora logo (header image, tab icon, home-screen icon) gets its festive version, and goes back by itself afterwards.
// Dates are month-day in Lagos time (UTC+1), inclusive, and may wrap the new year. Add a line to SEASONS for another season (needs revora-logo-<name>-<size>.png and icons/<name>/).
(function () {
  var SEASONS = [{ name: "xmas", from: "12-01", to: "01-02" }];
  var wat = new Date(Date.now() + 3600000).toISOString().slice(5, 10), s = null;
  for (var i = 0; i < SEASONS.length && !s; i++) { var x = SEASONS[i]; if (x.from <= x.to ? (wat >= x.from && wat <= x.to) : (wat >= x.from || wat <= x.to)) s = x; }
  if (!s) return;
  function swapImg(img) { var u = img.getAttribute("src") || ""; var m = u.match(/^(.*\/images\/brands\/)revora-logo-(\d+\.png.*)$/); if (m) img.setAttribute("src", m[1] + "revora-logo-" + s.name + "-" + m[2]); }
  function run() {
    document.querySelectorAll('img[src*="/images/brands/revora-logo-"]').forEach(swapImg);
    document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]').forEach(function (l) {
      var h = l.getAttribute("href") || "";
      if (/\/icons\/(favicon-32|apple-touch-icon|icon-192|icon-512)\.png/.test(h)) l.setAttribute("href", h.replace("/icons/", "/icons/" + s.name + "/"));
      else if (/revora-logo-32\.png/.test(h)) l.setAttribute("href", h.replace("revora-logo-32", "revora-logo-" + s.name + "-32"));
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  // logos added later (the dashboard draws parts of itself after load)
  try { new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.matches && n.matches('img[src*="/images/brands/revora-logo-"]')) swapImg(n); if (n.querySelectorAll) n.querySelectorAll('img[src*="/images/brands/revora-logo-"]').forEach(swapImg); } }); }); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();
