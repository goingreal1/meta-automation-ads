/* Revora Ads Manager pages. Overview and Campaigns (Meta + Snapchat, with on/off switches) live here.
   Numbers are always shown in the money of the ad account they belong to (naira for Meta here, dollars for a USD Snapchat account). Never mixed. */
(function () {
  // How a TikTok ad account pays, from what TikTok reports: prepaid if it ever held a balance, card if it has spent without one. Never blocks ads.
  const ttBilling = (raw) => { const b = (raw && raw.balance) || {}, avail = b.available != null ? Number(b.available) : null;
    const prepaid = Number(b.cash) > 0 || Number(b.grant) > 0 || !!b.first_recharge_time || !!b.latest_recharge_time || avail > 0;
    return prepaid ? { mode: "prepaid", balance: avail, empty: avail === 0 } : Number(raw && raw.spent_lifetime) > 0 ? { mode: "card", balance: avail, empty: false } : { mode: "unknown", balance: avail, empty: false }; };
  if (window.AM) window.AM.ttBilling = ttBilling;
  const AM = window.AM, S = AM.S, esc = AM.esc, ic = AM.ic;
  const store = new Map(); // "accountKey|range" -> { d, at, loading, err }
  const money = (v, a, dec) => AM.money(v, a, dec), num = AM.num;
  const sum = (arr) => arr.reduce((x, y) => x + y, 0);

  const PRESETS = {
    Simple: ["spend", "res", "cpr", "pv", "roas"],
    Performance: ["res", "cpr", "spend", "reach", "imp", "freq", "clk", "ctr", "pv", "cpv", "roas"],
    "Website funnel": ["spend", "pv", "cpv", "vc", "atc", "cpa", "co", "pur", "cpp", "val", "roas"],
    Delivery: ["bud", "spend", "reach", "imp", "freq", "cpm", "clk", "ctr"],
  };
  const PRESET_NAMES = [["Simple", "Simple view"], ["Performance", "All performance"], ["Website funnel", "Website funnel"], ["Delivery", "Delivery"]];
  const COL = { res: "Results", cpr: "Cost per result", spend: "Amount spent", reach: "Reach", imp: "Impressions", freq: "Frequency", pv: "Page views", cpv: "Cost per page view", roas: "ROAS", vc: "View content", atc: "Add to cart", cpa: "Cost per add to cart", co: "Checkout", pur: "Purchases", cpp: "Cost per purchase", val: "Purchase value", bud: "Budget", cpm: "CPM" };
  const label = (k, a) => k === "clk" ? (a.p === "snap" ? "Swipes" : a.p === "tt" ? "Clicks" : "Link clicks") : k === "ctr" ? (a.p === "snap" ? "Swipe-up rate" : "CTR (link)") : COL[k];

  // ---------- turn a Meta or Snapchat row into one shape ----------
  function norm(r, kind, byId) {
    const eff = String(r.effective_status || r.status || "").toUpperCase();
    const parent = kind === "adset" ? byId.camp.get(r.campaign_id) : kind === "ad" ? (byId.set.get(r.adset_id) || byId.camp.get(r.campaign_id)) : null;
    return { id: r.id, kind, n: r.name || "(no name)", on: String(r.status || "").toUpperCase() === "ACTIVE", eff, parent: parent || "", rl: r.result_label || "",
      spend: +r.spend || 0, res: +r.results || 0, reach: +r.reach || 0, imp: +r.impressions || 0, clk: +r.clicks || 0, pv: +r.landing_page_views || 0, atc: +r.add_to_cart || 0, vc: +r.view_content || 0,
      co: +r.initiate_checkout || 0, pur: +r.purchases || 0, val: +r.purchase_value || 0, bud: r.daily_budget || 0, start: r.start_time || null, raw: r };
  }
  function stText(r, a) {
    const e = r.eff;
    if (!r.on || /PAUSED|ARCHIVED|DELETED/.test(e)) return ["Off", "mut", "Switched off"];
    if (/OUT_OF_FUNDS/.test(e)) return ["Out of funds", "warn", "Add money in " + a.plat + " Ads Manager, Billing"];
    if (/PENDING|IN_PROCESS|PREAPPROVED/.test(e)) return ["In review", "warn", a.plat + " is checking it"];
    if (/DISAPPROVED|WITH_ISSUES|REJECT/.test(e)) return ["Needs attention", "bad", "Open it in " + a.plat + " to see why"];
    if (e === "SCHEDULED" || (r.start && Date.parse(r.start) > Date.now())) return ["Scheduled", "blue", r.start ? "Starts " + new Date(r.start).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""];
    return ["Active", "ok", r.bud ? money(r.bud, a) + " / day" : "Running"];
  }
  const ratio = (x, y) => (y ? x / y : null);
  function mval(k, r, a) {
    const dash = "—", dd = a.dec ? 2 : 0;
    switch (k) {
      case "res": return r.res ? num(r.res) : dash;
      case "cpr": return r.res ? money(r.spend / r.res, a, dd) : dash;
      case "spend": return money(r.spend, a);
      case "reach": return r.reach ? num(r.reach) : dash;
      case "imp": return r.imp ? num(r.imp) : dash;
      case "freq": return r.reach ? (r.imp / r.reach).toFixed(2) : dash;
      case "clk": return r.clk ? num(r.clk) : dash;
      case "ctr": return r.imp ? (r.clk / r.imp * 100).toFixed(2) + "%" : dash;
      case "pv": return r.pv ? num(r.pv) : dash;
      case "cpv": return r.pv ? money(r.spend / r.pv, a, dd) : dash;
      case "roas": return r.spend && r.val ? (r.val / r.spend).toFixed(2) + "×" : dash;
      case "vc": return r.vc ? num(r.vc) : dash;
      case "atc": return r.atc ? num(r.atc) : dash;
      case "cpa": return r.atc ? money(r.spend / r.atc, a, dd) : dash;
      case "co": return r.co ? num(r.co) : dash;
      case "pur": return r.pur ? num(r.pur) : dash;
      case "cpp": return r.pur ? money(r.spend / r.pur, a, dd) : dash;
      case "val": return r.val ? money(r.val, a) : dash;
      case "bud": return r.bud ? money(r.bud, a) : dash;
      case "cpm": return r.imp ? money(r.spend / r.imp * 1000, a, dd) : dash;
    }
    return dash;
  }
  function totals(rows) { const t = { spend: 0, res: 0, reach: 0, imp: 0, clk: 0, pv: 0, atc: 0, vc: 0, co: 0, pur: 0, val: 0 }; rows.forEach((r) => Object.keys(t).forEach((k) => { t[k] += r[k] || 0; })); return t; }

  // ---------- loading ----------
  const ymd = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  function dayRange() {
    const n = { today: 1, yesterday: 1, last3: 3, last7: 7, last30: 30, lifetime: 30 }[S.range] || 7, end = new Date();
    if (S.range === "yesterday") end.setDate(end.getDate() - 1);
    const start = new Date(end); start.setDate(start.getDate() - (n - 1));
    return { since: ymd(start), until: ymd(end) };
  }
  function build(list) {
    const camp = new Map((list.campaigns || []).map((c) => [c.id, c.name])), set = new Map((list.adsets || []).map((c) => [c.id, c.name]));
    const by = { camp, set };
    return { campaigns: (list.campaigns || []).map((r) => norm(r, "campaign", by)), adsets: (list.adsets || []).map((r) => norm(r, "adset", by)), ads: (list.ads || []).map((r) => norm(r, "ad", by)) };
  }
  async function loadMeta(a) {
    const { since, until } = dayRange();
    const [list, daily] = await Promise.all([
      AM.meta({ action: "list", ad_account_id: a.id, range: S.range, status: "all" }),
      AM.meta({ action: "daily", ad_account_id: a.id, since, until }).catch(() => null),
    ]);
    const d = build(list);
    const byDay = new Map();
    for (const r of (daily && daily.rows) || []) {
      const x = byDay.get(r.date) || { day: r.date, spend: 0, results: 0, reach: 0, page_views: 0, val: 0 };
      x.spend += +r.spend || 0; x.results += +r.purchases || 0; x.reach += +r.reach || 0; x.page_views += +r.landing_page_views || 0; x.val += +r.purchase_value || 0;
      byDay.set(r.date, x);
    }
    d.daily = [...byDay.values()].sort((x, y) => x.day < y.day ? -1 : 1).map((x) => ({ ...x, roas: x.spend ? x.val / x.spend : 0 }));
    d.stale = !!list.stale; d.staleWhy = list.stale_reason || "";
    return d;
  }
  async function loadSnap(a) {
    const j = await AM.ads("snap/manager", { connection_id: a.conn, ad_account_id: a.id, range: S.range });
    const d = build(j);
    d.daily = j.daily || []; d.note = j.note || ""; d.statsError = j.stats_error || "";
    return d;
  }
  async function loadTT(a) {
    const j = await AM.ads("tiktok/manager", { connection_id: a.conn, ad_account_id: a.id, range: S.range });
    const d = build(j);
    d.daily = j.daily || []; d.note = j.note || ""; d.statsError = j.stats_error || "";
    return d;
  }
  const key = () => (AM.acct() ? AM.acct().key : "") + "|" + S.range;
  async function ensure(force) {
    const a = AM.acct(); if (!a || !["overview", "campaigns"].includes(S.page)) return;
    const k = key(), cur = store.get(k);
    if (cur && !force && (cur.loading || (!cur.err && Date.now() - cur.at < 90000))) return;
    store.set(k, { ...(cur || {}), loading: true, err: null });
    AM.draw();
    try { const d = a.p === "meta" ? await loadMeta(a) : a.p === "tt" ? await loadTT(a) : await loadSnap(a); store.set(k, { d, at: Date.now(), loading: false, err: null }); }
    catch (e) { store.set(k, { ...(store.get(k) || {}), loading: false, err: e.message || "Could not load." }); }
    if (key() === k) AM.draw();
  }
  AM.onPage = () => ensure(false);
  AM.onAccount = () => ensure(false);
  AM.onRange = () => ensure(false);
  const cur = () => store.get(key()) || {};

  // ---------- small drawings ----------
  function spark(arr, w = 150, h = 34) {
    if (!arr || arr.length < 2) return "";
    const mx = Math.max(...arr, 1e-9), mn = Math.min(...arr), sx = w / (arr.length - 1);
    const pts = arr.map((v, i) => [i * sx, h - 3 - ((v - mn) / ((mx - mn) || 1)) * (h - 8)]);
    return `<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="var(--chart1)" stroke-width="2" stroke-linejoin="round" points="${pts.map((p) => p.join(",")).join(" ")}"/></svg>`;
  }
  function chart(a, daily, k) {
    const arr = daily.map((x) => +x[k] || 0), w = 760, h = 240, pl = 52, pr = 12, pt = 14, pb = 26;
    if (arr.length < 2) return `<p class="hint" style="padding:60px 0;text-align:center">Pick a longer date range to see the trend by day.</p>`;
    const mx = Math.max(...arr) * 1.15 || 1, x = (i) => pl + i * (w - pl - pr) / (arr.length - 1), y = (v) => pt + (h - pt - pb) * (1 - v / mx);
    const fmt = (v) => k === "spend" ? a.cur.trim() + (v >= 1000 ? Math.round(v / 1000) + "k" : v.toFixed(a.dec ? 1 : 0)) : v >= 100 ? String(Math.round(v)) : v.toFixed(k === "roas" ? 1 : 0);
    let g = ""; for (let i = 0; i <= 4; i++) { const v = mx * i / 4; g += `<line x1="${pl}" x2="${w - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line2)"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${fmt(v)}</text>`; }
    const pts = arr.map((v, i) => x(i) + "," + y(v)).join(" "), area = `${x(0)},${y(0)} ${pts} ${x(arr.length - 1)},${y(0)}`;
    const lab = (d) => { const t = new Date(d + "T12:00:00"); return isNaN(t) ? d : arr.length <= 8 ? t.toLocaleDateString("en-US", { weekday: "short" }) : t.getDate() + "/" + (t.getMonth() + 1); };
    const step = Math.ceil(arr.length / 8);
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(k)} by day">${g}<polygon points="${area}" fill="var(--chart1)" opacity=".1"/><polyline points="${pts}" fill="none" stroke="var(--chart1)" stroke-width="2.4" stroke-linejoin="round"/>${arr.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="var(--panel)" stroke="var(--chart1)" stroke-width="2"/>`).join("")}${daily.map((d, i) => i % step ? "" : `<text x="${x(i)}" y="${h - 6}" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(lab(d.day))}</text>`).join("")}</svg>`;
  }

  // ---------- states ----------
  function emptyState() {
    return `<section class="card" style="padding:28px"><h2 class="h3">No ad account yet</h2><p class="sub4" style="margin:8px 0 16px">Connect Facebook or Snapchat in your Revora dashboard, then come back here. Your ad accounts show up on their own.</p><a class="btn pri" href="${AM.DASH}" data-dash="1">Open the Revora dashboard</a></section>`;
  }
  function loadingState() { return `<div class="card pad"><div class="skel" style="width:40%;margin-bottom:12px"></div><div class="skel" style="width:70%;margin-bottom:12px"></div><div class="skel" style="width:55%"></div></div>`; }
  function errorState(c) { return `<div class="err">${esc(c.err)} <button class="btn sm" data-retry style="margin-left:8px">Try again</button></div>`; }
  const periodText = () => ({ today: "today", yesterday: "yesterday", last3: "in the last 3 days", last7: "this week", last30: "this month", lifetime: "so far" }[S.range]);

  // ---------- Overview ----------
  AM.pages.overview = function () {
    const a = AM.acct(); if (!a) return emptyState();
    const c = cur(); if (c.err && !c.d) return errorState(c); if (!c.d) return loadingState();
    const d = c.d, rows = d.campaigns, t = totals(rows);
    const roas = t.spend && t.val ? (t.val / t.spend).toFixed(2) : null;
    const headline = t.spend > 0 ? `You spent <b>${money(t.spend, a)}</b> and got <b>${num(t.pur)} purchase${t.pur === 1 ? "" : "s"}</b> ${periodText()}.` : `You have not spent anything ${periodText()}.`;
    const sub = t.pur ? `That is ${mval("cpp", t, a)} per purchase.${roas ? ` Every ${a.cur.trim()}1 you spent brought back ${a.cur.trim()}${roas}.` : ""}` : t.spend > 0 ? "No purchases came from these ads in this period yet." : "Switch a campaign on, or launch one from the Revora dashboard.";
    const mk = ["spend", "results", "page_views"].includes(S.metric) ? S.metric : "spend";
    const series = (k) => (d.daily || []).map((x) => +x[k] || 0);
    // What to do next: only things that are true in the data.
    const todo = [];
    for (const r of rows.filter((x) => x.on && /PENDING|IN_PROCESS/.test(x.eff))) todo.push([r.n + " is in review", a.plat + " is checking it. Nothing to do yet."]);
    for (const r of rows.filter((x) => x.on && /DISAPPROVED|WITH_ISSUES|REJECT/.test(x.eff))) todo.push([r.n + " needs attention", a.plat + " did not approve something in it.", "Open", "campaigns"]);
    for (const r of rows.filter((x) => !x.on && x.pur > 0)) todo.push([r.n + " is switched off", `It got ${r.pur} purchase${r.pur === 1 ? "" : "s"} for ${money(r.spend, a)}. Turn it on to keep going.`, "Open", "campaigns"]);
    for (const r of rows.filter((x) => x.eff === "SCHEDULED" || (x.on && x.start && Date.parse(x.start) > Date.now()))) todo.push([r.n + " is scheduled", "It goes live " + new Date(r.start).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) + ". You can still change it."]);
    { const tb = a.p === "tt" ? ttBilling(a.raw) : null; if (tb && tb.mode === "prepaid" && tb.empty) todo.unshift(["Top up your TikTok balance", "This is a prepaid account with no balance left, so TikTok will not show ads. Top up in TikTok Ads Manager, Billing."]); }
    if (a.p === "tt" && !(a.raw.pixels || []).length) todo.unshift(["Add a TikTok pixel", "Without it TikTok cannot count purchases from your website.", "Open", "pixels"]);
    if (a.p === "snap" && !(a.raw.pixels || []).length) todo.unshift(["Add a Snap pixel", "Without it Snapchat cannot count purchases from your website.", "Open", "pixels"]);
    if (!todo.length) todo.push(["Nothing needs you right now", "Your campaigns are running. Check back later."]);
    const ttPr = a.p === "tt" ? ((a.connection.profiles || []).filter((x) => x.org_id === a.id)).length : 0;
    const setup = a.p === "tt"
      ? [[ttPr, "TikTok profile"], [(a.raw.pixels || []).length, "TikTok pixel"], [!(ttBilling(a.raw).mode === "prepaid" && ttBilling(a.raw).empty), "Billing"]]
      : a.p === "snap"
      ? [[(a.connection.profiles || []).length, "Public Profile"], [(a.raw.pixels || []).length, "Snap Pixel"], [!(a.raw.billing && (a.raw.billing.issues || []).length), "Billing"]]
      : [[true, "Billing"], [!!a.raw.fb_page_name, "Facebook Page"], [!!a.raw.ig_username, "Instagram"]];
    const ok = setup.filter((x) => x[0]).length;
    const list = rows.filter((r) => r.spend > 0 || r.on).sort((x, y) => y.spend - x.spend).slice(0, 4);
    return `${d.stale ? `<div class="note">Showing saved numbers. Meta did not answer just now. ${esc(d.staleWhy)}</div>` : ""}${d.statsError ? `<div class="note">${esc(a.plat)} would not give the numbers just now (${esc(d.statsError)}). Names and on/off status are still live.</div>` : ""}
    <section class="card hero4"><div>
      <p class="say">${headline}</p><p class="sub4">${sub}</p>
      <div class="facts"><div><small>Page views</small><b>${t.pv ? num(t.pv) : "—"}</b></div><div><small>People reached</small><b>${t.reach ? num(t.reach) : "—"}</b></div><div><small>Added to cart</small><b>${t.atc ? num(t.atc) : "—"}</b></div></div>
    </div><div><div class="seg4">${[["spend", "Spent"], ["results", "Results"], ["page_views", "Page views"]].map((m) => `<button class="${mk === m[0] ? "on" : ""}" data-m="${m[0]}">${m[1]}</button>`).join("")}</div>${chart(a, d.daily || [], mk)}</div></section>
    <div class="setup"><span class="lab">Setup ${ok} of ${setup.length} ready</span>${setup.map((h) => `<span class="sc ${h[0] ? "" : "w"}"><i></i>${h[1]}</span>`).join("")}<button class="btn sm" data-p="accounts">Open accounts</button></div>
    <div class="two4">
     <section class="card" style="padding:22px"><h2 class="h3">What to do next</h2><div class="lst4" style="margin-top:6px">${todo.slice(0, 5).map((x) => `<div><span class="t"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></span>${x[2] ? `<button class="btn sm pri" data-p="${x[3]}">${x[2]}</button>` : ""}</div>`).join("")}</div></section>
     <section class="card" style="padding:22px"><div style="display:flex;align-items:center"><h2 class="h3" style="flex:1">Your campaigns</h2><button class="btn sm" data-p="campaigns">See all</button></div><div class="lst4" style="margin-top:6px">${list.length ? list.map((r) => { const st = stText(r, a); return `<div><span class="t"><b>${esc(r.n)}</b><span><span class="stt ${st[1]}">${st[0]}</span> · ${esc(st[2])}</span></span><span class="num"><b>${mval("spend", r, a)}</b><span>${r.pur ? r.pur + " purchase" + (r.pur === 1 ? "" : "s") : "—"}</span></span></div>`; }).join("") : `<div><span class="t"><b>No campaigns yet</b><span>Launch one from the Revora dashboard.</span></span></div>`}</div></section>
    </div>${c.loading ? `<p class="hint">Refreshing…</p>` : ""}`;
  };

  // ---------- Campaigns ----------
  function levelRows(d) { return S.level === "Ad sets" ? d.adsets : S.level === "Ads" ? d.ads : d.campaigns; }
  AM.pages.campaigns = function () {
    const a = AM.acct(); if (!a) return emptyState();
    const c = cur(); if (c.err && !c.d) return errorState(c); if (!c.d) return loadingState();
    const d = c.d, q = (S.q || "").toLowerCase();
    const rows = levelRows(d).filter((r) => !q || r.n.toLowerCase().includes(q) || String(r.id).includes(q)), t = totals(rows);
    const cols = PRESETS[S.preset] || PRESETS.Simple, narrow = window.innerWidth <= 860, one = S.level.replace(/s$/, "");
    const rowName = (r) => { const st = stText(r, a); return `<div class="nm4"><button class="sw${r.on ? " on" : ""}" data-t="${esc(r.id)}" aria-label="Switch ${esc(r.n)} ${r.on ? "off" : "on"}"${S.busy && S.busy.has(r.id) ? " disabled" : ""}></button><div><b>${esc(r.n)}</b><span class="s"><span class="stt ${st[1]}">${st[0]}</span> · ${esc(r.parent && S.level !== "Campaigns" ? r.parent : st[2])}</span></div></div>`; };
    const body = !rows.length ? `<div class="card pad"><p class="hint" style="margin:0">${q ? "Nothing matches that search." : `No ${S.level.toLowerCase()} in this ad account yet.`}</p></div>` : narrow
      ? `<div class="cards5">${rows.map((r) => { const st = stText(r, a); return `<div class="c5" data-open="${esc(r.id)}"><div class="nm4"><button class="sw${r.on ? " on" : ""}" data-t="${esc(r.id)}" aria-label="Switch ${esc(r.n)}"></button><div style="flex:1;min-width:0"><b>${esc(r.n)}</b><span class="s"><span class="stt ${st[1]}">${st[0]}</span> · ${esc(st[2])}</span></div></div><div class="mini3"><div><small>Spent</small><b>${mval("spend", r, a)}</b></div><div><small>${esc(r.rl || "Results")}</small><b>${mval("res", r, a)}</b></div><div><small>ROAS</small><b>${mval("roas", r, a)}</b></div></div></div>`; }).join("")}</div>`
      : `<div class="tw4"><table class="t4"><thead><tr><th class="l n">${one}</th>${cols.map((k) => `<th>${label(k, a)}</th>`).join("")}</tr></thead><tbody>
        ${rows.map((r) => `<tr class="row" data-open="${esc(r.id)}"><td class="l n">${rowName(r)}</td>${cols.map((k) => `<td>${mval(k, r, a)}</td>`).join("")}</tr>`).join("")}</tbody>
        <tfoot><tr><td class="l n">Total</td>${cols.map((k) => `<td>${k === "bud" ? "" : mval(k, t, a)}</td>`).join("")}</tr></tfoot></table></div>`;
    const open = S.detail ? [...d.campaigns, ...d.adsets, ...d.ads].find((r) => r.id === S.detail) : null;
    return `${d.stale ? `<div class="note">Showing saved numbers. Meta did not answer just now. ${esc(d.staleWhy)}</div>` : ""}${d.statsError ? `<div class="note">${esc(a.plat)} would not give the numbers just now (${esc(d.statsError)}). Names and on/off status are still live.</div>` : ""}
    <div class="bar4"><div class="seg5">${["Campaigns", "Ad sets", "Ads"].map((l) => `<button class="${S.level === l ? "on" : ""}" data-l="${l}">${l}</button>`).join("")}</div><span class="sp"></span>
     <input class="search" id="amq" placeholder="Search" aria-label="Search" value="${esc(S.q || "")}" style="min-width:160px">
     <select class="sel-s" id="pre" aria-label="Numbers to show">${PRESET_NAMES.map((p) => `<option value="${p[0]}"${p[0] === S.preset ? " selected" : ""}>${p[1]}</option>`).join("")}</select></div>
    ${body}
    <div class="hint">Tap a row for every number. Money is in this account's own currency (${esc(a.curName)}, ${esc(a.cur.trim())}).${c.loading ? " Refreshing…" : ""}${d.note ? " " + esc(d.note) : ""}</div>
    ${open ? drawer(open, a) : ""}`;
  };
  function drawer(r, a) {
    const st = stText(r, a), g = (title, ks) => `<div class="dg"><h4>${title}</h4>${ks.map((k) => `<div class="r"><span>${label(k, a)}</span><b>${mval(k, r, a)}</b></div>`).join("")}</div>`;
    return `<div class="ov4" data-dclose></div><aside class="drawer" role="dialog" aria-label="${esc(r.n)}"><div style="display:flex;align-items:flex-start;gap:12px"><div style="flex:1"><h2>${esc(r.n)}</h2><div class="hint" style="margin-top:4px"><span class="stt ${st[1]}">${st[0]}</span> · ${esc(st[2])}</div></div><button class="sw${r.on ? " on" : ""}" data-t="${esc(r.id)}" aria-label="Switch on or off" style="margin-top:6px"></button><button class="xbtn" data-dclose aria-label="Close">×</button></div>
    <div class="dgrid"><div><small>Spent</small><b>${mval("spend", r, a)}</b></div><div><small>${esc(r.rl || "Results")}</small><b>${mval("res", r, a)}</b></div><div><small>Cost per result</small><b>${mval("cpr", r, a)}</b></div></div>
    ${g("People", ["reach", "imp", "freq"])}${g("Clicks", ["clk", "ctr", "cpm"])}${g("On your website", ["pv", "cpv", "vc", "atc", "co"])}${g("Sales", ["pur", "cpp", "val", "roas"])}
    <div style="display:flex;gap:8px;margin-top:22px"><a class="btn" style="flex:1;justify-content:center" href="${AM.DASH}" data-dash="1">Edit in Revora</a></div></aside>`;
  }

  // ---------- on / off switch ----------
  async function toggle(id) {
    const a = AM.acct(), c = cur(); if (!a || !c.d) return;
    const row = [...c.d.campaigns, ...c.d.adsets, ...c.d.ads].find((r) => r.id === id); if (!row) return;
    S.busy = S.busy || new Set(); if (S.busy.has(id)) return;
    const next = row.on ? "PAUSED" : "ACTIVE", was = { on: row.on, eff: row.eff };
    S.busy.add(id); row.on = next === "ACTIVE"; row.eff = next === "ACTIVE" ? "ACTIVE" : "PAUSED"; AM.draw();
    try {
      if (a.p === "meta") await AM.meta({ action: "set_status", ad_account_id: a.id, level: row.kind, object_id: id, status: next, reason: "Ads Manager switch" });
      else await AM.ads(a.p === "tt" ? "tiktok/status" : "snap/status", { connection_id: a.conn, ad_account_id: a.id, level: row.kind, object_id: id, status: next });
      AM.toast(`${row.n} is now ${next === "ACTIVE" ? "on" : "off"}.`);
      c.at = 0; // reload from the platform next time so delivery status is the platform's own words
      setTimeout(() => ensure(true), 1500);
    } catch (e) { row.on = was.on; row.eff = was.eff; AM.toast(e.message || "Could not change it."); }
    S.busy.delete(id); AM.draw();
  }

  AM.onClick((e) => {
    const t = e.target;
    if (t.closest("[data-dclose]")) { S.detail = null; AM.draw(); return true; }
    const sw = t.closest("[data-t]"); if (sw) { e.stopPropagation(); toggle(sw.dataset.t); return true; }
    const o = t.closest("[data-open]"); if (o) { S.detail = o.dataset.open; AM.draw(); return true; }
    const m = t.closest("[data-m]"); if (m) { S.metric = m.dataset.m; AM.draw(); return true; }
    const l = t.closest("[data-l]"); if (l) { S.level = l.dataset.l; S.detail = null; AM.draw(); return true; }
    if (t.closest("[data-retry]")) { ensure(true); return true; }
    return false;
  });
  AM.onChange((e) => {
    if (e.target.id === "pre") { S.preset = e.target.value; AM.draw(); return true; }
    return false;
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "amq") return;
    S.q = e.target.value; const pos = e.target.selectionStart; AM.draw();
    const el = document.getElementById("amq"); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) { /* ignore */ } }
  });
  window.AMPages = { mval, stText, totals, label, store, ensure };
})();
