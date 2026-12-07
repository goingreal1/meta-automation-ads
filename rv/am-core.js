/* Revora Ads Manager (ads-manager.revoracrm.app): sign-in, account list, shell (menu and top bar), small helpers.
   Pages live in am-pages.js, the home page in am-landing.js.
   Sign-in: this site has its own web address, so it keeps its own session. Two ways in:
     1) the normal Revora login page on this same address (/login?next=ads-manager)
     2) "Ads Manager" inside the Revora dashboard, which hands over a one-time code in the address (#h=...)
        that is swapped here for this site's OWN session (see /auth/handoff in the revora-ads Lambda). */
(function () {
  const SUPA_URL = "https://oicqtpjjwmgsiluvkmpu.supabase.co";
  const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pY3F0cGpqd21nc2lsdXZrbXB1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ5NDQyOTUsImV4cCI6MjExMDUyMDI5NX0.2Psx3_IHVSTL0wY0G6Y8M7IjNCtQi2RDKM0GG4WtMto";
  const DASH = "https://dash.revoracrm.app/dashboard_new";
  const sb = window.supabase.createClient(SUPA_URL, ANON, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const RANGES = [["today", "Today"], ["yesterday", "Yesterday"], ["last3", "Last 3 days"], ["last7", "Last 7 days"], ["last30", "Last 30 days"], ["lifetime", "Lifetime"]];
  const SYMBOL = { NGN: "₦", USD: "$", EUR: "€", GBP: "£", GHS: "GH₵", KES: "KSh ", ZAR: "R", CAD: "CA$", AUD: "A$" };
  const CUR_NAME = { NGN: "Naira", USD: "US dollar", EUR: "Euro", GBP: "Pound", GHS: "Cedi", KES: "Shilling", ZAR: "Rand", CAD: "Canadian dollar", AUD: "Australian dollar" };

  const NAV = [["overview", "home", "Overview", "Home"], ["campaigns", "camp", "Campaigns", "Campaigns"], ["accounts", "acc", "Accounts", "Accounts"], ["creative", "img", "Creative", "Creative"], ["pixels", "pix", "Pages & datasets", "Datasets"], ["journeys", "path", "Journeys", "Journeys"], ["insights", "bars", "Page insights", "Insights"], ["rules", "stop", "Auto-pause rules", "Rules"], ["integrations", "plug", "Integrations", "Apps"], ["testing", "test", "Testing", "Testing"]];
  const TITLES = Object.fromEntries(NAV.map((n) => [n[0], n[2]]));
  const ICONS = {
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    camp: '<path d="M4 4h16v4H4zM4 12h16v4H4zM4 20h10"/>',
    acc: '<path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6"/>',
    pix: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
    page: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>',
    plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
    test: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/><path d="M7.5 15h9"/>',
    img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
    path: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H14a3 3 0 0 1 0 6H10a3 3 0 0 0 0 6h5.5"/>',
    bars: '<path d="M5 21V10M12 21V4M19 21v-7"/>',
    stop: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    check: '<path d="M5 12l5 5 9-10"/>', warn: '<path d="M12 8v5M12 17h.01"/>', chev: '<path d="M6 9l6 6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  };
  const ic = (k, c = "") => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ""}</svg>`;

  const S = { page: "overview", acct: null, range: "last7", level: "Campaigns", preset: "All metrics", metric: "spend", menu: false, userMenu: false, detail: null, sel: new Set() };
  try { const p = localStorage.getItem("am_page"); if (p && TITLES[p]) S.page = p; const r = localStorage.getItem("am_range"); if (r && RANGES.some((x) => x[0] === r)) S.range = r; } catch (_) { /* private mode */ }

  const AM = { sb, SUPA_URL, ANON, DASH, S, RANGES, ic, esc, $, pages: {}, accounts: [], user: null, clickHandlers: [], changeHandlers: [] };
  window.AM = AM;


  // Platform logos (marks on their brand colours), used in the account picker.
  const LOGO = {
    meta: ["#1877f2", '<path fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M12 12c1.5-2.3 2.9-4 4.7-4 2 0 3.3 1.8 3.3 4s-1.3 4-3.3 4c-1.8 0-3.2-1.7-4.7-4zm0 0c-1.5-2.3-2.9-4-4.7-4C5.3 8 4 9.8 4 12s1.3 4 3.3 4c1.8 0 3.2-1.7 4.7-4z"/>'],
    tt: ["#000", '<path fill="#25f4ee" d="M16.1 3.4h-2.8v12.3a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V10a5.3 5.3 0 1 0 4.5 5.3V9a6.6 6.6 0 0 0 3.8 1.2V7.4a3.9 3.9 0 0 1-3.8-4z" transform="translate(-.7 .6)"/><path fill="#fe2c55" d="M16.1 3.4h-2.8v12.3a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V10a5.3 5.3 0 1 0 4.5 5.3V9a6.6 6.6 0 0 0 3.8 1.2V7.4a3.9 3.9 0 0 1-3.8-4z" transform="translate(.7 -.6)"/><path fill="#fff" d="M16.1 3.4h-2.8v12.3a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V10a5.3 5.3 0 1 0 4.5 5.3V9a6.6 6.6 0 0 0 3.8 1.2V7.4a3.9 3.9 0 0 1-3.8-4z"/>'],
    snap: ["#fffc00", '<path fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round" d="M12 3.6c-2.5 0-4.2 1.9-4.2 4.4v2c-.6.3-1.3.4-1.9.4.4.9 1.3 1.3 2.1 1.5-.5 1.5-1.5 2.3-2.9 2.6.8.5 1.8.5 2.6.7.3.5.6 1.1 1.2 1.1.8 0 1.4-.7 3.1-.7s2.3.7 3.1.7c.6 0 .9-.6 1.2-1.1.8-.2 1.8-.2 2.6-.7-1.4-.3-2.4-1.1-2.9-2.6.8-.2 1.7-.6 2.1-1.5-.6 0-1.3-.1-1.9-.4V8c0-2.5-1.7-4.4-4.2-4.4z"/>'],
  };
  AM.logo = (p, px) => { const l = LOGO[p] || LOGO.meta, n = px || 28; return `<span class="lg" style="width:${n}px;height:${n}px;border-radius:${Math.round(n * 0.3)}px;background:${l[0]}" aria-hidden="true"><svg viewBox="0 0 24 24" width="${Math.round(n * 0.74)}" height="${Math.round(n * 0.74)}">${l[1]}</svg></span>`; };

  // ---------- money and numbers ----------
  AM.currencyInfo = (code) => { const c = String(code || "NGN").toUpperCase(); return { code: c, cur: SYMBOL[c] || c + " ", curName: CUR_NAME[c] || c, dec: c === "NGN" || c === "KES" ? 0 : 2 }; };
  AM.money = (v, a, dec) => { a = a || AM.acct(); const d = dec ?? a.dec; return a.cur + (+v || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); };
  AM.num = (v) => (+v || 0).toLocaleString("en-US");
  AM.acct = () => AM.accounts.find((a) => a.key === S.acct) || AM.accounts[0] || null;
  AM.toast = (m) => { const t = $("#toast"); if (!t) return; t.textContent = m; t.style.display = "block"; clearTimeout(AM._tt); AM._tt = setTimeout(() => { t.style.display = "none"; }, Math.min(12000, Math.max(3800, String(m).length * 70))); };

  // ---------- calls ----------
  AM.token = async () => (await sb.auth.getSession()).data.session?.access_token || "";
  // Meta data and actions: the same "ads-manager" function the dashboard uses.
  AM.meta = async (body) => {
    const r = await fetch(SUPA_URL + "/functions/v1/ads-manager", { method: "POST", headers: { Authorization: "Bearer " + (await AM.token()), apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false || j.error) throw new Error(j.error || "Something went wrong (" + r.status + ").");
    return j;
  };
  // Snapchat, TikTok and sign-in hand-over: the revora-ads Lambda (/ads-api/ on this address).
  AM.ads = async (route, body) => {
    const base = window.REVORA_ADS_URL || "/ads-api/";
    const r = await fetch(base + String(route).replace(/^\//, ""), { method: "POST", headers: { Authorization: "Bearer " + (await AM.token()), "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Something went wrong (" + r.status + ").");
    return j;
  };

  // ---------- accounts (Meta from ad_accounts, Snapchat from platform_connections) ----------
  async function loadAccounts() {
    const [m, sn, tk] = await Promise.all([
      sb.from("ad_accounts").select("id,nickname,status,meta_ad_account_id,fb_page_name,fb_page_id,ig_username,billing_mode,meta_pixel_id").eq("status", "active").order("nickname"),
      sb.from("platform_connections").select("id,platform,status,external_user_name,ad_accounts,profiles,default_ad_account_id,default_profile_id,default_pixel_id,capi_mode,capi_last_event_at,capi_sent_count").eq("platform", "snapchat").eq("status", "active"),
      sb.from("platform_connections").select("id,platform,status,external_user_name,ad_accounts,profiles,default_ad_account_id,default_profile_id,default_pixel_id,last_synced_at").eq("platform", "tiktok").in("status", ["active", "error"]), // a login that hit a hiccup stays listed; opening Ads Manager retries it (rv/am-pages2.js)
    ]);
    const out = [];
    for (const x of m.data || []) out.push({ key: "m:" + x.id, p: "meta", letter: "f", plat: "Meta", id: x.id, name: x.nickname || x.meta_ad_account_id || "Meta ad account", ...AM.currencyInfo("NGN"), raw: x });
    for (const c of sn.data || []) for (const a of c.ad_accounts || []) {
      if (a.status && String(a.status).toUpperCase() !== "ACTIVE") continue;
      out.push({ key: "s:" + a.id, p: "snap", letter: "S", plat: "Snapchat", id: a.id, conn: c.id, name: a.name || "Snapchat ad account", ...AM.currencyInfo(a.currency || "USD"), raw: a, connection: c });
    }
    for (const c of tk.data || []) for (const a of c.ad_accounts || []) {
      if (a.status && String(a.status).toUpperCase() !== "ACTIVE") continue;
      out.push({ key: "t:" + a.id, p: "tt", letter: "T", plat: "TikTok", id: a.id, conn: c.id, name: a.name || "TikTok ad account", ...AM.currencyInfo(a.currency || "NGN"), raw: a, connection: c });
    }
    // The same ad account can sit on two logins (an older and a newer connection): show it once, keeping the one that has its pixels and profile read.
    const best = new Map();
    for (const a of out) { const o = best.get(a.key); if (!o || (!(o.raw.pixels || []).length && (a.raw.pixels || []).length)) best.set(a.key, a); }
    for (let i = out.length - 1; i >= 0; i--) if (best.get(out[i].key) !== out[i]) out.splice(i, 1);
    const before = JSON.stringify(AM.accounts);
    AM.accounts = out;
    AM.connections = { snap: sn.data || [], tt: tk.data || [] };
    pickAcct();
    saveAccounts();
    return before !== JSON.stringify(out); // true when something differs from what was on screen
  }
  function pickAcct() {
    try { const k = localStorage.getItem("am_acct"); if (k && AM.accounts.some((a) => a.key === k)) S.acct = k; } catch (_) { /* ignore */ }
    if (!AM.accounts.some((a) => a.key === S.acct)) S.acct = AM.accounts[0]?.key || null;
  }
  // The ad account list is kept on this device (per person), so reloading opens at once and the database is asked behind the scenes.
  const ACK = () => "am_accts|" + (AM.user ? AM.user.id : "");
  function saveAccounts() { try { localStorage.setItem(ACK(), JSON.stringify({ at: Date.now(), a: AM.accounts, c: AM.connections })); } catch (_) { /* no storage */ } }
  function savedAccounts() {
    try { const h = JSON.parse(localStorage.getItem(ACK())); if (h && Array.isArray(h.a) && h.a.length && h.c) { AM.accounts = h.a; AM.connections = h.c; pickAcct(); return true; } } catch (_) { /* nothing saved */ }
    return false;
  }
  AM.loadAccounts = loadAccounts;
  // How many unfinished campaigns this person has (shown on the Drafts button). Quiet on any error: the button still works.
  AM.loadDrafts = async () => { try { const r = await sb.from("campaign_drafts").select("id", { count: "exact", head: true }); if (!r.error && typeof r.count === "number" && r.count !== AM.drafts) { AM.drafts = r.count; if (AM.view === "app") drawTop(); } } catch (_) { /* no count */ } };

  // ---------- shell ----------
  function drawNav() {
    const wide = window.innerWidth > 860;
    $("#nav").innerHTML = `<div class="brand"><img src="/images/brands/revora-logo-64.png" alt="" width="28" height="28">Ads Manager</div><small>Manage</small>` +
      NAV.map((n) => `<button class="it${S.page === n[0] ? " on" : ""}" data-p="${n[0]}">${ic(n[1])}<span class="lbl">${wide ? n[2] : n[3]}</span></button>`).join("") +
      `<div class="grow"></div><a class="ext" href="${DASH}" data-dash="1">${ic("set")}Revora dashboard</a>`;
  }
  // Today / 7 days / 30 days / Lifetime as one switch (Campaigns). An older saved choice (Yesterday, Last 3 days) still shows, as its own active segment.
  function rangeSeg() {
    const base = [["today", "Today"], ["last7", "7 days"], ["last30", "30 days"], ["lifetime", "Lifetime"]];
    if (!base.some((x) => x[0] === S.range)) base.splice(1, 0, [S.range, (RANGES.find((r) => r[0] === S.range) || [0, S.range])[1]]);
    return `<div class="seg6" role="group" aria-label="Date range">${base.map((r) => `<button type="button" class="${r[0] === S.range ? "on" : ""}" data-rng="${r[0]}" aria-pressed="${r[0] === S.range}">${r[1]}</button>`).join("")}</div>`;
  }
  function drawTop() {
    const a = AM.acct();
    const metas = AM.accounts.filter((x) => x.p === "meta"), snaps = AM.accounts.filter((x) => x.p === "snap"), tts = AM.accounts.filter((x) => x.p === "tt");
    const item = (x) => `<button data-a="${esc(x.key)}" class="${x.key === S.acct ? "sel" : ""}">${AM.logo(x.p, 30)}<span class="nm"><b>${esc(x.name)}</b><span>${esc(x.cur.trim())} ${esc(x.curName)}</span></span></button>`;
    const initial = esc((AM.user?.name || AM.user?.email || "R").trim().charAt(0).toUpperCase());
    $("#top").innerHTML = `<h1>${esc(TITLES[S.page])}</h1>
    <div class="acct"><button id="acctBtn" aria-haspopup="listbox" aria-expanded="${S.menu}">${a ? `${AM.logo(a.p, 30)}<span class="nm"><b>${esc(a.name)}</b><span>${esc(a.plat)} · ${esc(a.curName)} (${esc(a.cur.trim())})</span></span>` : `<span class="nm"><b>No ad account yet</b><span>Connect one in the Revora dashboard</span></span>`}${ic("chev")}</button>
     ${S.menu ? `<div class="menu" role="listbox">
      ${metas.length ? `<h6>Meta</h6>${metas.map(item).join("")}` : ""}
      ${snaps.length ? `<h6>Snapchat</h6>${snaps.map(item).join("")}` : ""}
      <h6>TikTok</h6>${tts.length ? tts.map(item).join("") : `<button class="dis" disabled>${AM.logo("tt", 30)}<span class="nm"><b>Not connected</b><span>Connect TikTok in the Revora dashboard</span></span></button>`}
      <h6>Link another</h6><a class="menu-link" href="${DASH}" data-dash="1">${ic("plus")}<span class="nm"><b>Link an ad account</b><span>Opens the Revora dashboard, Settings</span></span></a></div>` : ""}</div>
    <span class="sp"></span>
    ${S.page === "campaigns" ? rangeSeg() : `<select class="sel-s" id="rng" aria-label="Date range">${RANGES.map((r) => `<option value="${r[0]}"${r[0] === S.range ? " selected" : ""}>${r[1]}</option>`).join("")}</select>`}
    <button type="button" class="btn drafts" data-drafts title="Continue a campaign you started">Drafts${AM.drafts ? `<span class="cnt">${AM.drafts}</span>` : ""}</button>
    <button type="button" class="btn pri" data-create title="Set up a new campaign">${ic("plus")}<span class="hide-m">Create</span></button>
    <div class="acct" style="position:relative"><button class="avatar" id="userBtn" aria-label="Your account" aria-haspopup="menu" style="border:0">${initial}</button>
     ${S.userMenu ? `<div class="menu" style="left:auto;right:0;width:240px"><h6>${esc(AM.user?.email || "")}</h6><a class="menu-link" href="${DASH}" data-dash="1"><span class="nm"><b>Revora dashboard</b></span></a><button data-signout><span class="nm"><b>Sign out</b></span></button></div>` : ""}</div>`;
  }
  AM.draw = function draw() {
    if (AM.view !== "app") return;
    drawNav(); drawTop();
    const fn = AM.pages[S.page];
    $("#page").dataset.pg = S.page;
    $("#page").innerHTML = fn ? fn() : `<p class="hint">Coming up.</p>`;
    if (AM.afterDraw) AM.afterDraw();
  };
  const setRoute = (path, replace) => { const h = "#/" + path; if (location.hash === h) return; try { history[replace ? "replaceState" : "pushState"](null, "", location.pathname + location.search + h); } catch (_) { location.hash = h; } };
  AM.go = (p, fromRoute) => { S.page = p; S.detail = null; S.sel.clear(); try { localStorage.setItem("am_page", p); } catch (_) { /* ignore */ } if (!fromRoute) setRoute(p); window.scrollTo(0, 0); AM.draw(); if (AM.onPage) AM.onPage(p); };
  // Reads the address: which screen, and whether Create is open. Runs at start, on Back/Forward and on a pasted link.
  AM.route = () => {
    const parts = location.hash.replace(/^#[/]?/, "").split("/").filter(Boolean);
    if (parts[0] === "pages") parts[0] = "pixels"; // Pages and datasets are one screen now
    const page = TITLES[parts[0]] ? parts[0] : null;
    if (page && page !== S.page) AM.go(page, true);
    else if (page) { /* same screen */ }
    const frame = document.getElementById("createFrame");
    if (page && parts[1] === "new") { if (!frame && AM.view === "app") AM.create(true); }
    else if (frame) frame.remove();
  };
  window.addEventListener("popstate", () => { if (AM.view === "app") AM.route(); });
  window.addEventListener("hashchange", () => { if (AM.view === "app") AM.route(); });

  // Open the Revora dashboard in THIS tab, already signed in. On dash.revoracrm.app the login is shared, so nothing is needed; on any other address a
  // one-time code (#h=) is swapped for a session there. If the code cannot be made, the dashboard's own sign-in page still loads (never a blank tab).
  AM.openDash = async (hash) => {
    let url = DASH + (hash ? "#" + hash : "");
    if (location.host !== "dash.revoracrm.app") {
      try { const j = await AM.ads("auth/handoff", {}); if (j && j.token_hash) url = DASH + "#h=" + encodeURIComponent(j.token_hash) + (hash ? "&" + hash : ""); } catch (_) { /* dashboard sign-in handles it */ }
    }
    location.href = url;
  };
  // Create: shows the campaign setup (the dashboard's own screens) in a window on top of THIS page. It is a same-site frame with the setup opened at
  // once (#go=new&embed=1), so there is no new tab and no dashboard around it. When the setup closes (Cancel, or after launching) the frame goes away.
  AM.create = async (fromRoute, go) => {
    if (document.getElementById("createFrame")) return;
    if (!fromRoute) setRoute(S.page + "/new");
    const box = document.createElement("div");
    box.id = "createFrame"; box.className = "create-frame";
    box.innerHTML = '<div class="create-spin"><div class="cs-card">'+(window.RvArt?window.RvArt.rocket(260):'<div class="skel" style="width:56px;height:56px;border-radius:50%"></div>')+'<p>Opening campaign setup…</p><small>Getting your ad accounts, Pages and pixels ready</small></div></div><button type="button" class="create-x" aria-label="Close">✕</button>';
    document.body.appendChild(box);
    const close = (refresh) => { window.removeEventListener("message", onMsg); box.remove(); if (location.hash.endsWith("/new")) setRoute(S.page, true); if (refresh) AM.go(S.page, true); AM.loadDrafts(); };
    box.querySelector(".create-x").addEventListener("click", () => close(false));
    const origin = new URL(DASH).origin;
    const onMsg = (e) => {
      if (e.origin !== origin || !e.data || e.data.revora !== "embed") return;
      if (e.data.type === "login") { location.href = AM.loginUrl(false); return; }
      if (e.data.type === "ready") { const f = box.querySelector("iframe"); if (f) f.classList.add("on"); box.querySelector(".create-spin")?.remove(); box.querySelector(".create-x")?.remove(); }
      else if (e.data.type === "toast") AM.toast(String(e.data.message || "").slice(0, 300)); // launch result from the frame, which closes right after
      else if (e.data.type === "closed") close(true);
    };
    window.addEventListener("message", onMsg);
    let hash = "go=" + (go === "drafts" ? "drafts" : "new") + "&embed=1" + (AM.acct() && AM.acct().p === "tt" ? "&p=tt" : "") + (AM.acct() && AM.acct().p === "meta" ? "&a=" + encodeURIComponent(AM.acct().id) : ""); // the ad account picked here is the one the setup must use
    if (location.origin !== origin) { // another address has its own login: pass a one-time code so the frame opens signed in
      try { const j = await AM.ads("auth/handoff", {}); if (j && j.token_hash) hash = "h=" + encodeURIComponent(j.token_hash) + "&" + hash; } catch (_) { /* the frame shows the dashboard sign-in */ }
    }
    if (!document.getElementById("createFrame")) return;
    const f = document.createElement("iframe");
    f.src = DASH + "#" + hash; f.title = "New campaign"; f.setAttribute("allow", "clipboard-write");
    box.appendChild(f);
  };
  AM.onClick = (fn) => AM.clickHandlers.push(fn);
  AM.onChange = (fn) => AM.changeHandlers.push(fn);
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-signout]")) { e.preventDefault(); AM.signOut(); return; }
    const rg = t.closest("[data-rng]"); if (rg) { S.range = rg.dataset.rng; try { localStorage.setItem("am_range", S.range); } catch (_) { /* ignore */ } AM.draw(); if (AM.onRange) AM.onRange(); return; }
    if (t.closest("[data-create]")) { e.preventDefault(); AM.create(); return; }
    if (t.closest("[data-drafts]")) { e.preventDefault(); AM.create(false, "drafts"); return; }
    if (t.closest("a[data-dash]")) { e.preventDefault(); AM.openDash(); return; }
    if (t.closest("#userBtn")) { S.userMenu = !S.userMenu; S.menu = false; AM.draw(); return; }
    if (t.closest("#acctBtn")) { S.menu = !S.menu; S.userMenu = false; AM.draw(); return; }
    const a = t.closest("[data-a]");
    if (a && !a.disabled) { S.acct = a.dataset.a; S.menu = false; S.sel.clear(); S.detail = null; try { localStorage.setItem("am_acct", S.acct); } catch (_) { /* ignore */ } if (a.dataset.p) { AM.go(a.dataset.p); } else { AM.draw(); if (AM.onAccount) AM.onAccount(); } return; }
    const p = t.closest("[data-p]");
    if (p) { S.menu = false; S.userMenu = false; AM.go(p.dataset.p); return; }
    for (const h of AM.clickHandlers) if (h(e) === true) return;
    if ((S.menu || S.userMenu) && !t.closest(".menu")) { S.menu = false; S.userMenu = false; AM.draw(); }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "rng") { S.range = e.target.value; try { localStorage.setItem("am_range", S.range); } catch (_) { /* ignore */ } AM.draw(); if (AM.onRange) AM.onRange(); return; }
    for (const h of AM.changeHandlers) if (h(e) === true) return;
  });
  let wasNarrow = window.innerWidth <= 860;
  window.addEventListener("resize", () => { const n = window.innerWidth <= 860; if (n !== wasNarrow) { wasNarrow = n; AM.draw(); } });

  // ---------- sign-in ----------
  AM.signOut = async () => { try { await sb.auth.signOut(); } catch (_) { /* ignore */ } S.menu = S.userMenu = false; AM.showLanding(); };
  AM.loginUrl = (signup) => "/login?" + (signup ? "mode=signup&" : "") + "next=ads-manager";

  AM.showLanding = (note) => {
    AM.view = "landing";
    $("#boot").style.display = "none"; $("#appRoot").style.display = "none";
    const L = $("#landing"); L.hidden = false; L.innerHTML = AM.landingHtml ? AM.landingHtml() : "";
    if (note) AM.toast(note);
    window.scrollTo(0, 0);
  };
  async function enterApp(session) {
    AM.view = "app";
    const u = session.user;
    AM.user = { id: u.id, email: u.email, name: u.user_metadata?.full_name || u.user_metadata?.name || "" };
    $("#boot").style.display = "none"; $("#landing").hidden = true; $("#appRoot").style.display = "";
    if (savedAccounts()) { // opens straight away from the saved list; the real list is read behind the scenes and redrawn only if it changed
      drawNav(); drawTop(); AM.draw(); AM.loadDrafts();
      loadAccounts().then((changed) => { if (changed) { drawTop(); AM.draw(); } }).catch(() => {});
      if (AM.onPage) AM.onPage(S.page);
      return;
    }
    $("#page").innerHTML = `<p class="hint">Loading your ad accounts…</p>`;
    drawNav(); drawTop();
    try { await loadAccounts(); } catch (e) { AM.toast("Could not load your ad accounts. " + (e.message || "")); }
    AM.draw();
    AM.loadDrafts();
    if (AM.onPage) AM.onPage(S.page);
  }
  AM.boot = async function boot() {
    let note = "";
    const h = new URLSearchParams(location.hash.replace(/^#/, "")).get("h");
    if (h) {
      history.replaceState(null, "", location.pathname + location.search); // the one-time code never stays in the address bar
      const have = (await sb.auth.getSession()).data.session; // already signed in here: keep that session (a code would replace it with one that must enter the authenticator code again)
      if (!have) {
        let r = await sb.auth.verifyOtp({ token_hash: h, type: "magiclink" });
        if (r.error) r = await sb.auth.verifyOtp({ token_hash: h, type: "email" });
        if (r.error) note = "That link has expired. Log in to continue.";
      }
    }
    const { data } = await sb.auth.getSession();
    if (data.session) { // people with an authenticator app must have entered the code: do it on the real sign-in page, never inside a frame
      try { const q = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); if (q.data && q.data.nextLevel === "aal2" && q.data.currentLevel !== "aal2" && Date.now() - Number(sessionStorage.getItem("am_mfa_at") || 0) > 120000) { sessionStorage.setItem("am_mfa_at", String(Date.now())); location.href = AM.loginUrl(false); return; } } catch (_) { /* carry on */ }
      enterApp(data.session);
    } else AM.showLanding(note);
    sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { try { localStorage.removeItem(ACK()); } catch (_) { /* ignore */ } if (AM.view === "app") AM.showLanding(); } });
  };
})();
