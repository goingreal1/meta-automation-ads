/* Ads Manager: Accounts and Pages & datasets show the Revora dashboard's OWN Settings screens (Ad accounts, Pages and datasets with the Event
   Manager and its side panels), unchanged. They run in a same-site frame opened in "view" mode (#go=settings&sec=...&embed=view), which hides the
   dashboard around the section. Nothing here re-draws those screens. */
(function () {
  const AM = window.AM, S = AM.S;
  const SEC = { accounts: "accounts", pixels: "pages" };
  const frameHtml = () => `<div class="set-frame" id="setFrame"><div class="skel" style="height:160px;margin:12px"></div></div>`;
  AM.pages.accounts = frameHtml;
  AM.pages.pixels = frameHtml;
  AM.pages.pages = () => { setTimeout(() => AM.go("pixels", true), 0); return frameHtml(); };

  async function open(page) {
    const box = document.getElementById("setFrame");
    if (!box || box.dataset.m === "1") return;
    box.dataset.m = "1";
    const dash = AM.DASH || "https://dash.revoracrm.app/dashboard_new";
    let origin = "";
    try { origin = new URL(dash).origin; } catch (_) { /* keep empty */ }
    const el = document.documentElement.getAttribute("data-theme");
    const dark = el ? el === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    let hash = "go=settings&sec=" + SEC[page] + "&embed=view&theme=" + (dark ? "dark" : "light"); // same look as Ads Manager around it
    if (location.origin !== origin) { // another address has its own login: pass a one-time code so the frame opens signed in
      try { const j = await AM.ads("auth/handoff", {}); if (j && j.token_hash) hash = "h=" + encodeURIComponent(j.token_hash) + "&" + hash; } catch (_) { /* the frame shows the dashboard sign-in */ }
    }
    if (S.page !== page || !document.body.contains(box)) return;
    const f = document.createElement("iframe");
    f.title = page === "accounts" ? "Ad accounts" : "Pages and datasets";
    f.className = "set-iframe"; f.setAttribute("allow", "clipboard-write");
    const show = () => { f.classList.add("on"); box.querySelector(".skel")?.remove(); };
    const onMsg = (e) => { if (e.origin === origin && e.data && e.data.revora === "embed" && e.data.type === "ready" && e.source === f.contentWindow) { show(); window.removeEventListener("message", onMsg); } };
    window.addEventListener("message", onMsg);
    f.addEventListener("load", () => setTimeout(show, 6000)); // the frame says "ready" itself; this is only a fallback
    f.src = dash + "#" + hash;
    box.appendChild(f);
  }
  const prev = AM.afterDraw;
  AM.afterDraw = () => { if (prev) prev(); if (SEC[S.page]) open(S.page); };
})();
