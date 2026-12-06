// Laptop Settings redesign. renderSettings (20-settings-core.js) builds the same panels as before, then calls
// rvSettingsRedesign: it adds a header to every section and rebuilds Ad accounts, Pages & datasets and
// Automation & alerts. Phones are left alone (they have their own ad setup screens).
(function () {
  "use strict";

  const HEAD = {
    accounts: ["Ad accounts", "Connect your ad platforms, then manage every ad account in one place."],
    pages: ["Pages and datasets", "The Facebook Page your ads run as, and the dataset that counts your orders."],
    domains: ["Domains", "Put your sales pages on your own web address."],
    whatsapp: ["WhatsApp", "Your WhatsApp numbers and messages."],
    integrations: ["Integrations and API", "Connect Revora to Zapier, Make, Google Sheets and your own tools."],
    aiapps: ["AI apps", "Use Revora from ChatGPT or Claude, and see what is connected."],
    business: ["Company and team", "Your company, your people and what each person can do."],
    billing: ["Billing", "Your plan and payments."],
    automation: ["Automation and alerts", "Control your ad rules and the updates you receive."],
    security: ["Security", "Keep your account and your money safe."],
    help: ["Help and support", "Talk to the Revora team."],
  };
  const ICON = {
    fb: '<path d="M14 8.5h2.5V5.2c-.4-.1-1.5-.2-2.8-.2-2.800 0-4.2 1.7-4.2 4.5V12H6.800v3.600h2.700V22h3.600v-6.400h2.800l.5-3.600h-3.300V9.900c0-.9.300-1.400 1.700-1.400z" fill="currentColor" stroke="none"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.500l2.700 2.700L16 9.700"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500v6M12 16.800v.200"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.500h2"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6l8-3z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ""}</svg>`;

  const nameOf = (a) => a?.nickname || a?.name || "Ad account";
  const viaFacebook = (a) => !!a.meta_connection_id || a.connected_via === "oauth";
  const sourceOf = (a) => (viaFacebook(a) ? "Facebook login" : a.billing_mode === "managed" ? "Revora account" : "Partner shared");
  const ready = (a) => !!(a.fb_page_id && a.meta_pixel_id);
  const initials = (a) => nameOf(a).replace(/[^A-Za-z0-9 ]/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "AD";
  const actDigits = (v) => String(v || "").replace(/\D/g, "");

  let ctx = { isAdmin: false, buyers: [] };

  function statusPill(a) {
    if (a.status && a.status !== "active") return `<span class="sx-pill off">${escH(a.status)}</span>`;
    return ready(a) ? '<span class="sx-pill ok">Ready</span>' : '<span class="sx-pill todo">Needs setup</span>';
  }
  const valueOrTodo = (value, todo) => (value ? `<span class="sx-val">${escH(value)}</span>` : `<span class="sx-todo">${todo}</span>`);

  // ── Section header ────────────────────────────────────────────────────────
  function showHeader(body) {
    let h = body.querySelector(":scope > .sx-head");
    if (!h) {
      h = document.createElement("header"); h.className = "sx-head";
      h.innerHTML = '<div class="sx-head-tx"><h1></h1><p></p></div><div class="sx-head-act"></div>';
      body.prepend(h);
    }
    const id = body.dataset.active, t = HEAD[id] || ["Settings", ""];
    h.querySelector("h1").textContent = t[0];
    h.querySelector("p").textContent = t[1];
    h.querySelector(".sx-head-act").innerHTML = id === "accounts" && document.getElementById("sxAccounts")
      ? '<button type="button" class="sx-btn primary" data-sx="connect" disabled>' + svg("fb") + "Continue with Facebook</button>" : "";
    if (id === "accounts") wireConnectButton();
  }

  // ── Ad accounts ───────────────────────────────────────────────────────────
  let fb = { buyers: [], conns: [], buyer: null, loaded: false };

  function wireConnectButton() {
    const b = document.querySelector('.sx-head [data-sx="connect"]');
    if (!b) return;
    const conn = fb.conns.find((c) => c.media_buyer_id === fb.buyer);
    b.disabled = !fb.buyer;
    b.innerHTML = svg("fb") + (conn ? "Reconnect Facebook" : "Continue with Facebook");
    b.onclick = () => { if (fb.buyer) bvFbStart(fb.buyer); };
  }

  // A new owner has no media buyer yet, and Facebook needs one to connect to. Make one from the owner's own name.
  window.bvEnsureOwnBuyer = async function (buyers) {
    if ((buyers || []).length || !["owner", "admin"].includes(window.myProfile?.role)) return buyers || [];
    const name = String(window.myProfile?.display_name || "").trim() || "Me";
    const base = (name.replace(/[^A-Za-z0-9]/g, "").slice(0, 12) || "ME").toUpperCase();
    // Buyer codes are unique across all of Revora, so a taken code gets a random number added and is tried again.
    let error = null;
    for (let i = 0; i < 6; i++) {
      ({ error } = await supabaseClient.from("media_buyers").insert({ name, code: i ? base + Math.floor(100 + Math.random() * 9000) : base }));
      if (!error || error.code !== "23505") break;
    }
    if (error) { console.error("own media buyer:", error.message); return []; }
    return await sbQuery("media_buyers", "select=id,name,code,meta_partner_business_id&order=code.asc").catch(() => []);
  };

  async function loadConnection() {
    const host = document.getElementById("sxConn");
    if (!host) return;
    const mine = window.myProfile?.media_buyer_id;
    let [buyers, conns] = await Promise.all([
      sbQuery("media_buyers", "select=id,name,code&order=code.asc").catch(() => []),
      sbQuery("meta_connections_public", "select=*&status=eq.active&order=connected_at.desc").catch(() => []),
    ]);
    buyers = await bvEnsureOwnBuyer(buyers);
    const list = ctx.isAdmin ? buyers || [] : (buyers || []).filter((x) => x.id === mine);
    const wanted = window.bvFbBuyer || mine;
    fb = { buyers: list, conns: conns || [], buyer: list.some((x) => x.id === wanted) ? wanted : list[0]?.id || null, loaded: true };
    window.bvFbBuyer = fb.buyer;
    if (document.getElementById("sxConn") === host) paintConnection(host);
  }

  function paintConnection(host) {
    const conn = fb.conns.find((c) => c.media_buyer_id === fb.buyer);
    const have = new Set((accountsList || []).map((a) => actDigits(a.meta_ad_account_id)));
    const found = (conn?.discovered_ad_accounts || []).filter((a) => !have.has(String(a.account_id)));
    const pick = ctx.isAdmin && fb.buyers.length > 1
      ? `<label class="sx-inline">Connecting for <select data-sx="buyer">${fb.buyers.map((x) => `<option value="${x.id}" ${x.id === fb.buyer ? "selected" : ""}>${escH(x.name)} [${escH(x.code)}]</option>`).join("")}</select></label>` : "";
    const title = !fb.buyer ? "Add a media buyer first" : conn ? `Connected as ${escH(conn.fb_user_name || "a Facebook user")}` : "Connect your Facebook";
    const sub = !fb.buyer ? "Add one under Company and team, then come back here."
      : conn ? "You choose what Revora can access. You can remove access at any time." : "Facebook login is still waiting for Meta's approval, so it may not work for you yet. Use partner sharing below.";
    host.innerHTML = `<div class="sx-conn ${conn ? "on" : ""}"><span class="sx-conn-ic">${window.bvLogo ? window.bvLogo("meta", 32) : svg("fb")}</span>
        <div class="sx-conn-tx"><b>${title}</b><span>${sub}${conn ? ` · ${(accountsList || []).filter((x) => viaFacebook(x)).length} ad accounts imported` : ""}</span></div>${pick}
        ${conn && found.length ? `<button type="button" class="sx-btn" data-sx="discover">${found.length} more to add</button>` : ""}</div>`;
    host.querySelector('[data-sx="buyer"]')?.addEventListener("change", (e) => { fb.buyer = window.bvFbBuyer = e.target.value; paintConnection(host); });
    host.querySelector('[data-sx="discover"]')?.addEventListener("click", () => openDiscover());
    redrawAccounts && redrawAccounts();
    wireConnectButton();
  }

  const stat = (icon, tone, label, value, sub) => `<div class="sx-stat ${tone}"><span class="sx-stat-ic">${svg(icon)}</span><div><span>${label}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ""}</div></div>`;

  // ── Ad accounts: command center ───────────────────────────────────────────
  // Overview, platform connections, one list of every ad account with its health, and "Discover accounts" for importing more.
  // Health is a set of separate flags (an account can have several): Needs setup, Billing issue, No events, Read-only, Disconnected.
  let redrawAccounts = null;
  const ISSUE_TIP = { "Needs setup": "Missing a Page, profile or pixel.", "Billing issue": "Payment or funds need attention.", "No events": "The pixel is not receiving events.", "Read-only": "No permission to run ads: reporting only.", Disconnected: "The login is no longer valid. Reconnect it." };
  const moneyBy = (m) => { const e = Object.entries(m); return e.length ? e.map(([c, v]) => `<div>${escH(v.toLocaleString(undefined, { maximumFractionDigits: 2 }))} ${escH(c)}</div>`).join("") : "Not reported"; };
  // What Meta said the login may do with each ad account (only when it told us): without ADVERTISE or MANAGE the account is reporting-only.
  const readOnly = (a) => {
    for (const c of fb.conns || []) { const d = (c.discovered_ad_accounts || []).find((x) => String(x.account_id) === actDigits(a.meta_ad_account_id)); if (d && Array.isArray(d.user_tasks)) return !d.user_tasks.some((t) => t === "ADVERTISE" || t === "MANAGE"); }
    return false;
  };

  function buildAccounts(body) {
    // The older blocks: keep the Business Manager and add-by-ID forms (tucked away), drop the duplicated lists.
    const keep = [];
    const bm = body.querySelector('[data-sec="accounts"] #bvBmHost')?.closest(".panel");
    const byId = body.querySelector("#acctForm")?.closest(".panel");
    if (bm) keep.push(bm);
    if (byId) keep.push(byId);
    const admin = body.querySelector("#revoraAcctPanel");
    body.querySelectorAll(':scope > [data-sec="accounts"]').forEach((el) => { if (!keep.includes(el) && el !== admin) el.remove(); });

    const list = accountsList || [];
    const root = document.createElement("div");
    root.id = "sxAccounts"; root.dataset.sec = "accounts";
    root.innerHTML = `<div id="sxOverview"></div>
      <div class="sx-sec-h"><b>Platform connections</b><span>Log in once per platform. Refresh or disconnect a login here.</span></div>
      <div class="sx-conns"><div id="sxConn"><div class="sx-conn"><span class="sx-conn-ic">${svg("fb")}</span><div class="sx-conn-tx"><b>Checking your Facebook connection…</b></div></div></div><div id="sxSnap"></div><div id="sxTikTok"></div></div>
      <div id="sxList"></div>
      <div class="sx-need"><div><b>Need another ad account?</b><span>Discover accounts from your connected logins, or connect an account shared with Revora's Business Manager.</span></div>
        <button type="button" class="sx-btn primary" data-sx="discover">Discover accounts</button></div>
      ${keep.length ? '<div class="sx-more"><div class="sx-more-body"></div></div>' : ""}`;
    body.insertBefore(root, body.querySelector(':scope > [data-sec="accounts"]') || body.querySelector(":scope > .panel"));
    const more = root.querySelector(".sx-more-body");
    if (more) { keep.forEach((el) => more.appendChild(el)); popout(more, { button: "Partner sharing", title: "Partner sharing", sub: "Share your ad account with Revora's Business Manager.", note: "<b>Connect an external ad account.</b> Share an account with Revora's Business Manager as a partner, or add a shared ad account by its ID (Meta).", quiet: true }); }
    root.querySelector('[data-sx="discover"]').addEventListener("click", () => openDiscover());

    const st = { filter: "all", status: "all", q: "", plat: null };
    const rowsOf = () => {
      const out = [];
      list.forEach((a) => {
        const issues = [], ro = readOnly(a);
        if (a.status && a.status !== "active") issues.push("Disconnected");
        if (!a.fb_page_id || !a.meta_pixel_id) issues.push("Needs setup");
        if (ro) issues.push("Read-only");
        out.push({ plat: "meta", name: nameOf(a), sub: `Meta · ${sourceOf(a)} · ${a.meta_ad_account_id || ""}`, page: a.fb_page_id ? a.fb_page_name || a.fb_page_id : "", pixel: a.meta_pixel_id ? a.pixel_name || a.meta_pixel_id : "",
          money: a.balance_naira != null ? { NGN: Number(a.balance_naira) || 0 } : null, bal: a.balance_naira != null ? fN(a.balance_naira) : "Not reported", issues, search: `${nameOf(a)} ${a.meta_ad_account_id || ""}`.toLowerCase(), manage: () => openDrawer(a.id) });
      });
      (st.plat || []).forEach((r, i) => {
        const issues = [];
        if (r.c.status !== "active") issues.push("Disconnected");
        if (!r.profile || !r.pixel) issues.push("Needs setup");
        if (r.plat === "tt" && r.funds === 0) issues.push("Billing issue");
        if (r.plat === "snap" && r.note) issues.push("Billing issue");
        if (r.plat === "tt" && r.pixel && r.events === false) issues.push("No events");
        const cur = r.a.currency || "";
        out.push({ plat: r.plat, name: r.a.name || PLAT[r.plat] + " ad account", sub: `${PLAT[r.plat]} · ${cur} ${r.a.status || ""}`.trim(), page: r.profile ? r.profile.name : "", pixel: r.pixel ? r.pixel.name || r.pixel.id : "",
          money: r.plat === "tt" && r.funds != null ? { [cur || "?"]: r.funds } : null, bal: r.plat === "tt" ? (r.funds == null ? "Not reported" : r.funds + " " + cur) : "Not reported", issues, search: `${r.a.name || ""} ${r.a.id}`.toLowerCase(), manage: () => openPlatDrawer(r, reloadPlat) });
      });
      return out;
    };
    const draw = () => {
      const all = rowsOf();
      const ok = all.filter((r) => !r.issues.length).length, bad = all.length - ok;
      const bal = {}; all.forEach((r) => { if (r.money) Object.entries(r.money).forEach(([c, v]) => { bal[c] = (bal[c] || 0) + v; }); });
      const n = (k) => all.filter((r) => r.plat === k).length;
      root.querySelector("#sxOverview").innerHTML = `<div class="sx-stats">${stat("grid", "", "Total accounts", all.length, "Across every platform")}${stat("check", "ok", "Ready to advertise", ok, "Fully configured")}${stat("alert", bad ? "todo" : "", "Needs attention", bad, "Setup or billing")}${stat("wallet", "", "Balances", moneyBy(bal), "Grouped by currency")}</div>`;
      const shown = all.filter((r) => (st.filter === "all" || r.plat === st.filter) && (st.status === "all" || (st.status === "ready" ? !r.issues.length : st.status === "attention" ? r.issues.length : r.issues.includes(st.status))) && (!st.q || r.search.includes(st.q)));
      const pill = (r) => r.issues.length ? r.issues.map((i) => `<span class="sx-pill ${i === "Read-only" ? "off" : "todo"}" title="${escH(ISSUE_TIP[i] || "")}">${i}</span>`).join("") : '<span class="sx-pill ok" title="Can launch campaigns">Ready</span>';
      const chips = [["all", "All", all.length], ["meta", "Meta", n("meta")], ["tt", "TikTok", n("tt")], ["snap", "Snapchat", n("snap")]];
      root.querySelector("#sxList").innerHTML = `<div class="sx-card sx-list">
        <div class="sx-card-h"><b>Your ad accounts</b><span>${all.length} ${all.length === 1 ? "account" : "accounts"}</span><button type="button" class="sx-btn quiet" id="refreshBalBtn" data-sx="refresh">Refresh balances</button></div>
        <div class="sx-tools"><input type="search" id="sxQ" placeholder="Search by name or ID…" value="${escH(st.q)}" aria-label="Search ad accounts">
          <div class="sx-filter sx-chips">${chips.map((c) => `<button type="button" data-f="${c[0]}" class="${st.filter === c[0] ? "on" : ""}">${c[1]} <i>${c[2]}</i></button>`).join("")}</div>
          <select id="sxS" aria-label="Filter by health">${[["all", "All health"], ["ready", "Ready"], ["attention", "Needs attention"], ["Needs setup", "Needs setup"], ["Billing issue", "Billing issue"], ["No events", "No events"], ["Read-only", "Read-only"], ["Disconnected", "Disconnected"]].map((o) => `<option value="${o[0]}" ${st.status === o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select></div>
        ${shown.length ? `<div class="sx-scroll"><table class="sx-table"><thead><tr><th>Ad account</th><th>Page or profile</th><th>Dataset or pixel</th><th class="num">Balance</th><th>Health</th><th><span class="sx-sr">Actions</span></th></tr></thead><tbody>
          ${shown.map((r, i) => `<tr><td><div class="sx-who">${window.bvLogo ? window.bvLogo(r.plat, 38) : ""}<div><b>${escH(r.name)}</b><small>${escH(r.sub)}</small></div></div></td>
            <td>${valueOrTodo(r.page, r.plat === "meta" ? "Choose a Page" : "No profile found")}</td><td>${valueOrTodo(r.pixel, r.plat === "meta" ? "Choose a dataset" : "No pixel yet")}</td>
            <td class="num">${escH(r.bal)}</td><td><div class="sx-pills">${pill(r)}</div></td>
            <td class="act"><button type="button" class="sx-btn ${r.issues.length ? "primary" : ""}" data-m="${i}">${r.issues.length ? "Fix" : "Manage"}</button></td></tr>`).join("")}</tbody></table></div>`
          : `<div class="sx-empty"><span class="sx-empty-ic">${svg("grid")}</span><b>${all.length ? "No accounts match" : "No ad accounts yet"}</b><p>${all.length ? "Change the search or filters." : "Connect Facebook, Snapchat or TikTok above, then discover your accounts."}</p></div>`}</div>`;
      const q = root.querySelector("#sxQ");
      q.addEventListener("input", () => { st.q = q.value.trim().toLowerCase(); const pos = q.selectionStart; draw(); const nq = root.querySelector("#sxQ"); nq.focus(); nq.setSelectionRange(pos, pos); });
      root.querySelector("#sxS").addEventListener("change", (e) => { st.status = e.target.value; draw(); });
      root.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => { st.filter = b.dataset.f; draw(); }));
      root.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => shown[Number(b.dataset.m)].manage()));
      root.querySelector('[data-sx="refresh"]').addEventListener("click", () => window.refreshBalances && window.refreshBalances());
    };
    const reloadPlat = () => (window.bvPlatData ? window.bvPlatData() : Promise.resolve([])).then((rows) => { st.plat = rows; if (root.isConnected) draw(); }).catch((e) => { console.warn("platform accounts:", e); st.plat = []; if (root.isConnected) draw(); });
    redrawAccounts = () => { if (root.isConnected) draw(); };
    draw(); reloadPlat();
    loadConnection();
    window.bvSnapPaint && window.bvSnapPaint(root.querySelector("#sxSnap"));
    window.bvTikTokPaint && window.bvTikTokPaint(root.querySelector("#sxTikTok"));
  }

  // ── Discover ad accounts ──────────────────────────────────────────────────
  // A large side panel: find the accounts each connected login can reach and import several at once. Accounts already in Revora show as Connected.
  async function openDiscover() {
    document.getElementById("sxDrawer")?.remove();
    lastFocus = document.activeElement;
    const wrap = document.createElement("div");
    wrap.id = "sxDrawer"; wrap.className = "sx-drawer-wrap";
    const conn = fb.conns.find((c) => c.media_buyer_id === fb.buyer);
    const have = new Set((accountsList || []).map((a) => actDigits(a.meta_ad_account_id)));
    const meta = (conn?.discovered_ad_accounts || []).map((d) => ({ plat: "meta", id: String(d.account_id), name: d.name || d.account_id, sub: `${d.business_name ? d.business_name + " · " : ""}act_${d.account_id}`, have: have.has(String(d.account_id)), ro: Array.isArray(d.user_tasks) && !d.user_tasks.some((t) => t === "ADVERTISE" || t === "MANAGE"), search: `${d.name || ""} ${d.account_id}`.toLowerCase() }));
    const plat = (window.bvPlatData ? await window.bvPlatData().catch(() => []) : []).map((r) => ({ plat: r.plat, id: String(r.a.id), name: r.a.name || PLAT[r.plat] + " ad account", sub: `${r.a.currency || ""} ${r.a.status || ""}`.trim(), have: true, ro: false, search: `${r.a.name || ""} ${r.a.id}`.toLowerCase() }));
    const all = [...meta, ...plat];
    const st = { tab: "meta", q: "", sel: new Set(), more: 50 };
    wrap.innerHTML = `<aside class="sx-drawer wide" role="dialog" aria-modal="true" aria-labelledby="sxDrawerTitle">
      <div class="sx-drawer-h"><div><h2 id="sxDrawerTitle">Discover ad accounts</h2><small>Import advertising accounts into Revora</small></div><button type="button" class="sx-x" aria-label="Close">${svg("x")}</button></div>
      <div class="sx-drawer-b"><div class="sx-dtabs"></div><input type="search" class="sx-dq" placeholder="Search by account name or ID…" aria-label="Search accounts"><div class="sx-dnote"></div><div class="sx-dlist"></div></div>
      <div class="sx-drawer-f"><span class="sx-dsel"></span><button type="button" class="sx-btn" data-sx="cancel">Close</button><button type="button" class="sx-btn primary" data-sx="add" disabled>Add selected accounts</button></div></aside>`;
    document.body.appendChild(wrap);
    document.addEventListener("keydown", onKey);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) closeDrawer(); });
    wrap.querySelector(".sx-x").addEventListener("click", closeDrawer);
    wrap.querySelector('[data-sx="cancel"]').addEventListener("click", closeDrawer);
    const addBtn = wrap.querySelector('[data-sx="add"]');
    const draw = () => {
      const tabs = [["meta", "Meta"], ["tt", "TikTok"], ["snap", "Snapchat"]];
      wrap.querySelector(".sx-dtabs").innerHTML = tabs.map((t) => `<button type="button" data-t="${t[0]}" class="${st.tab === t[0] ? "on" : ""}">${window.bvLogo ? window.bvLogo(t[0], 20) : ""}${t[1]} <i>${all.filter((x) => x.plat === t[0]).length}</i></button>`).join("");
      const items = all.filter((x) => x.plat === st.tab && (!st.q || x.search.includes(st.q)));
      const todo = items.filter((x) => !x.have).length;
      wrap.querySelector(".sx-dnote").innerHTML = st.tab === "meta"
        ? (conn ? `${items.length} accounts found on this Facebook login${todo ? ` · ${todo} not added yet` : ""}. Accounts marked Read-only can be added for reporting but cannot run ads.` : "No Facebook login yet. Connect Facebook above, or use Partner sharing.")
        : `${PLAT[st.tab]} accounts are added automatically when you connect the login. Use Refresh on the connection card to look for new ones.`;
      wrap.querySelector(".sx-dlist").innerHTML = (items.slice(0, st.more).map((x) => `<label class="sx-drow ${x.have ? "have" : ""}"><input type="checkbox" data-id="${escH(x.id)}" ${x.have ? "disabled" : ""} ${st.sel.has(x.id) ? "checked" : ""}>
        <div><b>${escH(x.name)}</b><small>${escH(x.sub)}</small></div>${x.have ? '<span class="sx-pill ok">Connected</span>' : x.ro ? '<span class="sx-pill off" title="No permission to run ads on this account">Read-only</span>' : ""}</label>`).join("")
        + (items.length > st.more ? `<button type="button" class="sx-btn" data-sx="more">Show more (${items.length - st.more})</button>` : "")) || '<div class="sx-empty"><b>Nothing found</b></div>';
      wrap.querySelector(".sx-dsel").textContent = `Selected: ${st.sel.size} ${st.sel.size === 1 ? "account" : "accounts"}`;
      addBtn.disabled = !st.sel.size;
      wrap.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { st.tab = b.dataset.t; st.more = 50; draw(); }));
      wrap.querySelectorAll(".sx-drow input").forEach((c) => c.addEventListener("change", () => { c.checked ? st.sel.add(c.dataset.id) : st.sel.delete(c.dataset.id); wrap.querySelector(".sx-dsel").textContent = `Selected: ${st.sel.size} ${st.sel.size === 1 ? "account" : "accounts"}`; addBtn.disabled = !st.sel.size; }));
      wrap.querySelector('[data-sx="more"]')?.addEventListener("click", () => { st.more += 50; draw(); });
    };
    wrap.querySelector(".sx-dq").addEventListener("input", (e) => { st.q = e.target.value.trim().toLowerCase(); st.more = 50; draw(); });
    addBtn.addEventListener("click", async () => {
      const picks = meta.filter((x) => st.sel.has(x.id) && !x.have);
      if (!picks.length || !conn) return;
      addBtn.disabled = true; addBtn.textContent = "Adding…";
      const rows = picks.map((x) => ({ user_id: sessionData.user.id, media_buyer_id: fb.buyer, name: x.name, nickname: x.name, meta_ad_account_id: x.id, status: "active", meta_connection_id: conn.id, connected_via: "oauth" }));
      const { error } = await supabaseClient.from("ad_accounts").insert(rows);
      if (error) { addBtn.disabled = false; addBtn.textContent = "Add selected accounts"; bvToast("Could not add: " + error.message, "err"); return; }
      bvToast(`${rows.length} ad ${rows.length === 1 ? "account" : "accounts"} added. Set up each one's Page and dataset next.`);
      closeDrawer();
      await loadAccounts(); if (activeTab === "settings") render();
    });
    document.addEventListener("keydown", onKey);
    draw();
    wrap.querySelector(".sx-x").focus();
  }

  // ── Side panel: choose the Page and dataset ───────────────────────────────
  let lastFocus = null;
  function closeDrawer() {
    document.getElementById("sxDrawer")?.remove();
    document.removeEventListener("keydown", onKey);
    lastFocus?.focus?.();
  }
  function onKey(e) { if (e.key === "Escape") closeDrawer(); }

  function openDrawer(accountId) {
    const a = (accountsList || []).find((x) => x.id === accountId);
    if (!a) return;
    document.getElementById("sxDrawer")?.remove();
    lastFocus = document.activeElement;
    const shareOptions = '<option value="">Nobody (company)</option>' + (ctx.buyers || []).filter((x) => x.active !== false).map((x) => `<option value="${x.id}" ${x.id === a.media_buyer_id ? "selected" : ""}>${escH(x.name)}</option>`).join("");
    const wrap = document.createElement("div");
    wrap.id = "sxDrawer"; wrap.className = "sx-drawer-wrap pd";
    wrap.innerHTML = `<aside class="sx-drawer" role="dialog" aria-modal="true" aria-labelledby="sxDrawerTitle">
      <div class="sx-drawer-h"><div><h2 id="sxDrawerTitle">${escH(nameOf(a))}</h2><small>Meta · ${escH(a.currency || sourceOf(a))}</small></div>
        <button type="button" class="sx-x" aria-label="Close">${svg("x")}</button></div>
      <div class="sx-drawer-b">
        <div class="sx-assets" aria-live="polite"><div class="sx-loading">Getting your Pages and datasets from Meta…</div></div>
        <details class="sx-adv"><summary>Advanced settings</summary>
          <div class="sx-opt-row"><div><b>Switch off ads when balance is low</b><span>For prepaid accounts. Below ₦50 ads switch off; at ₦1,000 or more they come back on.</span></div>
            <label class="switch"><input type="checkbox" data-sx="guard" aria-label="Switch off ads when balance is low" ${a.auto_pause_low_balance ? "checked" : ""}><span class="sw-track"></span></label></div>
          ${ctx.isAdmin ? `<label class="sx-field"><span>Shared with</span><select class="acctShare" data-id="${a.id}" data-sx="share">${shareOptions}</select></label>` : ""}
        </details>
        <div class="sx-danger"><b>Danger zone</b><span>Ads already running keep running on Meta.</span><button type="button" class="sx-btn danger" data-sx="remove">Remove this ad account</button></div>
      </div>
      <div class="sx-drawer-f"><button type="button" class="sx-btn" data-sx="cancel">Cancel</button><button type="button" class="sx-btn primary" data-sx="save" disabled>Save</button></div>
    </aside>`;
    document.body.appendChild(wrap);
    document.addEventListener("keydown", onKey);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) closeDrawer(); });
    wrap.querySelector(".sx-x").addEventListener("click", closeDrawer);
    wrap.querySelector('[data-sx="cancel"]').addEventListener("click", closeDrawer);
    wrap.querySelector('[data-sx="guard"]').addEventListener("change", (e) => bvToggleBalanceGuard(a.id, e.target.checked, e.target));
    wrap.querySelector('[data-sx="share"]')?.addEventListener("change", (e) => bvShareAccount(e.target));
    wrap.querySelector('[data-sx="remove"]').addEventListener("click", async () => { await deleteAccount(a.id); if (!(accountsList || []).some((x) => x.id === a.id)) closeDrawer(); });
    wrap.querySelector(".sx-x").focus();
    loadAssets(wrap, a);
  }

  async function loadAssets(wrap, a) {
    const host = wrap.querySelector(".sx-assets"), save = wrap.querySelector('[data-sx="save"]');
    const r = await sbFn("verify-ad-account-connection", { ad_account_id: a.id }).catch((e) => ({ error: e.message }));
    if (!wrap.isConnected) return;
    if (!r || r.error) {
      host.innerHTML = `<div class="sx-error"><b>We could not get your Pages and datasets</b><p>${escH(r?.error || "Please try again.")}</p>
        <div><button type="button" class="sx-btn" data-sx="retry">Try again</button>${viaFacebook(a) ? "" : '<button type="button" class="sx-btn quiet" data-sx="byid">Link a Page by ID</button>'}</div></div>`;
      host.querySelector('[data-sx="retry"]').addEventListener("click", () => { host.innerHTML = '<div class="sx-loading">Trying again…</div>'; loadAssets(wrap, a); });
      host.querySelector('[data-sx="byid"]')?.addEventListener("click", () => { closeDrawer(); bvLinkPage(a.id); });
      return;
    }
    const options = (items, current) => {
      const chosen = current || (items.length === 1 ? items[0].id : "");
      let out = '<option value="">Choose…</option>' + items.map((p) => `<option value="${escH(p.id)}" ${p.id === chosen ? "selected" : ""}>${escH(p.name || p.id)}</option>`).join("");
      if (current && !items.some((p) => p.id === current)) out += `<option value="${escH(current)}" selected>${escH(current)} (not found on this ad account)</option>`;
      return out;
    };
    const pages = r.pages || [], pixels = r.pixels || [];
    const curPage = pages.find((p) => p.id === a.fb_page_id), curPixel = pixels.find((p) => p.id === a.meta_pixel_id);
    host.innerHTML = `<div class="pd-steps">
      ${stepHtml(1, !!a.fb_page_id, "Facebook Page", a.fb_page_id ? escH(a.fb_page_name || (curPage && curPage.name) || a.fb_page_id) : pages.length ? "The Page your ads run as" : "Meta listed no Page for this ad account", `<select class="pd-sel" data-sx="page" aria-label="Facebook Page">${options(pages, a.fb_page_id)}</select>`)}
      ${stepHtml(2, !!a.meta_pixel_id, "Dataset (pixel)", a.meta_pixel_id ? escH(a.pixel_name || (curPixel && curPixel.name) || a.meta_pixel_id) : "Count orders from your website", `<select class="pd-sel" data-sx="pixel" aria-label="Dataset">${options(pixels, a.meta_pixel_id)}</select>${pixels.length ? "" : '<button type="button" class="sx-btn primary" data-sx="newds">Create dataset</button>'}`)}
      ${stepHtml(3, !!a.whatsapp_number, "WhatsApp number", a.whatsapp_number ? escH(a.whatsapp_number) : "Optional. Taken from the Page you choose.", "")}</div>`;
    host.querySelector('[data-sx="newds"]')?.addEventListener("click", async (e) => { await bvMakeDataset(e.currentTarget, a.id); if ((accountsList || []).find((x) => x.id === a.id)?.meta_pixel_id) openDrawer(a.id); });
    save.disabled = false;
    save.onclick = async () => {
      const pageId = host.querySelector('[data-sx="page"]').value || null;
      const pixelId = host.querySelector('[data-sx="pixel"]').value || null;
      const patch = { connection_verified_at: new Date().toISOString() };
      const page = (r.pages || []).find((p) => p.id === pageId), pixel = (r.pixels || []).find((p) => p.id === pixelId);
      // Only touch what Meta just confirmed or what the person cleared; an unchanged unlisted value keeps its saved name.
      if (page || !pageId) Object.assign(patch, { fb_page_id: pageId, fb_page_name: page?.name || null, whatsapp_number: page?.whatsapp_number || null });
      if (pixel || !pixelId) Object.assign(patch, { meta_pixel_id: pixelId, pixel_name: pixel?.name || null });
      save.disabled = true; save.textContent = "Saving…";
      const { error } = await supabaseClient.from("ad_accounts").update(patch).eq("id", a.id);
      if (error) { save.disabled = false; save.textContent = "Save"; bvToast("Couldn't save: " + error.message, "err"); return; }
      closeDrawer(); bvToast("Saved");
      await loadAccounts(); if (activeTab === "settings") render();
    };
  }

  // ── Pages and datasets ────────────────────────────────────────────────────
  // One screen for every platform: a card per platform, then each ad account with what it uses (Meta: Page, dataset, WhatsApp. TikTok and
  // Snapchat: profile, pixel, events). Clicking Manage opens the side panel for that account.
  const PLAT = { meta: "Meta", tt: "TikTok", snap: "Snapchat" };
  const CUR = { NGN: "₦", USD: "$", GBP: "£", EUR: "€", GHS: "GH₵", KES: "KSh" };
  const money = (n, cur) => (CUR[cur] || (cur ? cur + " " : "")) + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.500 7.500"/></svg>';
  const plural = (n, one, many) => `<b>${n}</b> ${n === 1 ? one : many}`;
  const dot = (tone, text) => `<span class="pd-cell ${tone}"><i></i><span>${escH(text)}</span></span>`;
  const stepHtml = (n, done, title, sub, ctl) => `<div class="pd-step${done ? " done" : ""}"><span class="pd-num">${done ? CHECK : n}</span><div class="pd-st"><b>${title}</b><small>${sub}</small>${ctl || ""}</div></div>`;
  const BILLING_URL = { snap: "https://ads.snapchat.com/", tt: "https://ads.tiktok.com/i18n/billing" };
  const PIXEL_URL = { snap: "https://ads.snapchat.com/", tt: "https://ads.tiktok.com/i18n/events_manager" };

  // Pages and datasets, laid out like the approved design: a platform column on the left, a readiness summary, one table of ad accounts
  // with what each uses, and a side panel with the steps for the account you pick (each step is a drop-down to choose the asset).
  function buildPages(body) {
    const old = body.querySelector("#pagesPanel");
    if (!old || old.dataset.sxPop) return;
    const list = accountsList || [];
    const root = document.createElement("div");
    root.dataset.sec = "pages"; root.id = "sxTracking"; root.className = "pd pd-root";
    const st = { plat: "snap", picked: false, rows: null };
    const logo = (k, n) => (window.bvLogo ? window.bvLogo(k, n) : "");
    const model = () => {
      const rows = st.rows || [], by = (k) => rows.map((r, i) => ({ r, i })).filter((x) => x.r.plat === k);
      const metaRows = list.map((a) => ({
        a, name: nameOf(a), sub: a.currency || sourceOf(a), ready: ready(a),
        cells: [a.fb_page_id ? dot("ok", a.fb_page_name || a.fb_page_id) : dot("todo", "Choose a Page"), a.meta_pixel_id ? dot("ok", a.pixel_name || a.meta_pixel_id) : dot("todo", "Choose a dataset"), a.whatsapp_number ? dot("ok", a.whatsapp_number) : dot("none", "Not set")],
        flags: [!a.fb_page_id, !a.meta_pixel_id, !!a.whatsapp_number],
        open: () => openDrawer(a.id),
      }));
      const platRows = (k) => by(k).map((x) => {
        const r = x.r, tt = k === "tt";
        return {
          a: r.a, name: r.a.name || PLAT[k] + " ad account", sub: r.a.currency || "", ready: r.configured,
          cells: [r.profile ? dot("ok", r.profile.name || r.profile.id) : dot("todo", "Not chosen"), r.pixel ? dot("ok", r.pixel.name || r.pixel.id) : dot("todo", "Not chosen"),
            tt ? (r.funds > 0 ? dot("ok", money(r.funds, r.a.currency)) : dot("todo", "No funds yet")) : (r.note ? dot("todo", "Needs attention") : dot("ok", "OK"))],
          flags: [!r.profile, !r.pixel, tt ? !(r.funds > 0) : !!r.note],
          open: () => openPlatDrawer(r, reload),
        };
      });
      return {
        meta: { cols: ["Facebook Page", "Dataset", "WhatsApp"], rows: metaRows, count: [["need a Page", "needs a Page"], ["need a dataset", "needs a dataset"], null], third: true },
        tt: { cols: ["Identity", "Pixel", "Balance"], rows: platRows("tt"), count: [["need an identity", "needs an identity"], ["need a pixel", "needs a pixel"], ["need funds", "needs funds"]] },
        snap: { cols: ["Public profile", "Pixel", "Billing"], rows: platRows("snap"), count: [["need a profile", "needs a profile"], ["need a pixel", "needs a pixel"], ["need billing", "needs billing"]] },
      };
    };
    const draw = () => {
      const loading = st.rows == null, m = model(), cur = m[st.plat], rows = cur.rows;
      const side = ["snap", "tt", "meta"].map((k) => {
        const n = m[k].rows.length, wait = loading && k !== "meta";
        return `<button type="button" class="pd-plat ${st.plat === k ? "on" : ""}" data-f="${k}" aria-pressed="${st.plat === k}">${logo(k, 40)}<span><b>${PLAT[k]}</b><small>${wait ? "Loading…" : n + (n === 1 ? " account" : " accounts")}</small></span></button>`;
      }).join("");
      const done = rows.filter((x) => x.ready).length, total = rows.length, pct = total ? Math.round((done / total) * 100) : 0;
      const counts = cur.count.map((c, i) => {
        if (!c) return `<span>${plural(rows.filter((x) => x.flags[i]).length, "has WhatsApp", "have WhatsApp")}</span>`;
        const n = rows.filter((x) => x.flags[i]).length;
        return `<span><b>${n}</b> ${n === 1 ? c[1] : c[0]}</span>`;
      }).join("");
      const table = rows.map((x, i) => `<div class="pd-row"><div class="pd-acct">${logo(st.plat, 54)}<div><b>${escH(x.name)}</b><small>${escH(x.sub)}</small></div></div>${x.cells.map((c) => `<div class="pd-c">${c}</div>`).join("")}<div class="pd-act"><button type="button" class="sx-btn ${x.ready ? "" : "primary"}" data-i="${i}">${x.ready ? "Manage" : "Set up"}</button></div></div>`).join("");
      const empty = `<div class="pd-empty"><b>${loading && st.plat !== "meta" ? "Loading your " + PLAT[st.plat] + " ad accounts…" : "No " + PLAT[st.plat] + " ad accounts yet"}</b>${loading && st.plat !== "meta" ? "" : `<p>Connect ${PLAT[st.plat]} under Ad accounts, then set each one up here.</p>`}</div>`;
      root.innerHTML = `<aside class="pd-side" aria-label="Platforms"><div class="pd-side-h">Platforms</div>${side}</aside>
        <div class="pd-main">
          <header class="pd-head"><h1>Pages and datasets</h1><p>Set up each ad account once, then launch.</p></header>
          <section class="pd-sum"><div class="pd-big"><div><strong>${done}</strong><span>of ${total} ready</span></div><small>${PLAT[st.plat]} ad accounts</small></div>
            <div class="pd-prog"><div class="pd-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div><div class="pd-counts">${total ? counts : ""}</div></div></section>
          <section class="pd-table"><div class="pd-row pd-th"><div>Ad account</div>${cur.cols.map((c) => `<div>${c}</div>`).join("")}<div></div></div>${total ? table : empty}</section>
        </div>`;
      root.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => { st.plat = b.dataset.f; st.picked = true; draw(); }));
      root.querySelectorAll(".pd-act button").forEach((b) => b.addEventListener("click", () => rows[Number(b.dataset.i)].open()));
    };
    const reload = () => (window.bvPlatData ? window.bvPlatData() : Promise.resolve([])).then((rows) => {
      st.rows = rows;
      // Start on the first platform that has ad accounts, unless the person already chose one.
      if (!st.picked) { const m = model(); st.plat = ["snap", "tt", "meta"].find((k) => m[k].rows.length) || "snap"; }
      if (root.isConnected) draw();
    }).catch((e) => { console.warn("platform accounts:", e); st.rows = []; if (root.isConnected) draw(); });
    draw(); reload();
    old.before(root);
    popout(old, { button: "Share a Page as partner", title: "Facebook Pages", sub: "Share your Page with Revora's Business Manager, then link it to an ad account.", note: "<b>Connecting as a partner?</b> Share your Page with Revora, then link it to an ad account here.", quiet: true });
  }

  // Side panel for a TikTok or Snapchat ad account: three steps (identity, pixel, billing). Identity and pixel are drop-downs that save as the
  // ones Revora uses for this ad account.
  function openPlatDrawer(r, done) {
    if (!r) return;
    document.getElementById("sxDrawer")?.remove();
    lastFocus = document.activeElement;
    const wrap = document.createElement("div");
    wrap.id = "sxDrawer"; wrap.className = "sx-drawer-wrap pd";
    const name = PLAT[r.plat], tt = r.plat === "tt", pixels = r.a.pixels || [];
    const opts = (items, cur, ph) => `<option value="">${ph}</option>` + items.map((p) => `<option value="${escH(p.id)}" ${p.id === cur ? "selected" : ""}>${escH(p.name || p.id)}${p.active === false ? " (no events yet)" : ""}</option>`).join("");
    const sel = (key, items, cur, ph, label) => `<select class="pd-sel" data-sx="${key}" aria-label="${label}">${opts(items, cur && cur.id, items.length ? ph : "None found: press Refresh")}</select>`;
    const billing = tt
      ? stepHtml(3, r.funds > 0, "Balance", r.funds > 0 ? escH(money(r.funds, r.a.currency)) + " available" : "Add money in TikTok to run ads", r.funds > 0 ? "" : `<a class="sx-btn primary pd-link" href="${BILLING_URL.tt}" target="_blank" rel="noopener">Open TikTok billing</a>`)
      : stepHtml(3, !r.note, "Billing", r.note ? "Add a payment method in Snapchat" : "Payment method on file", r.note ? `<a class="sx-btn primary pd-link" href="${BILLING_URL.snap}" target="_blank" rel="noopener">Open Snapchat billing</a>` : "");
    wrap.innerHTML = `<aside class="sx-drawer" role="dialog" aria-modal="true" aria-labelledby="sxDrawerTitle">
      <div class="sx-drawer-h"><div><h2 id="sxDrawerTitle">${escH(r.a.name || name + " ad account")}</h2><small>${name} · ${escH(r.a.currency || "")}</small></div>
        <button type="button" class="sx-x" aria-label="Close">${svg("x")}</button></div>
      <div class="sx-drawer-b pd-steps">
        ${stepHtml(1, !!r.profile, tt ? "Identity" : "Public profile", r.profile ? escH(r.profile.name || r.profile.id) : tt ? "The account your ads appear as" : "The profile your ads run as", sel("profile", r.profiles, r.profile, tt ? "Choose identity…" : "Choose profile…", tt ? "Identity" : "Public profile"))}
        ${stepHtml(2, !!r.pixel, "Pixel", r.pixel ? escH(r.pixel.name || r.pixel.id) : "Count orders from your website", sel("pixel", pixels, r.pixel, "Choose pixel…", "Pixel") + (pixels.length ? "" : `<a class="sx-btn primary pd-link" href="${PIXEL_URL[r.plat]}" target="_blank" rel="noopener">Create pixel</a>`))}
        ${billing}
        <button type="button" class="pd-refresh" data-sx="refresh">Refresh from ${name}</button>
      </div>
      <div class="sx-drawer-f"><button type="button" class="sx-btn" data-sx="cancel">Cancel</button><button type="button" class="sx-btn primary" data-sx="save">Save</button></div></aside>`;
    document.body.appendChild(wrap);
    document.addEventListener("keydown", onKey);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) closeDrawer(); });
    wrap.querySelector(".sx-x").addEventListener("click", closeDrawer);
    wrap.querySelector('[data-sx="cancel"]').addEventListener("click", closeDrawer);
    const route = tt ? "tiktok/" : "snap/";
    wrap.querySelector('[data-sx="refresh"]').addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "Refreshing…";
      try { await window.bvPlatformCall(route + "refresh", { connection_id: r.c.id }); bvToast(name + " updated."); closeDrawer(); done && done(); }
      catch (err) { bvToast(err.message, "err"); b.disabled = false; b.textContent = "Refresh from " + name; }
    });
    const save = wrap.querySelector('[data-sx="save"]');
    save.addEventListener("click", async () => {
      save.disabled = true; save.textContent = "Saving…";
      try {
        await window.bvPlatformCall(route + "defaults", { connection_id: r.c.id, ad_account_id: r.a.id, profile_id: wrap.querySelector('[data-sx="profile"]').value || null, pixel_id: wrap.querySelector('[data-sx="pixel"]').value || null });
        closeDrawer(); bvToast("Saved"); done && done();
      } catch (err) { save.disabled = false; save.textContent = "Save"; bvToast("Couldn't save: " + err.message, "err"); }
    });
    wrap.querySelector(".sx-x").focus();
  }

  // ── Automation and alerts: three tabs ─────────────────────────────────────
  const AUTO_TABS = [["alerts", "Notifications"], ["rules", "Ad rules"], ["ai", "AI sales agent"]];
  function buildAutomation(body) {
    const panels = [...body.querySelectorAll(':scope > .panel[data-sec="automation"]')];
    if (panels.length < 2) return;
    panels.forEach((p) => { p.dataset.sxtab = p.id === "killRulesPanel" ? "rules" : p.id === "aiAgentPanel" ? "ai" : "alerts"; });
    const tabs = AUTO_TABS.filter(([id]) => panels.some((p) => p.dataset.sxtab === id));
    if (tabs.length < 2) return;
    const bar = document.createElement("div");
    bar.className = "sx-tabs"; bar.dataset.sec = "automation"; bar.setAttribute("role", "tablist");
    bar.innerHTML = tabs.map(([id, label]) => `<button type="button" role="tab" data-tab="${id}">${label}</button>`).join("");
    body.insertBefore(bar, panels[0]);
    const show = (id) => {
      window.sxAutoTab = id;
      bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === id)));
      panels.forEach((p) => p.classList.toggle("sx-hide", p.dataset.sxtab !== id));
    };
    bar.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));
    show(tabs.some(([id]) => id === window.sxAutoTab) ? window.sxAutoTab : tabs[0][0]);
  }

  // ── Pop-out forms: the existing form opens as a side panel. It is not moved or copied, so its own save code keeps working. ──
  let popClose = null;
  function popDone() {
    document.querySelectorAll(".sx-pop.sx-open").forEach((el) => el.classList.remove("sx-open"));
    document.getElementById("sxShade")?.remove();
    document.removeEventListener("keydown", popKey);
    popClose = null;
  }
  function popKey(e) { if (e.key === "Escape") (popClose || popDone)(); }
  function popOpen(target, title, sub, onClose) {
    popDone();
    let head = target.querySelector(":scope > .sx-pop-h");
    if (!head) {
      head = document.createElement("div"); head.className = "sx-pop-h";
      head.innerHTML = `<div><h2></h2><p></p></div><button type="button" class="sx-x" aria-label="Close">${svg("x")}</button>`;
      target.prepend(head);
    }
    head.querySelector("h2").textContent = title;
    head.querySelector("p").textContent = sub || "";
    popClose = () => { popDone(); onClose?.(); };
    head.querySelector("button").onclick = () => popClose();
    const shade = document.createElement("div"); shade.id = "sxShade"; shade.className = "sx-shade";
    shade.onclick = () => popClose();
    document.body.appendChild(shade);
    target.classList.add("sx-pop", "sx-open");
    target.setAttribute("role", "dialog"); target.setAttribute("aria-label", title);
    document.addEventListener("keydown", popKey);
    (target.querySelector("input:not([type=hidden]),select,textarea") || head.querySelector("button")).focus();
  }
  function popout(target, opts) {
    if (!target || target.dataset.sxPop) return;
    target.dataset.sxPop = "1";
    target.classList.add("sx-pop");
    const bar = document.createElement("div"); bar.className = "sx-pop-bar";
    bar.innerHTML = `${opts.note ? `<span>${opts.note}</span>` : ""}<button type="button" class="sx-btn ${opts.quiet ? "" : "primary"}">${opts.button}</button>`;
    // A panel that is a whole tab section hands its tab to the button row, or the row would show on every tab.
    // The wrapper takes the tab's show and hide, so the row inside keeps its own layout.
    if (target.dataset.sec) {
      const tab = document.createElement("div"); tab.dataset.sec = target.dataset.sec;
      tab.appendChild(bar); target.before(tab);
    } else target.before(bar);
    bar.querySelector("button").addEventListener("click", () => popOpen(target, opts.title || opts.button, opts.sub));
  }

  // ── Tabs inside a section ─────────────────────────────────────────────────
  // list: [id, label, [elements]]
  function tabsFor(body, sec, key, list) {
    const usable = list.filter(([, , els]) => els.filter(Boolean).length);
    if (usable.length < 2) return;
    const bar = document.createElement("div");
    bar.className = "sx-tabs"; bar.dataset.sec = sec; bar.setAttribute("role", "tablist");
    bar.innerHTML = usable.map(([id, label]) => `<button type="button" role="tab" data-tab="${id}">${label}</button>`).join("");
    usable[0][2].find(Boolean).before(bar);
    const show = (id) => {
      window[key] = id;
      bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === id)));
      usable.forEach(([tid, , els]) => els.filter(Boolean).forEach((el) => el.classList.toggle("sx-hide", tid !== id)));
    };
    bar.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));
    show(usable.some(([id]) => id === window[key]) ? window[key] : usable[0][0]);
  }

  // ── Company and team: Team, Media buyers, Payment accounts ────────────────
  function buildCompany(body) {
    const pay = body.querySelector("#transferNamesPanel");
    const buyersPanel = body.querySelector("#buyerForm")?.closest(".panel");
    const team = [...body.querySelectorAll(':scope > .panel[data-sec="business"]')].find((p) => p !== pay && p !== buyersPanel);
    if (buyersPanel && !buyersPanel.querySelector(".sx-buyers")) {
      const rows = (ctx.buyers || []).map((b) => `<tr><td><b>${escH(b.name)}</b></td><td><code>[${escH(b.code)}]</code></td></tr>`).join("");
      if (rows) buyersPanel.insertAdjacentHTML("beforeend", `<div class="sx-scroll sx-buyers"><table class="sx-table"><thead><tr><th>Media buyer</th><th>Code</th></tr></thead><tbody>${rows}</tbody></table></div>`);
    }
    tabsFor(body, "business", "sxCompanyTab", [["team", "Team", [team]], ["buyers", "Media buyers", [buyersPanel]], ["pay", "Payment accounts", [pay]]]);
  }

  // ── Security: sign-in protection lives here ───────────────────────────────
  function moveSignIn(body) {
    const sign = body.querySelector("#securityPanel"), first = body.querySelector("#pinPanel") || body.querySelector("#pwPanel");
    if (sign && first) { sign.dataset.sec = "security"; first.before(sign); }
  }

  // ── Help: a clear way into the support chat ───────────────────────────────
  function enhanceHelp(panel) {
    const card = panel.querySelector(".set-card");
    if (!card || panel.querySelector(".sx-hero")) return;
    const first = card.querySelector(".set-item"), open = first?.querySelector("button");
    if (!open) return;
    first.classList.add("sx-sr"); open.tabIndex = -1;
    const intro = card.previousElementSibling;
    if (intro && !intro.classList.contains("ph") && !intro.querySelector("button,a,input")) intro.classList.add("sx-sr");
    const topics = [["Ad accounts", "Connecting or setting up an ad account."], ["Facebook Page", "Choosing the Page your ads run as."], ["Wallet", "Top-ups and payments."], ["WhatsApp", "Your WhatsApp number and messages."]];
    card.insertAdjacentHTML("beforebegin", `<div class="sx-hero"><h3>How can we help?</h3><p>Start a chat at any time and reply later. Your messages are saved, so you can come back to them.</p><button type="button" class="sx-btn" data-sx="chat">Open support chat</button></div>
      <h4 class="sx-sub">What do you need help with?</h4>
      <div class="sx-topics">${topics.map(([t, d]) => `<button type="button" class="sx-topic" data-sx="chat"><b>${t}</b><span>${d}</span><em>Ask the team</em></button>`).join("")}</div>`);
    panel.querySelectorAll('[data-sx="chat"]').forEach((b) => b.addEventListener("click", () => open.click()));
    if (!card.querySelector(".set-item:not(.sx-sr)")) card.classList.add("sx-sr");
  }

  // Panels fill in after Settings is drawn (and redraw after saving), so this runs again whenever they change.
  function enhance(body) {
    popout(body.querySelector("#inviteForm"), { button: "Invite teammate", sub: "They join only your company.", note: "Invite someone to work with you." });
    popout(body.querySelector("#domAddForm"), { button: "Connect domain", sub: "Use a web address you own.", note: "Show a website on your own address." });
    const pinSave = body.querySelector("#pinSave");
    if (pinSave) popout(body.querySelector("#pinForm"), { button: pinSave.textContent.trim(), title: pinSave.textContent.trim(), sub: "Your Transfer PIN is 4 to 6 digits.", quiet: true });
    popout(body.querySelector("#pwSave")?.parentElement, { button: "Change password", sub: "We check your current password first.", note: "Use a password you do not use anywhere else.", quiet: true });
    const sec = body.querySelector("#secBox");
    if (sec && sec.querySelector("#secVerifyBtn") && !sec.classList.contains("sx-open")) popOpen(sec, "Authenticator app", "A stronger second step when you sign in.", () => bvRenderSecurityPanel());
    const help = body.querySelector("#helpPanel");
    if (help) enhanceHelp(help);
    if (document.getElementById("sxShade") && !document.querySelector(".sx-pop.sx-open")) popDone();
  }

  let watcher = null;

  window.rvSettingsRedesign = function (opts) {
    document.getElementById("sxDrawer")?.remove();
    popDone();
    watcher?.disconnect(); watcher = null;
    if (mobileMq.matches) return;
    const body = document.getElementById("setBody"), wrap = body?.closest(".set-wrap");
    if (!body || !wrap) return;
    ctx = { isAdmin: !!opts?.isAdmin, buyers: opts?.buyers || [] };
    fb = { buyers: [], conns: [], buyer: null, loaded: false };
    wrap.classList.add("sx");
    document.querySelector("#mainContent > .sh")?.classList.add("sx-sr");
    if (["owner", "admin", "buyer"].includes(window.myProfile?.role)) { buildAccounts(body); buildPages(body); }
    moveSignIn(body);
    buildAutomation(body);
    buildCompany(body);
    showHeader(body);
    document.querySelectorAll("#setNav .set-nav-btn").forEach((b) => b.addEventListener("click", () => { if (!b.dataset.link) { popDone(); showHeader(body); } }));
    enhance(body);
    let due = false;
    watcher = new MutationObserver(() => { if (due) return; due = true; setTimeout(() => { due = false; if (body.isConnected) enhance(body); }, 60); });
    watcher.observe(body, { childList: true, subtree: true });
  };
})();
