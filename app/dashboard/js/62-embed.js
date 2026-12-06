// Revora dashboard in "embed" mode: Ads Manager's Create button shows the campaign setup (this dashboard's own screens) in a window on top of
// Ads Manager. Everything else on the page is hidden, the setup opens at once, and when the last window closes (Cancel, or after launching)
// Ads Manager is told so it can close its frame and refresh. Opened as /dashboard_new#go=new&embed=1 inside a frame on the same site.
(function () {
  // 01-core-auth-phone-screens.js sets window.bvEmbed when the address says embed=1, then calls bvEmbedStart (this file loads before sign-in finishes).
  let started = false;
  function start() {
  if (started) return; started = true;
  const st = document.createElement("style");
  st.textContent = `html.bv-embed,html.bv-embed body{background:transparent !important}
  html.bv-embed body>*:not(.bv-overlay):not(#bvBuilderOverlay):not(script):not(style):not(link){display:none !important}
  html.bv-embed .bv-overlay,html.bv-embed #bvBuilderOverlay{z-index:2147483000}`;
  document.head.appendChild(st);
  document.documentElement.classList.add("bv-embed");
  const tell = (type) => { try { parent.postMessage({ revora: "embed", type }, location.origin); } catch (_) { /* parent is on another site: nothing to tell */ } };
  let seen = false, t = null;
  const check = () => {
    const open = !!document.querySelector(".bv-overlay, #bvBuilderOverlay");
    if (open) { seen = true; return; }
    if (seen) tell("closed");
  };
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(check, 350); }).observe(document.body, { childList: true });
  // The setup is slow to appear on a cold start: Ads Manager keeps its own spinner until told.
  const wait = setInterval(() => { if (document.querySelector(".bv-overlay, #bvBuilderOverlay")) { clearInterval(wait); tell("ready"); } }, 150);
  setTimeout(() => clearInterval(wait), 30000);
  }
  window.bvEmbedStart = start;
  if (window.bvEmbed) start();
})();
