/* Ads Manager: shows the Revora dashboard's OWN Journeys and Page insights screens, unchanged.
   Those screens (app/dashboard/js/30-journeys.js, 54-page-insights.js) expect a few dashboard helpers to exist. This file supplies them
   (same behaviour as the dashboard's), loads the dashboard's own files when the screen is first opened, and hands them a box to draw in. */
(function () {
  const AM = window.AM, S = AM.S, sb = AM.sb;
  const w = window;
  w.SUPA_URL = AM.SUPA_URL; w.ANON = AM.ANON; w.supabaseClient = sb;
  w.sessionData = w.sessionData || { access_token: AM.ANON };
  const tok = () => (w.sessionData && w.sessionData.access_token) || AM.ANON;
  const refresh = async () => { try { const { data } = await sb.auth.getSession(); if (data && data.session) w.sessionData = data.session; } catch (_) { /* keep the old one */ } };

  // ---- the dashboard helpers these screens call (same behaviour as app/dashboard/js/02, 03, 18) ----
  w.escH = w.escH || ((v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  w.ago = w.ago || ((iso) => { if (!iso) return "—"; const s = Math.floor((Date.now() - new Date(iso)) / 1000); return s < 60 ? s + "s ago" : s < 3600 ? Math.floor(s / 60) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago"; });
  w.fN = w.fN || ((n) => n == null ? "—" : "₦" + Number(n).toLocaleString("en-NG", { maximumFractionDigits: 0 }));
  w.fP = w.fP || ((n) => n == null ? "—" : Number(n).toFixed(1) + "%");
  w.fK = w.fK || ((n) => n == null ? "—" : Number(n) >= 1000 ? (Number(n) / 1000).toFixed(1) + "k" : String(n));
  w.bvToast = (m) => AM.toast(String(m == null ? "" : m));
  w.bvCloseSheet = (id) => { const e = document.getElementById(id); if (e) e.remove(); };
  w.bvOpenSheet = (id, html, maxWidth = 720) => {
    w.bvCloseSheet(id);
    const ov = document.createElement("div"); ov.id = id; ov.className = "bv-overlay bv-sheet-ov";
    ov.onclick = (e) => { if (e.target === ov) { const x = ov.querySelector("[data-sheet-close]"); if (x) x.click(); } };
    ov.innerHTML = `<div class="bv-modal bv-sheet" style="max-width:${maxWidth}px">${html}</div>`;
    document.body.appendChild(ov); return ov;
  };
  const rest = async (url, opts) => { const r = await fetch(url, opts); if (!r.ok) throw new Error(await r.text()); const t = await r.text(); return t ? JSON.parse(t) : null; };
  w.sbQuery = (table, q = "") => rest(`${AM.SUPA_URL}/rest/v1/${table}${q ? "?" + q : ""}`, { headers: { apikey: AM.ANON, Authorization: "Bearer " + tok(), "Content-Type": "application/json" } });
  w.sbRpc = (fn, args = {}) => rest(`${AM.SUPA_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: AM.ANON, Authorization: "Bearer " + tok(), "Content-Type": "application/json" }, body: JSON.stringify(args) });
  w.sbFn = async (name, body = null) => {
    try {
      if (body && typeof body === "object" && !body.ad_account_id) { const m = AM.accounts.find((a) => a.p === "meta"); if (m) body.ad_account_id = m.id; }
      const r = await fetch(`${AM.SUPA_URL}/functions/v1/${name}`, { method: "POST", headers: { Authorization: "Bearer " + tok(), "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      return await r.json();
    } catch (e) { return { error: e.message }; }
  };
  // "go to the Websites / Catalog tab" style links inside those screens: Journeys and Page insights are here, everything else is in Revora.
  w.bvGoToTab = (tab) => { if (tab === "journeys" || tab === "insights") AM.go(tab); else window.open(AM.DASH + "#" + tab, "_blank", "noopener"); };
  Object.defineProperty(w, "activeTab", { get: () => S.page, configurable: true });
  w.render = () => mount(S.page);

  // ---- loading the dashboard's own files, once ----
  const loaded = {};
  const load = (src) => loaded[src] || (loaded[src] = new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error("Could not load " + src)); }; document.head.appendChild(s); }));
  const css = (href) => { if (document.querySelector(`link[href="${href}"]`)) return; const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); };
  const SCREENS = {
    journeys: ["/app/dashboard/js/30-journeys.js", () => w.renderJourneys],
    insights: ["/app/dashboard/js/54-page-insights.js", () => w.renderInsights],
    // The dashboard's own "Ad kill rules" panel (Settings > Automation): it draws itself into a box called killRulesPanel.
    rules: ["/app/dashboard/js/09-live-ad-edits-settings-tools.js", () => (host) => { host.innerHTML = '<div class="panel" id="killRulesPanel"></div>'; return w.bvRenderKillRules(); }],
  };

  async function mount(page) {
    const def = SCREENS[page], host = document.getElementById("dashHost");
    if (!def || !host) return;
    try {
      css("/app/dashboard/css/07-ui-kit.css");
      await refresh();
      w.myProfile = w.myProfile || await sb.from("profiles").select("company_id,role,display_name").maybeSingle().then((r) => r.data).catch(() => null);
      await load(def[0]);
      const fn = def[1]();
      if (typeof fn !== "function") throw new Error("That screen did not start.");
      if (S.page === page) await fn(host);
    } catch (e) { host.innerHTML = `<section class="card" style="padding:24px"><h2 class="h3">Could not open this screen</h2><p class="hint" style="margin:6px 0 0">${AM.esc(e.message || e)}</p></section>`; }
  }
  const box = () => `<div id="dashHost" class="dash-host"><div class="skel" style="height:140px"></div></div>`;
  AM.pages.journeys = box; AM.pages.insights = box; AM.pages.rules = box;
  const prevAfter = AM.afterDraw;
  let last = null;
  AM.afterDraw = () => { if (prevAfter) prevAfter(); const h = document.getElementById("dashHost"); if (h && h.dataset.m !== "1") { h.dataset.m = "1"; mount(S.page); } else if (!h) last = null; };
  setInterval(refresh, 4 * 60 * 1000);
})();
