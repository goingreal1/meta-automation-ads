/* Revora Ads Manager pages: Accounts, Datasets & pixels, Pages, Integrations, Testing.
   Only real data is shown. Where something cannot be read yet, the screen says so in words instead of showing a made-up number. */
(function () {
  const AM = window.AM, S = AM.S, esc = AM.esc, ic = AM.ic, sb = AM.sb;
  const st = { bal: new Map(), sites: null, check: {}, busy: new Set() };
  const pd = (a) => `<span class="pd ${a.p}" style="display:inline-grid;vertical-align:middle;margin-right:8px">${a.letter}</span>`;
  const pill = (c, t) => `<span class="pill ${c}">${esc(t)}</span>`;
  const snapConn = (a) => a.connection || null;
  const defProfile = (a) => { const c = snapConn(a); return (c && ((c.profiles || []).find((p) => p.id === c.default_profile_id) || (c.profiles || [])[0])) || null; };
  const defPixel = (a) => { const c = snapConn(a), px = a.raw.pixels || []; return px.find((p) => p.id === (c && c.default_pixel_id)) || px[0] || null; };
  const issues = (a) => (a.p === "snap" && a.raw.billing && a.raw.billing.issues) || [];
  const hardIssues = (a) => issues(a).filter((i) => i.code !== "no_pixel");
  const ttPixel = (a) => { const px = a.raw.pixels || []; return px.find((x) => x.id === (a.connection && a.connection.default_pixel_id)) || px[0] || null; };
  const ttProfile = (a) => { const ps = ((a.connection && a.connection.profiles) || []).filter((p) => p.org_id === a.id); return ps.find((p) => p.id === (a.connection && a.connection.default_profile_id)) || ps[0] || null; };
  const ttFunds = (a) => { const b = a.raw.balance; return b ? Number(b.available) || 0 : null; };
  const ttReady = (a) => !!(ttPixel(a) && ttProfile(a)) && ttFunds(a) !== 0;
  const emptyCard = `<section class="card" style="padding:28px"><h2 class="h3">No ad account yet</h2><p class="sub4" style="margin:8px 0 16px">Connect Facebook or Snapchat in your Revora dashboard, then come back here.</p><a class="btn pri" href="${AM.DASH}" data-dash="1">Open the Revora dashboard</a></section>`;

  async function loadBalance(a) {
    if (a.p !== "meta" || st.bal.has(a.id)) return;
    st.bal.set(a.id, { loading: true });
    try { const r = await AM.meta({ action: "balances", ad_account_id: a.id }); st.bal.set(a.id, r.accounts && r.accounts[0] ? r.accounts[0] : { error: "No balance returned." }); }
    catch (e) { st.bal.set(a.id, { error: e.message }); }
    if (S.page === "accounts") AM.draw();
  }
  async function loadSites() {
    if (st.sites) return;
    st.sites = { loading: true };
    const { data, error } = await sb.from("sites").select("id,name,slug,status,settings").order("created_at", { ascending: false });
    st.sites = error ? { error: error.message } : { rows: data || [] };
    if (S.page === "pixels") AM.draw();
  }
  // TikTok balance and pixels are read when the connection is refreshed. Do it once each time Ads Manager opens, so the numbers are current.
  const ttDone = new Set();
  async function refreshTT() {
    const cs = (AM.connections && AM.connections.tt) || [];
    const todo = cs.filter((c) => !ttDone.has(c.id));
    if (!todo.length) return;
    todo.forEach((c) => ttDone.add(c.id));
    try { await Promise.all(todo.map((c) => AM.ads("tiktok/refresh", { connection_id: c.id }))); await AM.loadAccounts(); AM.draw(); } catch (_) { /* keep the saved numbers */ }
  }
  const prevOnPage = AM.onPage;
  AM.onPage = (p) => {
    if (prevOnPage) prevOnPage(p);
    refreshTT();
    if (p === "accounts") AM.accounts.forEach(loadBalance);
    if (p === "pixels") loadSites();
  };

  // ---------- Accounts ----------
  AM.pages.accounts = function () {
    if (!AM.accounts.length) return emptyCard;
    const a0 = AM.acct();
    const row = (a) => {
      let status, bill, page, pix;
      if (a.p === "meta") {
        const b = st.bal.get(a.id);
        status = a.raw.fb_page_name ? pill("ok", "Ready") : pill("warn", "Finish setup");
        bill = b && b.available != null ? `Prepaid · ${AM.money(b.available, a)}` : b && b.error ? "Could not read" : b && !b.loading ? (a.raw.billing_mode ? esc(a.raw.billing_mode) : "Card") : "Checking…";
        page = a.raw.fb_page_name ? esc(a.raw.fb_page_name) : "Not linked";
        pix = a.raw.meta_pixel_id ? "Dataset " + esc(a.raw.meta_pixel_id) : "Not linked";
      } else if (a.p === "tt") {
        const f = ttFunds(a), pr = ttProfile(a), px = ttPixel(a);
        status = !pr || !px ? pill("warn", "Finish setup") : f === 0 ? pill("warn", "Add funds") : pill("ok", "Ready");
        bill = f == null ? "Could not read" : f > 0 ? "Balance " + AM.money(f, a) : "No funds yet";
        page = pr ? esc(pr.name) + " (profile)" : "Not found"; pix = px ? esc(px.name) : "None yet";
      } else {
        const hi = hardIssues(a);
        status = hi.length ? pill("warn", "Finish setup") : pill("ok", "Ready");
        bill = hi.length ? esc(hi[0].text.split(".")[0]) : a.raw.billing && a.raw.billing.billing_type ? esc(String(a.raw.billing.billing_type).toLowerCase().replace(/^\w/, (c) => c.toUpperCase())) : "Ready";
        const pr = defProfile(a), px = defPixel(a);
        page = pr ? esc(pr.name) + " (profile)" : "Not found"; pix = px ? esc(px.name || px.id) : "None yet";
      }
      return `<tr><td class="l">${pd(a)}<b>${esc(a.name)}</b></td><td class="l">${esc(a.plat)}</td><td class="l">${esc(a.cur.trim())} ${esc(a.curName)}</td><td class="l">${status}</td><td class="l">${bill}</td><td class="l">${page}</td><td class="l">${pix}</td><td><button class="btn sm" data-a="${esc(a.key)}" data-p="campaigns">Open</button></td></tr>`;
    };
    const hi = a0 && a0.p === "snap" ? issues(a0) : [];
    const defaults = a0 && a0.p === "snap" ? (() => {
      const c = a0.connection, px = a0.raw.pixels || [];
      return `<section class="card"><header><h2>Defaults for ${esc(a0.name)}</h2></header><div class="pad list">
        <div><span class="t"><b>Snapchat ad account</b><span>Used when you launch from Revora without choosing one.</span></span><select class="sel-s" data-snapdef="ad_account_id" aria-label="Default ad account">${(c.ad_accounts || []).map((x) => `<option value="${esc(x.id)}"${x.id === (c.default_ad_account_id || a0.id) ? " selected" : ""}>${esc(x.name)} (${esc(x.currency || "")})</option>`).join("")}</select></div>
        <div><span class="t"><b>Public Profile</b><span>${esc((defProfile(a0) || {}).name || "None found for this account")}. Every Snap ad needs one.</span></span></div>
        <div><span class="t"><b>Snap Pixel</b><span>${px.length ? esc((defPixel(a0) || {}).name || "") + " tracks your website." : "No pixel yet. Create one in Snap Ads Manager, then press Refresh in Settings."}</span></span></div>
        <div><span class="t"><b>Time zone and currency</b><span>Set by Snapchat for this account: ${esc(a0.curName)} (${esc(a0.cur.trim())}).</span></span></div></div></section>`;
    })() : a0 && a0.p === "tt" ? (() => {
      const pr = ttProfile(a0), px = ttPixel(a0), ps = (a0.connection.profiles || []).filter((x) => x.org_id === a0.id);
      return `<section class="card"><header><h2>Defaults for ${esc(a0.name)}</h2></header><div class="pad list">
        <div><span class="t"><b>TikTok profile</b><span>${pr ? esc(pr.name) + (pr.username ? " (@" + esc(pr.username) + ")" : "") + ". Your ads run as this profile." : "None found for this account. Every TikTok ad needs one."}</span></span></div>
        <div><span class="t"><b>TikTok pixel</b><span>${px ? esc(px.name) + (px.active ? " is receiving events." : " has not received any events yet.") : "No pixel yet. Create one in TikTok Ads Manager, then reopen this screen."}</span></span></div>
        <div><span class="t"><b>Business Center</b><span>${a0.raw.org_name ? esc(a0.raw.org_name) : "Not linked"}${ps.length > 1 ? " · " + ps.length + " profiles available" : ""}</span></span></div>
        <div><span class="t"><b>Time zone and currency</b><span>Set by TikTok for this account: ${esc(a0.raw.timezone || "")} ${esc(a0.curName)} (${esc(a0.cur.trim())}).</span></span></div></div></section>`;
    })() : a0 ? `<section class="card"><header><h2>Defaults for ${esc(a0.name)}</h2></header><div class="pad list">
        <div><span class="t"><b>Facebook Page</b><span>${esc(a0.raw.fb_page_name || "Not linked")}${a0.raw.ig_username ? " · Instagram @" + esc(a0.raw.ig_username) : ""}</span></span></div>
        <div><span class="t"><b>Dataset</b><span>${a0.raw.meta_pixel_id ? esc(a0.raw.meta_pixel_id) + " tracks your website." : "Not linked yet."}</span></span></div>
        <div><span class="t"><b>Time zone and currency</b><span>Set by Meta for this account: ${esc(a0.curName)} (${esc(a0.cur.trim())}).</span></span></div></div></section>` : "";
    const billing = a0 ? (a0.p === "tt" ? (() => {
        const b = a0.raw.balance, f = ttFunds(a0);
        const line = f == null ? [false, "Balance not available", "TikTok did not return the balance. Open Accounts again in a moment."]
          : f > 0 ? [true, "Balance " + AM.money(f, a0), "Charged by TikTok in " + a0.curName + (b.latest_recharge_time ? ". Last top-up " + b.latest_recharge_time + "." : ".")]
          : [false, "No funds on this account", "TikTok shows nothing until money is added. Add funds in TikTok Ads Manager under Billing."];
        return `<section class="card"><header><h2>Billing</h2></header><div class="pad list"><div><span class="chk ${line[0] ? "ok" : "warn"}">${ic(line[0] ? "check" : "warn")}</span><span class="t"><b>${esc(line[1])}</b><span>${esc(line[2])}</span></span></div></div></section>`;
      })() : a0.p === "snap" ? `<section class="card"><header><h2>Billing</h2></header><div class="pad list">${hi.length ? hi.map((i) => `<div><span class="chk warn">${ic("warn")}</span><span class="t"><b>${esc(i.text)}</b></span></div>`).join("") : `<div><span class="chk ok">${ic("check")}</span><span class="t"><b>Billing looks ready</b><span>Charged by Snapchat in ${esc(a0.curName)}.</span></span></div>`}</div></section>`
      : (() => { const b = st.bal.get(a0.id); return `<section class="card"><header><h2>Billing</h2></header><div class="pad list"><div><span class="chk ${b && b.error ? "warn" : "ok"}">${ic(b && b.error ? "warn" : "check")}</span><span class="t"><b>${b && b.available != null ? "Prepaid balance " + AM.money(b.available, a0) : b && b.error ? "Balance not available" : b && b.loading ? "Checking balance…" : "Billed to a card"}</b><span>${b && b.error ? esc(b.error) : "Read live from Meta."}</span></span></div></div></section>`; })()) : "";
    return `<div class="bar"><span class="sp"></span><a class="btn pri" href="${AM.DASH}" data-dash="1">${ic("plus")}Link an ad account</a></div>
    <div class="tw"><table class="ev" style="min-width:820px"><thead><tr><th>Ad account</th><th>Platform</th><th>Currency</th><th>Status</th><th>Billing</th><th>Page or profile</th><th>Pixel or dataset</th><th></th></tr></thead><tbody>
    ${AM.accounts.map(row).join("")}
    ${AM.accounts.some((a) => a.p === "tt") ? "" : `<tr><td class="l"><span class="pd tt" style="display:inline-grid;vertical-align:middle;margin-right:8px">T</span><b>TikTok</b></td><td class="l">TikTok</td><td class="l">—</td><td class="l">${pill("mut", "Not connected")}</td><td class="l">—</td><td class="l">—</td><td class="l">—</td><td></td></tr>`}</tbody></table></div>
    <div class="two">${defaults}${billing}</div>`;
  };

  // ---------- Datasets & pixels ----------
  AM.pages.pixels = function () {
    if (!AM.accounts.length) return emptyCard;
    const snaps = AM.accounts.filter((a) => a.p === "snap"), metas = AM.accounts.filter((a) => a.p === "meta");
    const conns = [...new Map(snaps.map((a) => [a.connection.id, a.connection])).values()];
    const c = conns[0];
    const pxIds = c ? (snaps.flatMap((a) => a.raw.pixels || [])) : [];
    const metaCard = metas.length ? `<section class="card"><header><h2>Meta datasets</h2></header><div class="pad"><table class="ev"><thead><tr><th>Ad account</th><th>Dataset</th></tr></thead><tbody>${metas.map((a) => `<tr><td>${esc(a.name)}</td><td>${a.raw.meta_pixel_id ? esc(a.raw.meta_pixel_id) : "Not linked"}</td></tr>`).join("")}</tbody></table><p class="hint">Orders are also sent to Meta from the server so none are lost. Event counts are in Meta Events Manager.</p></div></section>` : "";
    const when = c && c.capi_last_event_at ? new Date(c.capi_last_event_at).toLocaleString() : "";
    const snapCard = snaps.length ? `<section class="card"><header><h2>Snapchat pixels</h2></header><div class="pad"><table class="ev"><thead><tr><th>Pixel</th><th>Ad account</th></tr></thead><tbody>${snaps.flatMap((a) => (a.raw.pixels || []).map((p) => `<tr><td>${esc(p.name || p.id)}</td><td>${esc(a.name)}</td></tr>`)).join("") || `<tr><td colspan="2">No pixel yet. Create one in Snap Ads Manager, then press Refresh in Settings.</td></tr>`}</tbody></table>
      <p class="hint">${c && c.capi_sent_count ? `${c.capi_sent_count} purchase${c.capi_sent_count === 1 ? "" : "s"} sent to Snapchat from the server${when ? ", last " + esc(when) : ""}.` : "No purchase sent to Snapchat from the server yet."}</p></div></section>` : "";
    const capi = c ? `<div><span class="t"><b>Match orders to Snapchat ads</b><span>Orders that came from a Snapchat ad are also sent from the server. Snapchat counts each order once.</span></span><select class="sel-s" data-snapdef="capi_mode" aria-label="Match orders"${pxIds.length ? "" : " disabled"}>
        ${[["attributed", "Only orders from a Snapchat ad (recommended)"], ["all", "Every order"], ["off", "Off"]].map((o) => `<option value="${o[0]}"${(c.capi_mode || "attributed") === o[0] ? " selected" : ""}>${o[1]}</option>`).join("")}</select></div>` : "";
    const sites = st.sites;
    const siteRows = !sites || sites.loading ? `<div><span class="t"><b>Loading your websites…</b></span></div>` : sites.error ? `<div><span class="t"><b>Could not load your websites</b><span>${esc(sites.error)}</span></span></div>` : !sites.rows.length ? `<div><span class="t"><b>No website yet</b><span>Build one in the Revora dashboard, then switch the pixel on here.</span></span></div>`
      : sites.rows.map((s) => { const on = !!(s.settings && s.settings.snap_pixel); return `<div><span class="t"><b>Snap pixel on ${esc(s.name)}</b><span>${esc(s.slug)}.revoracrm.app · one switch, no code. Sends page views and purchases to Snapchat.</span></span><button class="sw${on ? " on" : ""}" data-sitepix="${esc(s.id)}" aria-label="Snap pixel on ${esc(s.name)}"${pxIds.length && !st.busy.has(s.id) ? "" : " disabled"}></button></div>`; }).join("");
    const tts = AM.accounts.filter((a) => a.p === "tt");
    const ttCard = tts.length ? `<section class="card"><header><h2>TikTok pixels</h2></header><div class="pad"><table class="ev"><thead><tr><th>Pixel</th><th>Ad account</th><th>Events</th></tr></thead><tbody>${tts.flatMap((a) => (a.raw.pixels || []).map((p) => `<tr><td>${esc(p.name)}<br><small class="hint">${esc(p.code || "")}</small></td><td>${esc(a.name)}</td><td>${p.active ? pill("ok", "Receiving") : pill("mut", "No events yet")}</td></tr>`)).join("") || `<tr><td colspan="3">No pixel yet. Create one in TikTok Ads Manager, then reopen this screen.</td></tr>`}</tbody></table>
      <p class="hint">Connecting this pixel to your website and orders is the next step. Until then TikTok cannot count purchases.</p></div></section>` : "";
    return `<div class="two">${metaCard}${snapCard}${ttCard}</div>
    <section class="card"><header><h2>Your website</h2></header><div class="pad list">${siteRows}${capi}
      ${!pxIds.length && snaps.length ? `<div><span class="t"><b>You need a Snap pixel first</b><span>Create one in Snap Ads Manager, then press Refresh in Settings. The switches turn on after that.</span></span></div>` : ""}</div></section>`;
  };

  // ---------- Pages ----------
  AM.pages.pages = function () {
    if (!AM.accounts.length) return emptyCard;
    const rows = [];
    AM.accounts.filter((a) => a.p === "meta" && a.raw.fb_page_name).forEach((a) => rows.push(`<tr><td>${pd(a)}<b>${esc(a.raw.fb_page_name)}</b></td><td>Facebook Page</td><td>${a.raw.ig_username ? "@" + esc(a.raw.ig_username) : "—"}</td><td>${esc(a.name)}</td><td>${pill("ok", "Ready")}</td></tr>`));
    const seen = new Set();
    AM.accounts.filter((a) => a.p === "snap").forEach((a) => (a.connection.profiles || []).forEach((p) => { const k = a.id + p.id; if (seen.has(k)) return; seen.add(k); rows.push(`<tr><td>${pd(a)}<b>${esc(p.name)}</b></td><td>Snapchat Public Profile</td><td>—</td><td>${esc(a.name)}</td><td>${pill("ok", "Ready")}</td></tr>`); }));
    AM.accounts.filter((a) => a.p === "tt").forEach((a) => ((a.connection.profiles || []).filter((p) => p.org_id === a.id)).forEach((p) => rows.push(`<tr><td>${pd(a)}<b>${esc(p.name)}</b></td><td>TikTok profile</td><td>${p.username ? "@" + esc(p.username) : "—"}</td><td>${esc(a.name)}</td><td>${pill("ok", "Ready")}</td></tr>`)));
    return `<div class="bar"><span class="sp"></span><a class="btn pri" href="${AM.DASH}" data-dash="1">${ic("plus")}Link a Page</a></div>
    <div class="tw"><table class="ev" style="min-width:640px"><thead><tr><th>Name</th><th>Type</th><th>Instagram</th><th>Used by</th><th>Status</th></tr></thead><tbody>${rows.join("") || `<tr><td colspan="5">No Page or profile found yet.</td></tr>`}</tbody></table></div>`;
  };

  // ---------- Integrations ----------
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
    const sp = e.target.closest("[data-sitepix]");
    if (sp) {
      const id = sp.dataset.sitepix, row = st.sites && st.sites.rows && st.sites.rows.find((x) => x.id === id);
      if (!row || st.busy.has(id)) return true;
      const was = row.settings || {}, on = !was.snap_pixel;
      st.busy.add(id); row.settings = { ...was, snap_pixel: on }; AM.draw();
      sb.from("sites").update({ settings: { ...was, snap_pixel: on } }).eq("id", id).then(({ error }) => {
        st.busy.delete(id);
        if (error) { row.settings = was; AM.toast("Could not save that. " + error.message); } else AM.toast(on ? "Snap pixel is on for " + row.name + "." : "Snap pixel is off for " + row.name + ".");
        AM.draw();
      });
      return true;
    }
    return false;
  });
  AM.onChange((e) => {
    const s = e.target.closest && e.target.closest("[data-snapdef]");
    if (!s) return false;
    const a = AM.acct(), c = a && a.connection; if (!c) return true;
    const field = s.dataset.snapdef, body = { connection_id: c.id, [field]: s.value };
    s.disabled = true;
    AM.ads("snap/defaults", body).then(() => { c[field === "capi_mode" ? "capi_mode" : "default_ad_account_id"] = s.value; AM.toast("Saved."); }).catch((err) => AM.toast(err.message)).finally(() => { s.disabled = false; AM.draw(); });
    return true;
  });

  // ---------- TikTok: setup check (results and launching come in the next steps) ----------
  function ttPanel(a) {
    const pr = ttProfile(a), px = ttPixel(a), f = ttFunds(a), b = a.raw.balance;
    const item = (ok, t, sub, go) => `<div><span class="chk ${ok ? "ok" : "warn"}">${ic(ok ? "check" : "warn")}</span><span class="t"><b>${esc(t)}</b><span>${esc(sub)}</span></span>${go ? `<button class="btn sm" data-p="${go}">Open</button>` : ""}</div>`;
    return `<section class="card" style="padding:22px"><h2 class="h3">${esc(a.name)} on TikTok</h2>
      <p class="sub4" style="margin:6px 0 14px">This is what TikTok has ready for ${esc(a.name)}. Launching and results appear here next.</p>
      <div class="list">
        ${item(!!pr, pr ? "Profile: " + pr.name : "No TikTok profile found", pr ? "Your ads will run as this profile." : "Every TikTok ad needs a profile to run as.", "pages")}
        ${item(!!px, px ? "Pixel: " + px.name : "No pixel yet", px ? (px.active ? "It is receiving events from your website." : "It has not received any events yet. Connecting it to your website is next.") : "Create one in TikTok Ads Manager, then reopen this screen.", "pixels")}
        ${item(f != null && f > 0, f == null ? "Balance not available" : f > 0 ? "Balance " + AM.money(f, a) : "No funds on this account", f == null ? "TikTok did not return the balance just now." : f > 0 ? "Ads can run until it is used up." : "TikTok will not show ads until money is added in TikTok Ads Manager, Billing.", "accounts")}
        ${item(String(a.raw.status).toUpperCase() === "ACTIVE", "Account " + (String(a.raw.status).toUpperCase() === "ACTIVE" ? "is active" : "is not active"), (a.raw.org_name ? a.raw.org_name + " · " : "") + a.curName + " (" + a.cur.trim() + ")", "")}
      </div></section>`;
  }
  ["overview", "campaigns"].forEach((k) => { const f = AM.pages[k]; AM.pages[k] = function () { const a = AM.acct(); return a && a.p === "tt" ? ttPanel(a) : f ? f() : ""; }; });
})();
