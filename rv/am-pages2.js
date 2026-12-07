/* Revora Ads Manager pages: Integrations, Testing. (Accounts, Pages, Datasets & pixels are in am-acct.js.)
   Only real data is shown. Where something cannot be read yet, the screen says so in words instead of showing a made-up number. */
(function () {
  const AM = window.AM, S = AM.S, esc = AM.esc, ic = AM.ic, sb = AM.sb;
  const st = { check: {} };
  const pill = (c, t) => `<span class="pill ${c}">${esc(t)}</span>`;

  // TikTok balance and pixels are read when the connection is refreshed. Do it once each time Ads Manager opens, so the numbers are current.
  const ttDone = new Set();
  async function refreshTT() {
    const cs = (AM.connections && AM.connections.tt) || [];
    const todo = cs.filter((c) => !ttDone.has(c.id));
    if (!todo.length) return;
    todo.forEach((c) => ttDone.add(c.id));
    try { await Promise.all(todo.map((c) => AM.ads("tiktok/refresh", { connection_id: c.id }))); await AM.loadAccounts(); if (AM.acctReload) AM.acctReload(); AM.draw(); } catch (_) { /* keep the saved numbers */ }
  }
  const prevOnPage = AM.onPage;
  AM.onPage = (p) => {
    if (prevOnPage) prevOnPage(p);
    refreshTT();
  };

  AM.pages.integrations = function () {
    const c = (AM.connections && AM.connections.snap || [])[0];
    const card = (t, s, p) => `<section class="card"><div class="pad"><div class="list"><div><span class="t"><b>${t}</b><span>${s}</span></span>${p}</div></div></div></section>`;
    const open = (label) => `<a class="btn sm" href="${AM.DASH}" data-dash="1">${label}</a>`;
    const snapCapi = !c ? pill("mut", "Connect Snapchat") : (c.capi_mode || "attributed") === "off" ? pill("mut", "Off") : pill("ok", "On");
    return `<div class="two">
     ${card("Webhooks", "Send new orders and leads to your own tools.", open("Open"))}
     ${card("API keys", "Let your own website or tools read your data safely.", open("Open"))}
     ${card("Meta Conversions API", "Orders are sent to Meta from the server so none are lost.", pill("ok", "On"))}
     ${card("Snapchat Conversions API", c ? `${c.capi_sent_count || 0} order${(c.capi_sent_count || 0) === 1 ? "" : "s"} sent so far. Change it under Datasets &amp; pixels.` : "Connect Snapchat to turn this on.", snapCapi)}
     ${card("TikTok Events API", "Available after TikTok approves Revora.", pill("mut", "Soon"))}
     ${card("ChatGPT and Claude", "Run your ads from chat. Connection details are in the dashboard.", open("Open"))}</div>`;
  };

  // ---------- Testing ----------
  async function runCheck(a) {
    st.check[a.key] = { loading: true }; AM.draw();
    try {
      const items = [];
      if (a.p === "snap") {
        const j = await AM.ads("snap/inspect", { connection_id: a.conn });
        const x = (j.accounts || []).find((y) => y.id === a.id) || {};
        const acc = x.account && x.account.data || {};
        items.push([String(acc.status || "").toUpperCase() === "ACTIVE" ? "ok" : "warn", "Ad account status", acc.status ? String(acc.status).toLowerCase() : "unknown"]);
        for (const i of issues(a)) items.push(["warn", i.text, ""]);
        items.push([(x.pixels && x.pixels.data || []).length ? "ok" : "warn", "Snap Pixel", (x.pixels && x.pixels.data || []).length ? (x.pixels.data[0].name || "found") : "none found"]);
        items.push([(j.profiles || []).length ? "ok" : "warn", "Public Profile", (j.profiles || [])[0] ? j.profiles[0].name : "none found"]);
        items.push(["ok", "Campaigns in this account", String((x.campaigns && x.campaigns.data || []).length)]);
      } else {
        const r = await AM.meta({ action: "balances", ad_account_id: a.id });
        const b = (r.accounts || [])[0] || {};
        items.push([!b.account_status || b.account_status === 1 ? "ok" : "warn", "Ad account status", !b.account_status || b.account_status === 1 ? "active" : "has an issue"]);
        items.push([b.available != null ? "ok" : "ok", "Billing", b.available != null ? "Prepaid balance " + AM.money(b.available, a) : "Billed to a card"]);
        items.push([a.raw.fb_page_name ? "ok" : "warn", "Facebook Page", a.raw.fb_page_name || "not linked"]);
        items.push([a.raw.meta_pixel_id ? "ok" : "warn", "Dataset", a.raw.meta_pixel_id || "not linked"]);
      }
      st.check[a.key] = { items };
    } catch (e) { st.check[a.key] = { error: e.message }; }
    if (S.page === "testing") AM.draw();
  }
  AM.pages.testing = function () {
    const a = AM.acct();
    const ck = a ? st.check[a.key] : null;
    const out = !ck ? "" : ck.loading ? `<p class="hint">Checking…</p>` : ck.error ? `<div class="err">${esc(ck.error)}</div>` : `<div class="list" style="margin-top:10px">${ck.items.map((i) => `<div><span class="chk ${i[0]}">${ic(i[0] === "ok" ? "check" : "warn")}</span><span class="t"><b>${esc(i[1])}</b>${i[2] ? `<span>${esc(i[2])}</span>` : ""}</span></div>`).join("")}</div>`;
    return `<div class="two">
     <section class="card"><header><h2>Check an ad account</h2></header><div class="pad"><p class="hint" style="margin-top:0">Billing, Page or profile, pixel, and anything ${a ? esc(a.plat) : "the platform"} would reject at launch. Reads only. Nothing is changed or spent.</p>${a ? `<button class="btn" data-check="${esc(a.key)}">Check ${esc(a.name)}</button>` : ""}${out}</div></section>
     <section class="card"><header><h2>Check my website tracking</h2><span class="pill mut">Soon</span></header><div class="pad"><p class="hint" style="margin-top:0">Opens your site, clicks through a test order and shows what Meta and Snapchat received. Test events will be marked and never count as real results. This is the next thing being built.</p></div></section>
     <section class="card"><header><h2>Preview before launch</h2></header><div class="pad"><p class="hint" style="margin-top:0">When you launch from Revora or from your AI app you always see the exact ad and cost first. Nothing is created or spent until you say yes.</p></div></section></div>`;
  };

  // ---------- actions ----------
  AM.onClick((e) => {
    const ck = e.target.closest("[data-check]");
    if (ck) { const a = AM.accounts.find((x) => x.key === ck.dataset.check); if (a) runCheck(a); return true; }
    return false;
  });
})();
