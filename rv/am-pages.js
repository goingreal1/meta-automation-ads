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

  // Every number each platform gives us, in the order they are shown. "st" is the status pill.
  const ALL = {
    meta: ["st", "bud", "spend", "res", "cpr", "reach", "imp", "freq", "cpm", "clk", "ctr", "cpc", "out", "pv", "cpv", "vc", "cpvc", "atc", "cpa", "co", "cpco", "pur", "cpp", "val", "roas", "conv", "cpconv", "leads", "cpl", "regs", "cpreg", "eng", "react", "cmt", "shr", "sav", "vp", "vth", "cpvth", "v25", "v50", "v75", "v100", "vavg"],
    snap: ["st", "bud", "spend", "imp", "clk", "ctr", "cpc", "cpm", "reach", "freq", "pv", "cpv", "vc", "cpvc", "atc", "cpa", "co", "cpco", "pur", "cpp", "val", "roas", "signups", "cpsu", "vp", "vth", "cpvth", "v25", "v50", "v75", "shr", "sav"],
    tt: ["st", "bud", "spend", "imp", "clk", "ctr", "cpc", "cpm", "reach", "freq", "res", "cpr", "cvr", "pv", "cpv", "atc", "cpa", "val", "roas", "vp", "vth", "cpvth", "v25", "v50", "v75", "v100", "react", "cmt", "shr"],
  };
  const PRESETS = {
    "All metrics": null,
    Performance: {
      meta: ["st", "bud", "spend", "res", "cpr", "reach", "imp", "freq", "clk", "ctr", "cpm", "roas"],
      snap: ["st", "bud", "spend", "imp", "clk", "ctr", "cpm", "reach", "freq", "pur", "cpp", "roas"],
      tt: ["st", "bud", "spend", "imp", "clk", "ctr", "cpc", "cpm", "res", "cpr", "cvr", "roas"],
    },
    Sales: ["st", "spend", "pur", "res", "cpp", "cpr", "val", "roas"],
    "Website funnel": ["st", "spend", "pv", "cpv", "vc", "cpvc", "atc", "cpa", "co", "cpco", "pur", "cpp", "val", "roas"],
    Delivery: ["st", "bud", "spend", "reach", "imp", "freq", "cpm", "clk", "ctr", "cpc", "out"],
    Video: ["st", "spend", "vp", "vth", "cpvth", "v25", "v50", "v75", "v100", "vavg"],
    Engagement: ["st", "spend", "eng", "react", "cmt", "shr", "sav", "clk", "ctr", "cpc"],
  };
  const PRESET_NAMES = [["All metrics", "All metrics"], ["Performance", "Performance"], ["Sales", "Sales"], ["Website funnel", "Website funnel"], ["Delivery", "Delivery"], ["Video", "Video"], ["Engagement", "Engagement"]];
  // A view lists the numbers it wants; each platform shows the ones it has.
  const colsFor = (a) => { const have = ALL[a.p] || ALL.meta, p = PRESETS[S.preset], want = !p ? have : Array.isArray(p) ? p : p[a.p] || p.meta, c = want.filter((k) => have.includes(k)); return c.length > 1 ? c : have; };
  const COL = { st: "Status", res: "Results", cpr: "Cost per result", spend: "Amount spent", reach: "Reach", imp: "Impressions", freq: "Frequency", clk: "Clicks", ctr: "CTR", cpc: "CPC", cvr: "Conversion rate", pv: "Page views", cpv: "Cost per page view", roas: "ROAS", vc: "View content", cpvc: "Cost per view content", atc: "Add to cart", cpa: "Cost per add to cart", co: "Checkouts started", cpco: "Cost per checkout", pur: "Purchases", cpp: "Cost per purchase", val: "Purchase value", bud: "Budget", cpm: "CPM",
    out: "Outbound clicks", conv: "Conversations", cpconv: "Cost per conversation", leads: "Leads", cpl: "Cost per lead", regs: "Sign-ups completed", cpreg: "Cost per sign-up", signups: "Sign-ups", cpsu: "Cost per sign-up", eng: "Post engagement", react: "Reactions", cmt: "Comments", shr: "Shares", sav: "Saves",
    vp: "Video plays", vth: "ThruPlays", cpvth: "Cost per ThruPlay", v25: "Watched 25%", v50: "Watched 50%", v75: "Watched 75%", v100: "Watched 100%", vavg: "Avg watch time" };
  // Each platform has its own words for the same number.
  const SHAPE = {
    meta: { st: "Delivery", clk: "Link clicks", ctr: "CTR (link)", cpc: "CPC (link)", cvr: "Conversion rate" },
    snap: { spend: "Spend", clk: "Swipes", ctr: "Swipe-up rate", cpc: "Cost per swipe", cpm: "eCPM", vp: "Video views", vth: "Completed views", cpvth: "Cost per completed view", shr: "Shares", sav: "Saves" },
    tt: { spend: "Cost", res: "Conversions", cpr: "Cost per conversion", vp: "Video plays", vth: "6-second views", cpvth: "Cost per 6-second view", react: "Likes" },
  };
  const label = (k, a) => (SHAPE[a.p] && SHAPE[a.p][k]) || COL[k];
  // Each number belongs to a group, and each group has a soft colour (header and cells), so the wide table is easier to scan.
  const GROUPS = { a: "bud spend res", b: "reach imp freq out", c: "clk ctr eng react cmt shr sav vp vth v25 v50 v75 v100 vavg cvr", d: "pv vc atc co pur val roas conv leads regs signups", e: "cpr cpm cpc cpv cpvc cpa cpco cpp cpl cpreg cpsu cpconv cpvth" };
  const GROUP_OF = {}; for (const g in GROUPS) for (const k of GROUPS[g].split(" ")) GROUP_OF[k] = g;
  const gcls = (k) => (GROUP_OF[k] ? "g-" + GROUP_OF[k] : "");

  // ---------- turn a Meta or Snapchat row into one shape ----------
  function norm(r, kind, byId) {
    const eff = String(r.effective_status || r.status || "").toUpperCase();
    const parent = kind === "adset" ? byId.camp.get(r.campaign_id) : kind === "ad" ? (byId.set.get(r.adset_id) || byId.camp.get(r.campaign_id)) : null;
    return { id: r.id, kind, shown: r.shown || null, raw: r.platform_status || null, n: r.name || "(no name)", on: String(r.status || "").toUpperCase() === "ACTIVE", eff, parent: parent || "", rl: r.result_label || "",
      cid: String(kind === "campaign" ? r.id : r.campaign_id || (kind === "ad" ? byId.setCamp.get(r.adset_id) : "") || ""), sid: String(kind === "adset" ? r.id : kind === "ad" ? r.adset_id || "" : ""),
      spend: +r.spend || 0, res: +r.results || 0, reach: +r.reach || 0, imp: +r.impressions || 0, clk: +r.clicks || 0, pv: +r.landing_page_views || 0, atc: +r.add_to_cart || 0, vc: +r.view_content || 0,
      co: +r.initiate_checkout || 0, pur: +r.purchases || 0, val: +r.purchase_value || 0, bud: r.daily_budget || 0, start: r.start_time || null,
      out: +r.outbound_clicks || 0, conv: +r.conversations || 0, leads: +r.leads || 0, regs: +r.registrations || 0, signups: +r.sign_ups || 0, eng: +r.post_engagement || 0, react: +r.reactions || 0, cmt: +r.comments || 0, shr: +r.shares || 0, sav: +r.saves || 0,
      vp: +r.video_plays || 0, vth: +r.video_thruplays || 0, v25: +r.video_p25 || 0, v50: +r.video_p50 || 0, v75: +r.video_p75 || 0, v100: +r.video_p100 || 0, vavg: +r.video_avg_seconds || 0 };
  }
  function stText(r, a) {
    // TikTok: say exactly what TikTok says (its own words and reason), not a Revora summary
    if (r.shown && r.shown.text) return [r.shown.text, r.shown.tone || "mut", r.shown.why || ""];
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
      case "bud": return r.bud ? money(r.bud, a) + "<small>/day</small>" : dash;
      case "cpc": return r.clk ? money(r.spend / r.clk, a, dd) : dash;
      case "cpvc": return r.vc ? money(r.spend / r.vc, a, dd) : dash;
      case "cpco": return r.co ? money(r.spend / r.co, a, dd) : dash;
      case "cpconv": return r.conv ? money(r.spend / r.conv, a, dd) : dash;
      case "cpl": return r.leads ? money(r.spend / r.leads, a, dd) : dash;
      case "cpreg": return r.regs ? money(r.spend / r.regs, a, dd) : dash;
      case "cpsu": return r.signups ? money(r.spend / r.signups, a, dd) : dash;
      case "cpvth": return r.vth ? money(r.spend / r.vth, a, 2) : dash;
      case "vavg": return r.vavg ? r.vavg.toFixed(1) + "s" : dash;
      case "out": case "conv": case "leads": case "regs": case "signups": case "eng": case "react": case "cmt": case "shr": case "sav": case "vp": case "vth": case "v25": case "v50": case "v75": case "v100": return r[k] ? num(r[k]) : dash;
      case "cvr": return r.clk && r.res ? (r.res / r.clk * 100).toFixed(2) + "%" : dash;
      case "cpm": return r.imp ? money(r.spend / r.imp * 1000, a, dd) : dash;
    }
    return dash;
  }
  const SUMK = ["spend", "res", "reach", "imp", "clk", "pv", "atc", "vc", "co", "pur", "val", "out", "conv", "leads", "regs", "signups", "eng", "react", "cmt", "shr", "sav", "vp", "vth", "v25", "v50", "v75", "v100"];
  function totals(rows) { const t = {}; SUMK.forEach((k) => { t[k] = 0; }); rows.forEach((r) => SUMK.forEach((k) => { t[k] += r[k] || 0; })); return t; }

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
    const by = { camp, set, setCamp: new Map((list.adsets || []).map((c) => [c.id, c.campaign_id])) };
    return { campaigns: (list.campaigns || []).map((r) => norm(r, "campaign", by)), adsets: (list.adsets || []).map((r) => norm(r, "adset", by)), ads: (list.ads || []).map((r) => norm(r, "ad", by)) };
  }
  const foldDaily = (daily) => {
    const byDay = new Map();
    for (const r of (daily && daily.rows) || []) {
      const x = byDay.get(r.date) || { day: r.date, spend: 0, results: 0, reach: 0, page_views: 0, val: 0 };
      x.spend += +r.spend || 0; x.results += +r.purchases || 0; x.reach += +r.reach || 0; x.page_views += +r.landing_page_views || 0; x.val += +r.purchase_value || 0;
      byDay.set(r.date, x);
    }
    return [...byDay.values()].sort((x, y) => x.day < y.day ? -1 : 1).map((x) => ({ ...x, roas: x.spend ? x.val / x.spend : 0 }));
  };
  // The campaign list is the slow part (Meta is asked for every campaign, ad set and ad). The daily trend only feeds the Overview chart, so it never holds the table back.
  async function loadMeta(a, k) {
    const { since, until } = dayRange();
    const list = await AM.meta({ action: "list", ad_account_id: a.id, range: S.range, status: "all" }), d = build(list);
    d.daily = []; d.stale = !!list.stale; d.staleWhy = list.stale_reason || "";
    AM.meta({ action: "daily", ad_account_id: a.id, since, until }).then((j) => { d.daily = foldDaily(j); lsSet(k, d); if (key() === k) AM.draw(); }).catch(() => {});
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
  // The last copy of each account's numbers is kept on this device, so switching accounts opens at once and refreshes behind the scenes.
  const LS = "am_c2|";
  const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(LS + k)); } catch (_) { return null; } };
  function lsSet(k, d) {
    try { localStorage.setItem(LS + k, JSON.stringify({ at: Date.now(), d })); }
    catch (_) { try { Object.keys(localStorage).filter((x) => x.startsWith(LS)).forEach((x) => localStorage.removeItem(x)); } catch (__) { /* ignore */ } }
  }
  async function ensure(force) {
    const a = AM.acct(); if (!a || !["overview", "campaigns"].includes(S.page)) return;
    const k = key(), cur = store.get(k);
    if (cur && !force && (cur.loading || (!cur.err && Date.now() - cur.at < 90000))) return;
    if (!cur || !cur.d) {
      const c = lsGet(k);
      if (c && c.d) store.set(k, { d: c.d, at: 0, loading: true, err: null, cached: c.at });
      else if (a.p === "meta") { // first time on this device: Revora's own saved copy of the list opens straight away while Meta answers
        AM.meta({ action: "list_cached", ad_account_id: a.id, range: S.range, status: "all" }).then((r) => {
          const e = store.get(k); if (!r || r.none || !e || !e.loading || e.d) return;
          const d = build(r); d.daily = []; store.set(k, { ...e, d, cached: Date.parse(r.snapshot_at) || Date.now() }); if (key() === k) AM.draw();
        }).catch(() => {});
      }
    }
    store.set(k, { ...(store.get(k) || {}), loading: true, err: null });
    AM.draw();
    try {
      const d = a.p === "meta" ? await loadMeta(a, k) : a.p === "tt" ? await loadTT(a) : await loadSnap(a);
      store.set(k, { d, at: Date.now(), loading: false, err: null }); lsSet(k, d);
    } catch (e) { const o = store.get(k) || {}; store.set(k, { ...o, loading: false, err: o.d ? null : e.message || "Could not load.", failed: o.d ? e.message || "Could not load." : "" }); }
    if (key() === k) AM.draw();
  }
  AM.onPage = () => ensure(false);
  AM.onAccount = () => { sx = 0; ensure(false); };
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
    if (arr.length < 2) return `<div style="padding:18px 0;text-align:center">${art("chart", 220)}<p class="hint" style="margin-top:4px">Pick a longer date range to see the trend by day.</p></div>`;
    const mx = Math.max(...arr) * 1.15 || 1, x = (i) => pl + i * (w - pl - pr) / (arr.length - 1), y = (v) => pt + (h - pt - pb) * (1 - v / mx);
    const fmt = (v) => k === "spend" ? a.cur.trim() + (v >= 1000 ? Math.round(v / 1000) + "k" : v.toFixed(a.dec ? 1 : 0)) : v >= 100 ? String(Math.round(v)) : v.toFixed(k === "roas" ? 1 : 0);
    let g = ""; for (let i = 0; i <= 4; i++) { const v = mx * i / 4; g += `<line x1="${pl}" x2="${w - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line2)"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${fmt(v)}</text>`; }
    const pts = arr.map((v, i) => x(i) + "," + y(v)).join(" "), area = `${x(0)},${y(0)} ${pts} ${x(arr.length - 1)},${y(0)}`;
    const lab = (d) => { const t = new Date(d + "T12:00:00"); return isNaN(t) ? d : arr.length <= 8 ? t.toLocaleDateString("en-US", { weekday: "short" }) : t.getDate() + "/" + (t.getMonth() + 1); };
    const step = Math.ceil(arr.length / 8);
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(k)} by day">${g}<polygon points="${area}" fill="var(--chart1)" opacity=".1"/><polyline points="${pts}" fill="none" stroke="var(--chart1)" stroke-width="2.4" stroke-linejoin="round"/>${arr.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="var(--panel)" stroke="var(--chart1)" stroke-width="2"/>`).join("")}${daily.map((d, i) => i % step ? "" : `<text x="${x(i)}" y="${h - 6}" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(lab(d.day))}</text>`).join("")}</svg>`;
  }

  // Small flat icons for Overview (same chips as Accounts): picture first, words second.
  const OVI = { eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.7 3-5.5 6.5-5.5s5.9 1.8 6.5 5.5M16 5a3.5 3.5 0 0 1 0 7M18 14.8c2 .6 3.2 2.2 3.5 5.2"/>', cart: '<path d="M3 4h2.5l2 11h10l2-8H7"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 17h.01"/>', power: '<path d="M12 3v8M6.4 6.6a8 8 0 1 0 11.2 0"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>', wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/>', plus: '<path d="M12 5v14M5 12h14"/>', ok: '<path d="M5 12l5 5 9-10"/>' };
  const ovi = (k, c) => `<span class="ax-ico ${c} sm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${OVI[k]}</svg></span>`;
  const todoIco = (t) => /review/.test(t) ? ovi("clock", "o") : /attention/.test(t) ? ovi("alert", "o") : /switched off/.test(t) ? ovi("power", "p") : /scheduled/.test(t) ? ovi("cal", "b") : /Top up/.test(t) ? ovi("wallet", "o") : /^Add a/.test(t) ? ovi("plus", "b") : ovi("ok", "g");
  const art = (n, w) => (window.RvArt && window.RvArt[n] ? window.RvArt[n](w) : "");

  // ---------- states ----------
  function emptyState() {
    return `<section class="card artempty">${window.RvArt ? window.RvArt.plug(220) : ""}<h2 class="h3">No ad account yet</h2><p class="sub4" style="margin:8px 0 16px">Connect Facebook, TikTok or Snapchat under Accounts. Your ad accounts show up here on their own.</p><button class="btn pri" data-p="accounts">Connect an account</button></section>`;
  }
  function loadingState() { return `<div class="card pad"><div class="skel" style="width:40%;margin-bottom:12px"></div><div class="skel" style="width:70%;margin-bottom:12px"></div><div class="skel" style="width:55%"></div></div>`; }
  function errorState(c) { return `<section class="card artempty">${window.RvArt ? window.RvArt.bug(200) : ""}<h2 class="h3">That did not load</h2><p class="sub4">${esc(c.err)}</p><button class="btn pri" data-retry>Try again</button></section>`; }
  const periodText = () => ({ today: "today", yesterday: "yesterday", last3: "in the last 3 days", last7: "this week", last30: "this month", lifetime: "so far" }[S.range]);

  // ---------- Overview ----------
  AM.pages.overview = function () {
    const a = AM.acct(); if (!a) return emptyState();
    const c = cur(); if (c.err && !c.d) return errorState(c); if (!c.d) return loadingState();
    const d = c.d, rows = d.campaigns, t = totals(rows);
    const roas = t.spend && t.val ? (t.val / t.spend).toFixed(2) : null;
    const headline = t.spend > 0 ? `You spent <b>${money(t.spend, a)}</b> and got <b>${num(t.pur)} purchase${t.pur === 1 ? "" : "s"}</b> ${periodText()}.` : `You have not spent anything ${periodText()}.`;
    const sub = t.pur ? `That is ${mval("cpp", t, a)} per purchase.${roas ? ` Every ${a.cur.trim()}1 you spent brought back ${a.cur.trim()}${roas}.` : ""}` : t.spend > 0 ? "No purchases came from these ads in this period yet." : "Switch a campaign on, or press Create to launch one.";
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
    ${rows.length ? "" : `<section class="card artempty">${window.RvArt ? window.RvArt.chart(220) : ""}<h2 class="h3">Your numbers will show up here</h2><p class="sub4">Launch a campaign and this page fills in with what you spent, what you got back, and what to do next.</p><button class="btn pri" data-create>Create your first campaign</button></section>`}
    <section class="card hero4"><div>
      <p class="say">${headline}</p><p class="sub4">${sub}</p>
      <div class="facts"><div>${ovi("eye", "b")}<span><small>Page views</small><b>${t.pv ? num(t.pv) : "—"}</b></span></div><div>${ovi("people", "p")}<span><small>People reached</small><b>${t.reach ? num(t.reach) : "—"}</b></span></div><div>${ovi("cart", "o")}<span><small>Added to cart</small><b>${t.atc ? num(t.atc) : "—"}</b></span></div></div>
    </div><div><div class="seg4">${[["spend", "Spent"], ["results", "Results"], ["page_views", "Page views"]].map((m) => `<button class="${mk === m[0] ? "on" : ""}" data-m="${m[0]}">${m[1]}</button>`).join("")}</div>${chart(a, d.daily || [], mk)}</div></section>
    <div class="setup"><span class="lab">Setup ${ok} of ${setup.length} ready</span>${setup.map((h) => `<span class="sc ${h[0] ? "" : "w"}"><i></i>${h[1]}</span>`).join("")}<button class="btn sm" data-p="accounts">Open accounts</button></div>
    <div class="two4">
     <section class="card" style="padding:22px"><h2 class="h3">What to do next</h2>${todo.length === 1 && /^Nothing needs/.test(todo[0][0]) ? `<div style="text-align:center;margin-top:8px">${art("tick", 200)}</div>` : ""}<div class="lst4" style="margin-top:6px">${todo.slice(0, 5).map((x) => `<div>${todoIco(x[0])}<span class="t"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></span>${x[2] ? `<button class="btn sm pri" data-p="${x[3]}">${x[2]}</button>` : ""}</div>`).join("")}</div></section>
     <section class="card" style="padding:22px"><div style="display:flex;align-items:center"><h2 class="h3" style="flex:1">Your campaigns</h2><button class="btn sm" data-p="campaigns">See all</button></div><div class="lst4" style="margin-top:6px">${list.length ? list.map((r) => { const st = stText(r, a); return `<div>${AM.logo(a.p, 34)}<span class="t"><b>${esc(r.n)}</b><span><span class="stt ${st[1]}">${st[0]}</span> · ${esc(st[2])}</span></span><span class="num"><b>${mval("spend", r, a)}</b><span>${r.pur ? r.pur + " purchase" + (r.pur === 1 ? "" : "s") : "—"}</span></span></div>`; }).join("") : `<div style="display:block;text-align:center;border:0">${art("megaphone", 200)}<b style="display:block">No campaigns yet</b><span class="sub4">Press Create to launch one.</span></div>`}</div></section>
    </div>${c.loading ? `<p class="hint">Refreshing…</p>` : ""}`;
  };

  // ---------- Campaigns ----------
  // One table per platform in its own words, a Metrics scroll bar for the full set of numbers, and tick boxes: tick campaigns and the Ad sets and Ads
  // views show only what is inside them (tick ad sets to narrow the ads further).
  const LEVELS = [["Campaigns", "campaigns", "campaign", "campaigns"], ["Ad sets", "adsets", "ad set", "ad sets"], ["Ads", "ads", "ad", "ads"]];
  const levelKey = () => (LEVELS.find((l) => l[0] === S.level) || LEVELS[0])[1];
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
  // What is inside the ticked rows: ad sets of the ticked campaigns, ads of the ticked ad sets (or, with no ad sets ticked, of the ticked campaigns).
  function scope(d) {
    const ticked = (rows) => new Set(rows.filter((r) => S.sel.has(r.id)).map((r) => r.id));
    const selC = ticked(d.campaigns);
    const adsets = selC.size ? d.adsets.filter((r) => selC.has(r.cid)) : d.adsets;
    const selS = ticked(adsets);
    const ads = selS.size ? d.ads.filter((r) => selS.has(r.sid)) : selC.size ? d.ads.filter((r) => selC.has(r.cid)) : d.ads;
    return { campaigns: d.campaigns, adsets, ads, selC, selS, selA: ticked(ads) };
  }
  function prune(d) { const sc = scope(d); S.sel = new Set([...sc.selC, ...sc.selS, ...sc.selA]); }
  const subOf = (r, a) => { const st = stText(r, a); return r.kind !== "campaign" && r.parent ? r.parent : st[0] === "Active" ? "Running" : st[2]; };
  const ck = (on, attr, part) => `<button type="button" class="ck${on ? " on" : part ? " part" : ""}" ${attr} role="checkbox" aria-checked="${on ? "true" : part ? "mixed" : "false"}"><svg viewBox="0 0 16 16" aria-hidden="true">${part && !on ? '<path d="M4 8h8"/>' : '<path d="M3.5 8.5l3 3 6-7"/>'}</svg></button>`;
  const pill = (r, a) => { const st = stText(r, a), raw = r.raw ? a.plat + " says: " + [r.raw.operation, r.raw.secondary].filter(Boolean).join(" · ") : ""; return `<span class="pl ${st[1]}"${raw || st[2] ? ` title="${esc([st[2], raw].filter(Boolean).join(" — "))}"` : ""}>${st[0]}</span>`; };
  const budSum = (rows) => rows.filter((r) => r.on).reduce((x, r) => x + (r.bud || 0), 0);

  // While the numbers load, the page already looks like the finished table: same tabs, same column names, shimmering cells.
  function skeleton(a) {
    const cols = colsFor(a), w = (i, j) => 38 + ((i * 37 + j * 23) % 42);
    const rows = Array.from({ length: 11 }, (_, i) => `<tr class="row sk"><td class="n"><div class="nm4"><i class="ck"></i><i class="skel" style="width:36px;height:20px;border-radius:10px"></i><div class="nmt"><i class="skel" style="width:${150 + (i % 3) * 34}px;height:13px"></i><i class="skel" style="width:64px;height:10px;margin-top:8px"></i></div></div></td>${cols.map((k, j) => k === "st" ? `<td class="l"><i class="skel" style="width:68px;height:24px;border-radius:12px"></i></td>` : `<td><i class="skel" style="width:${w(i, j)}px;height:13px"></i></td>`).join("")}</tr>`).join("");
    return `<div class="bar4"><div class="seg5">${LEVELS.map((l) => `<button class="${S.level === l[0] ? "on" : ""}" data-l="${l[0]}">${l[0]}</button>`).join("")}</div><span class="sp"></span>
     <label class="srch"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2L17 17"/></svg><input id="amq" placeholder="Search" aria-label="Search" value="${esc(S.q || "")}" autocomplete="off"></label>
     <button type="button" class="rfr spin" data-refresh aria-label="Refresh the numbers" title="Refresh the numbers" disabled><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 10a6.5 6.5 0 1 1-2-4.7M16.5 3.5v3.3h-3.3"/></svg><span>Refresh</span></button>
     <label class="pre"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h9"/></svg><select id="pre" aria-label="Numbers to show">${PRESET_NAMES.map((p) => `<option value="${p[0]}"${p[0] === S.preset ? " selected" : ""}>${p[1]}</option>`).join("")}</select><svg class="chv" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg></label></div>
    <div class="cp-card" aria-busy="true"><div class="cp-load"></div>
     <div class="mbar"><button type="button" class="mb-btn" disabled aria-label="Scroll left"><svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5"/></svg></button><span class="mb-l">Metrics</span><div class="mb-track"><div class="mb-thumb"><i></i></div></div><button type="button" class="mb-btn" data-sc="1" aria-label="Scroll right"><svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></button></div>
     <div class="tw5"><table class="t5"><thead><tr><th class="n"><span class="nmh"><i class="ck"></i><span>${(LEVELS.find((l) => l[1] === levelKey()) || LEVELS[0])[2].replace(/^./, (c) => c.toUpperCase())}</span></span></th>${cols.map((k) => `<th class="${k === "st" ? "l" : gcls(k)}">${esc(label(k, a))}</th>`).join("")}</tr></thead><tbody>${rows}<tr class="fill"><td colspan="${cols.length + 1}"></td></tr></tbody></table></div>
     <div class="cp-foot"><span>Getting your ${esc(a.plat)} numbers…</span><span></span></div></div>`;
  }
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "a moment ago" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; };
  AM.pages.campaigns = function () {
    const a = AM.acct(); if (!a) return emptyState();
    const c = cur(); if (c.err && !c.d) return errorState(c); if (!c.d) return skeleton(a);
    const d = c.d, sc = scope(d), q = (S.q || "").toLowerCase(), lv = levelKey(), L = LEVELS.find((l) => l[1] === lv);
    const rows = sc[lv].filter((r) => !q || r.n.toLowerCase().includes(q) || String(r.id).includes(q));
    const here = rows.filter((r) => S.sel.has(r.id)), sumRows = here.length ? here : rows, t = totals(sumRows);
    const cols = colsFor(a), narrow = window.innerWidth <= 860;
    const nSel = S.sel.size;
    // what this view is limited to
    const lim = lv === "adsets" && sc.selC.size ? "in " + plural(sc.selC.size, "campaign", "campaigns")
      : lv === "ads" && sc.selS.size ? "in " + plural(sc.selS.size, "ad set", "ad sets") : lv === "ads" && sc.selC.size ? "in " + plural(sc.selC.size, "campaign", "campaigns") : "";
    const hereN = lv === "campaigns" ? sc.selC.size : lv === "adsets" ? sc.selS.size : sc.selA.size;
    const picked = [sc.selC.size ? plural(sc.selC.size, "campaign", "campaigns") : "", sc.selS.size ? plural(sc.selS.size, "ad set", "ad sets") : "", sc.selA.size ? plural(sc.selA.size, "ad", "ads") : ""].filter(Boolean).join(" · ");
    const said = [lim ? `Showing ${L[3]} <b>${lim}</b>` : "", hereN ? `<b>${plural(hereN, L[2], L[3])}</b> ticked` : ""].filter(Boolean);
    const fbar = nSel || lim ? `<div class="fbar"><span class="fb-t">${said.length ? said.join(" · ") : `<b>${picked}</b> ticked`}</span>
      ${sc.selC.size && lv !== "adsets" ? `<button type="button" class="btn sm" data-view="adsets">View ad sets</button>` : ""}${(sc.selC.size || sc.selS.size) && lv !== "ads" ? `<button type="button" class="btn sm" data-view="ads">View ads</button>` : ""}${nSel ? `<button type="button" class="btn sm ghost" data-clr>Clear</button>` : ""}</div>` : "";
    const rowName = (r) => { const st = stText(r, a); return `<div class="nm4">${ck(S.sel.has(r.id), `data-s="${esc(r.id)}" aria-label="Tick ${esc(r.n)}"`)}<button class="sw${r.on ? " on" : ""}" data-t="${esc(r.id)}" aria-label="Switch ${esc(r.n)} ${r.on ? "off" : "on"}"${S.busy && S.busy.has(r.id) ? " disabled" : ""}></button><div class="nmt"><b title="${esc(r.n)}">${esc(r.n)}</b><span class="s">${esc(subOf(r, a))}</span></div></div>`; };
    const cell = (k, r) => k === "st" ? `<td class="l">${pill(r, a)}</td>` : `<td${gcls(k) ? ` class="${gcls(k)}"` : ""}>${mval(k, r, a)}</td>`;
    const empty = q || lim || lv !== "campaigns" ? `<div class="card pad"><p class="hint" style="margin:0">${q ? "Nothing matches that search." : lim ? `No ${L[3]} ${lim}.` : `No ${L[3]} in this ad account yet.`}</p></div>`
      : `<section class="card artempty">${window.RvArt ? window.RvArt.megaphone(220) : ""}<h2 class="h3">No campaigns yet</h2><p class="sub4">Your first campaign takes a few minutes. Pick where it runs, add a video, and launch.</p><button class="btn pri" data-create>Create your first campaign</button></section>`;
    const allOn = rows.length && here.length === rows.length, someOn = here.length && !allOn;
    const body = !rows.length ? empty : narrow
      ? `<div class="cards5">${rows.map((r) => { const st = stText(r, a); return `<div class="c5${S.sel.has(r.id) ? " sel" : ""}" data-open="${esc(r.id)}"><div class="nm4">${ck(S.sel.has(r.id), `data-s="${esc(r.id)}" aria-label="Tick ${esc(r.n)}"`)}<button class="sw${r.on ? " on" : ""}" data-t="${esc(r.id)}" aria-label="Switch ${esc(r.n)}"></button><div style="flex:1;min-width:0"><b>${esc(r.n)}</b><span class="s"><span class="pl ${st[1]}">${st[0]}</span></span></div></div><div class="mini3"><div><small>${esc(label("spend", a))}</small><b>${mval("spend", r, a)}</b></div><div><small>${esc(label("res", a))}</small><b>${mval("res", r, a)}</b></div><div><small>ROAS</small><b>${mval("roas", r, a)}</b></div></div></div>`; }).join("")}</div>`
      : `<div class="cp-card">${c.loading ? `<div class="cp-load"></div>` : ""}
        <div class="mbar"><button type="button" class="mb-btn" data-sc="-1" aria-label="Scroll the numbers left"><svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5"/></svg></button><span class="mb-l">Metrics</span>
          <div class="mb-track" aria-hidden="true"><div class="mb-thumb"><i></i></div></div><button type="button" class="mb-btn" data-sc="1" aria-label="Scroll the numbers right"><svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></button></div>
        <div class="tw5"><table class="t5"><thead><tr><th class="n"><span class="nmh">${ck(allOn, "data-sall", someOn)}<span>${L[2][0].toUpperCase() + L[2].slice(1)}</span></span></th>${cols.map((k) => `<th class="${k === "st" ? "l" : gcls(k)}">${esc(label(k, a))}</th>`).join("")}</tr></thead><tbody>
        ${rows.map((r) => `<tr class="row${S.sel.has(r.id) ? " sel" : ""}" data-open="${esc(r.id)}"><td class="n">${rowName(r)}</td>${cols.map((k) => cell(k, r)).join("")}</tr>`).join("")}<tr class="fill"><td colspan="${cols.length + 1}"></td></tr></tbody>
        <tfoot><tr><td class="n">Total · ${here.length ? plural(here.length, "selected", "selected") : plural(rows.length, L[2], L[3])}</td>${cols.map((k) => k === "st" ? "<td></td>" : k === "bud" ? `<td>${budSum(sumRows) ? money(budSum(sumRows), a) + "<small>/day</small>" : "—"}</td>` : `<td>${mval(k, t, a)}</td>`).join("")}</tr></tfoot></table></div>
        <div class="cp-foot"><span>${esc(a.plat)} metrics · ${cols.length} columns</span><span>Money in the account's own currency (${esc(a.cur.trim())})</span></div></div>`;
    const open = S.detail ? [...d.campaigns, ...d.adsets, ...d.ads].find((r) => r.id === S.detail) : null;
    const tab = (l) => { const n = sc[l[1]].length, k = l[1] === "campaigns" ? sc.selC.size : l[1] === "adsets" ? sc.selS.size : sc.selA.size; return `<button class="${S.level === l[0] ? "on" : ""}" data-l="${l[0]}">${l[0]}<i>${n}</i>${k ? `<em>${k}</em>` : ""}</button>`; };
    return `${d.stale ? `<div class="note">Showing saved numbers. Meta did not answer just now. ${esc(d.staleWhy)}</div>` : ""}${d.statsError ? `<div class="note">${esc(a.plat)} would not give the numbers just now (${esc(d.statsError)}). Names and on/off status are still live.</div>` : ""}
    <div class="bar4"><div class="seg5">${LEVELS.map(tab).join("")}</div><span class="sp"></span>
     <label class="srch"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2L17 17"/></svg><input id="amq" placeholder="Search" aria-label="Search" value="${esc(S.q || "")}" autocomplete="off"></label>
     <label class="pre"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h9"/></svg><select id="pre" aria-label="Numbers to show">${PRESET_NAMES.map((p) => `<option value="${p[0]}"${p[0] === S.preset ? " selected" : ""}>${p[1]}</option>`).join("")}</select><svg class="chv" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg></label></div>
    ${fbar}${body}
    <div class="hint">Tap a row for every number. Tick rows to see only what is inside them.${c.loading ? ` Updating from ${esc(a.plat)}…${c.cached ? " Showing the copy from " + ago(c.cached) + " meanwhile." : ""}` : ""}${c.failed ? ` ${esc(a.plat)} did not answer just now (${esc(c.failed)}). These are the last numbers we have.` : ""}${d.note ? " " + esc(d.note) : ""}</div>
    ${open ? drawer(open, a) : ""}`;
  };
  function drawer(r, a) {
    const st = stText(r, a), have = ALL[a.p] || ALL.meta, g = (title, ks) => { ks = ks.filter((k) => have.includes(k)); return ks.length ? `<div class="dg"><h4>${title}</h4>${ks.map((k) => `<div class="r"><span>${label(k, a)}</span><b>${mval(k, r, a)}</b></div>`).join("")}</div>` : ""; };
    return `<div class="ov4" data-dclose></div><aside class="drawer" role="dialog" aria-label="${esc(r.n)}"><div style="display:flex;align-items:flex-start;gap:12px"><div style="flex:1"><h2>${esc(r.n)}</h2><div class="hint" style="margin-top:4px"><span class="stt ${st[1]}">${st[0]}</span> · ${esc(st[2])}</div></div><button class="sw${r.on ? " on" : ""}" data-t="${esc(r.id)}" aria-label="Switch on or off" style="margin-top:6px"></button><button class="xbtn" data-dclose aria-label="Close">×</button></div>
    <div class="dgrid"><div><small>Spent</small><b>${mval("spend", r, a)}</b></div><div><small>${esc(r.rl || "Results")}</small><b>${mval("res", r, a)}</b></div><div><small>Cost per result</small><b>${mval("cpr", r, a)}</b></div></div>
    ${g("People", ["reach", "imp", "freq", "cpm"])}${g("Clicks", ["clk", "ctr", "cpc", "out"])}${g("On your website", ["pv", "cpv", "vc", "cpvc", "atc", "cpa", "co", "cpco"])}${g("Sales", ["pur", "res", "cpp", "cpr", "val", "roas", "cvr"])}${g("Messages and leads", ["conv", "cpconv", "leads", "cpl", "regs", "cpreg", "signups", "cpsu"])}${g("Video", ["vp", "vth", "cpvth", "v25", "v50", "v75", "v100", "vavg"])}${g("Engagement", ["eng", "react", "cmt", "shr", "sav"])}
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
    const sk = t.closest("[data-s]"); if (sk) { e.stopPropagation(); S.sel.has(sk.dataset.s) ? S.sel.delete(sk.dataset.s) : S.sel.add(sk.dataset.s); const c = cur(); if (c.d) prune(c.d); AM.draw(); return true; }
    if (t.closest("[data-sall]")) {
      const c = cur(); if (!c.d) return true; const sc = scope(c.d), q = (S.q || "").toLowerCase();
      const rows = sc[levelKey()].filter((r) => !q || r.n.toLowerCase().includes(q) || String(r.id).includes(q)), all = rows.length && rows.every((r) => S.sel.has(r.id));
      rows.forEach((r) => (all ? S.sel.delete(r.id) : S.sel.add(r.id))); prune(c.d); AM.draw(); return true;
    }
    const vw = t.closest("[data-view]"); if (vw) { S.level = vw.dataset.view === "ads" ? "Ads" : "Ad sets"; S.detail = null; AM.draw(); return true; }
    if (t.closest("[data-clr]")) { S.sel.clear(); AM.draw(); return true; }
    const sg = t.closest("[data-sc]"); if (sg) { const tw = document.querySelector(".tw5"); if (tw) tw.scrollBy({ left: +sg.dataset.sc * Math.max(240, (tw.clientWidth - 340) * 0.8), behavior: "smooth" }); return true; }
    const o = t.closest("[data-open]"); if (o) { S.detail = o.dataset.open; AM.draw(); return true; }
    const m = t.closest("[data-m]"); if (m) { S.metric = m.dataset.m; AM.draw(); return true; }
    const l = t.closest("[data-l]"); if (l) { S.level = l.dataset.l; S.detail = null; AM.draw(); return true; }
    if (t.closest("[data-retry]") || t.closest("[data-refresh]")) { ensure(true); return true; }
    return false;
  });
  AM.onChange((e) => {
    if (e.target.id === "pre") { S.preset = e.target.value; sx = 0; AM.draw(); return true; }
    return false;
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "amq") return;
    S.q = e.target.value; const pos = e.target.selectionStart; AM.draw();
    const el = document.getElementById("amq"); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) { /* ignore */ } }
  });
  // ---------- the Metrics scroll bar (a thumb that follows the table sideways; drag it, tap the arrows, or tap the track) ----------
  let sx = 0;
  function mountScroll() {
    const tw = document.querySelector(".tw5"), bar = document.querySelector(".mbar"); if (!tw || !bar) return;
    const track = bar.querySelector(".mb-track"), thumb = bar.querySelector(".mb-thumb");
    const upd = () => {
      const sw = tw.scrollWidth, cw = tw.clientWidth, over = sw > cw + 1; bar.classList.toggle("nov", !over);
      const tr = track.clientWidth, w = over ? Math.max(56, tr * cw / sw) : tr, max = tr - w;
      thumb.style.width = w + "px"; thumb.style.transform = "translateX(" + (over ? tw.scrollLeft / (sw - cw) * max : 0) + "px)";
      tw.classList.toggle("sx", tw.scrollLeft > 2); sx = tw.scrollLeft;
      const b = bar.querySelectorAll(".mb-btn"); b[0].disabled = tw.scrollLeft <= 2; b[1].disabled = tw.scrollLeft >= sw - cw - 2;
    };
    tw.scrollLeft = sx; tw.addEventListener("scroll", upd, { passive: true }); upd();
    let drag = null;
    thumb.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, l: tw.scrollLeft }; thumb.setPointerCapture(e.pointerId); thumb.classList.add("on"); e.preventDefault(); });
    thumb.addEventListener("pointermove", (e) => { if (!drag) return; const sw = tw.scrollWidth, cw = tw.clientWidth, max = track.clientWidth - thumb.offsetWidth; if (max > 0) tw.scrollLeft = drag.l + (e.clientX - drag.x) * (sw - cw) / max; });
    const end = () => { drag = null; thumb.classList.remove("on"); };
    thumb.addEventListener("pointerup", end); thumb.addEventListener("pointercancel", end);
    track.addEventListener("click", (e) => { if (e.target !== track) return; const r = track.getBoundingClientRect(), max = track.clientWidth - thumb.offsetWidth; if (max > 0) tw.scrollTo({ left: (e.clientX - r.left - thumb.offsetWidth / 2) / max * (tw.scrollWidth - tw.clientWidth), behavior: "smooth" }); });
  }
  const prevAfter = AM.afterDraw;
  AM.afterDraw = () => { if (prevAfter) prevAfter(); mountScroll(); };
  window.addEventListener("resize", () => { const t = document.querySelector(".tw5"); if (t) t.dispatchEvent(new Event("scroll")); });
  window.AMPages = { mval, stText, totals, label, store, ensure };
})();
