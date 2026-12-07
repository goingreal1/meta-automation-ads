// ── Home, light and visual: spend hero, what needs you, where people drop off, campaign bars, ad accounts.
// Same data as the previous Home (orders, live Meta daily numbers, balances, reach, AI Team). If anything here fails, the previous Home is drawn instead.
(function () {
  if (window.__hxInstalled) return; window.__hxInstalled = true;
  const oldRender = window.renderOverview;

  const css = `
  .hx{max-width:640px;min-width:0;margin:0 auto;padding:4px 0 24px;color:var(--text);overflow-x:clip}
  .hx>*{min-width:0}
  .hx button{font-family:inherit}
  .hx-greet{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 4px 12px}
  .hx-greet b{font-size:20px;font-weight:750;letter-spacing:-.01em}.hx-greet small{display:block;font-size:12px;color:var(--muted);font-weight:500}
  .hx-hero{padding:18px 18px 8px;border-radius:26px;background:#0f2a66;color:#fff;overflow:hidden}
  .hx-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .hx-hero small{font-size:13px;color:#b8c8ee;font-weight:600}
  .hx-seg{display:flex;background:rgba(255,255,255,.12);border-radius:10px;padding:2px}
  .hx-seg button{height:32px;padding:0 11px;border:0;border-radius:8px;background:transparent;color:#b8c8ee;font-size:12px;font-weight:600;cursor:pointer}
  .hx-seg button.on{background:#fff;color:#0f2a66;font-weight:700}
  .hx-spend{font-size:42px;font-weight:750;letter-spacing:-.03em;margin-top:4px;line-height:1.1}
  .hx-delta{font-size:13px;color:#b8c8ee;font-weight:600;margin-left:8px;letter-spacing:0}
  .hx-spark{display:block;margin-top:6px;width:100%;height:84px}
  .hx-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:12px 0;border-top:1px solid rgba(255,255,255,.14)}
  .hx-three b{display:block;font-size:22px;font-weight:750}.hx-three span{font-size:12px;color:#b8c8ee}
  .hx-note{display:flex;align-items:center;gap:10px;margin-top:12px;padding:10px 14px;border-radius:16px;background:rgba(217,130,0,.14);font-size:13px;color:var(--text)}
  .hx-note span{flex:1}.hx-note button{height:40px;padding:0 14px;border:0;border-radius:12px;background:var(--panel);color:var(--text);font-weight:700;cursor:pointer}
  .hx-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
  .hx-tile{border:0;padding:14px 12px;border-radius:20px;background:var(--panel);color:var(--text);text-align:left;cursor:pointer;box-shadow:0 1px 2px rgba(15,30,70,.06),0 6px 20px rgba(15,30,70,.06)}
  .hx-tile i{width:36px;height:36px;border-radius:12px;display:flex;align-items:center;justify-content:center}
  .hx-tile i svg,.hx-ic svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .hx-tile b{display:block;font-size:20px;font-weight:750;margin-top:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .hx-tile span{display:block;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .hx-ok{display:flex;align-items:center;gap:12px;margin-top:12px;padding:14px 16px;border-radius:20px;background:rgba(24,163,90,.12);font-weight:650}
  .hx-ok i{width:36px;height:36px;border-radius:12px;background:#18a35a;color:#fff;display:flex;align-items:center;justify-content:center;flex:none}
  .hx-ok svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
  .hx-card{min-width:0;overflow:hidden;margin-top:12px;padding:18px;border-radius:24px;background:var(--panel);box-shadow:0 1px 2px rgba(15,30,70,.06),0 6px 20px rgba(15,30,70,.06)}
  .hx-card h3{margin:0;font-size:16px;font-weight:700}
  .hx-ch{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .hx-q{width:44px;height:44px;margin:-10px -10px -10px 0;border:0;background:transparent;color:var(--muted);display:flex;align-items:center;justify-content:center;cursor:pointer}
  .hx-q svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .hx-fn{display:grid;gap:6px;margin-top:12px}
  .hx-drop{display:flex;align-items:center;gap:6px;padding:2px 0 2px 4px;font-size:12px;font-weight:650;color:var(--muted)}
  .hx-drop svg{width:12px;height:12px;stroke:currentColor;fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
  .hx-step{display:flex;align-items:center;gap:10px}
  .hx-bar{height:40px;min-width:48px;border-radius:12px;display:flex;align-items:center;padding:0 12px;color:#fff;font-weight:750;font-size:15px}
  .hx-step em{font-style:normal;font-size:13px;color:var(--muted);white-space:nowrap}
  .hx-cta{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:48px;margin-top:14px;border:0;border-radius:14px;background:#1f6fff;color:#fff;font-size:14px;font-weight:700;cursor:pointer}
  .hx-cta svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
  .hx-link{border:0;background:none;color:#1f6fff;font-size:13px;font-weight:650;cursor:pointer;min-height:44px;padding:0 4px}
  .hx-camp{margin-top:6px;display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
  .hx-camp>div{cursor:pointer}
  .hx-cn{display:flex;gap:10px;align-items:baseline;min-width:0}
  .hx-cn b{flex:1 1 0;font-weight:650;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hx-cn span{flex:none;font-weight:750}
  .hx-cb{height:10px;border-radius:5px;background:var(--panel2);margin-top:8px;overflow:hidden}.hx-cb i{display:block;height:100%;border-radius:5px;background:#1f6fff}
  .hx-dots{display:flex;gap:5px;margin-top:8px;align-items:center;font-size:12px;color:var(--muted)}.hx-dots i{width:12px;height:12px;border-radius:50%;background:#18a35a}
  .hx-pills{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
  .hx-p{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px;border-radius:18px;background:var(--panel2);font-size:13px;font-weight:650}
  .hx-p i{width:8px;height:8px;border-radius:50%;background:#18a35a}.hx-p.bad{background:rgba(229,72,77,.14)}.hx-p.bad i{background:#e5484d}.hx-p.warn{background:rgba(217,130,0,.16)}.hx-p.warn i{background:#d98200}
  .hx-bt{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}.hx-bt td{padding:10px 0;border-bottom:1px solid var(--border)}.hx-bt tr:last-child td{border:0}.hx-bt td:not(:first-child){text-align:right;font-weight:650}
  .hx-empty{padding:18px 4px;color:var(--text2);font-size:14px}
  .hx-ex{padding:8px 0 0}.hx-ex p{margin:0 0 14px;font-size:14px;color:var(--text2);line-height:1.45}.hx-ex b{color:var(--text)}
  [data-theme="light"] body:has(.hx), body[data-theme="light"]:has(.hx){background:#f1f3f8}
  /* Get Started: the next things to set up, one card each */
  .hx-gs{margin-top:12px;padding:16px 14px 14px;border-radius:24px;background:var(--panel);box-shadow:0 1px 2px rgba(15,30,70,.06),0 6px 20px rgba(15,30,70,.06)}
  .hx-gs-h{display:flex;align-items:center;gap:10px;padding:0 4px 0 6px}
  .hx-gs-h>i{width:34px;height:34px;border-radius:50%;background:#1f6fff;color:#fff;display:flex;align-items:center;justify-content:center;flex:none}
  .hx-gs-h>i svg{width:15px;height:15px;fill:currentColor;margin-left:2px}
  .hx-gs-h b{flex:1;min-width:0;font-size:17px;font-weight:750}.hx-gs-h small{display:block;font-size:12px;font-weight:600;color:var(--muted);margin-top:1px}
  .hx-gs-b{width:44px;height:44px;margin:-6px 0;border:0;background:transparent;color:var(--muted);display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none}
  .hx-gs-b svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:transform .15s}
  .hx-gs.min .hx-gs-b.cv svg{transform:rotate(180deg)}
  .hx-gs-l{display:grid;gap:10px;margin-top:14px}.hx-gs.min .hx-gs-l{display:none}
  .hx-gs-r{display:flex;align-items:center;gap:14px;width:100%;min-height:76px;padding:12px 14px;border:0;border-radius:20px;background:var(--panel2);color:inherit;text-align:left;font:inherit;cursor:pointer}
  .hx-gs-r.done{opacity:.7;min-height:0;padding:9px 14px}.hx-gs-r.done .hx-gs-x span{display:none}.hx-gs-r.done .hx-gs-t{width:34px;height:34px;border-radius:11px}.hx-gs-r.done .hx-gs-t svg{width:18px;height:18px}
  .hx-gs-r.next{box-shadow:inset 0 0 0 2px #1f6fff}
  .hx-gs-t{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;flex:none}
  .hx-gs-t svg{width:23px;height:23px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .hx-gs-x{flex:1;min-width:0}.hx-gs-x b{display:block;font-size:15px;font-weight:700}.hx-gs-x span{display:block;font-size:13px;color:var(--muted);margin-top:2px;line-height:1.35}
  .hx-gs-r.done .hx-gs-x b{text-decoration:line-through;text-decoration-thickness:1px}
  .hx-gs-c{width:22px;height:22px;flex:none;display:flex;align-items:center;justify-content:center;color:var(--muted)}
  .hx-gs-c svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
  .hx-gs-r.done .hx-gs-c{background:#18a35a;border-radius:50%;color:#fff;width:24px;height:24px}.hx-gs-r.done .hx-gs-c svg{width:14px;stroke-width:3}
  @media (min-width:761px){.hx>.hx-gs{grid-column:1/-1;margin:0}.hx-gs-l{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .hx-sk{background:rgba(130,145,160,.2);border-radius:14px;animation:hxsh 1.25s ease-in-out infinite}
  .hx-sk.hero{background:#0f2a66;opacity:.6}.hx-sk.card{border-radius:24px;margin-top:12px;background:rgba(130,145,160,.16)}
  /* Laptop: the same Home, laid out wide. Hero and "needs you" side by side, then drop-off and campaigns, then accounts and buyers. */
  @media (min-width:761px){
    .hx{max-width:1280px;display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);column-gap:18px;row-gap:18px;align-items:stretch;padding:6px 0 32px}
    .hx>.hx-greet{grid-column:1/-1;padding:0 2px 2px}.hx-greet b{font-size:26px;font-weight:800}.hx-greet small{font-size:14px}
    .hx>.hx-hero{grid-column:1;grid-row:2;padding:26px 28px 14px;align-self:stretch}
    .hx>.hx-tiles,.hx>.hx-ok{grid-column:2;grid-row:2;margin:0;align-self:stretch;grid-template-columns:minmax(0,1fr);align-content:start;gap:10px}
    .hx>.hx-ok{align-self:start}
    .hx>.hx-note{grid-column:1/-1;grid-row:3;margin:0}
    .hx>.hx-card{margin:0;padding:22px 24px;border-radius:22px;grid-column:1/-1}
    .hx>.hx-card:nth-of-type(odd){grid-column:1}.hx>.hx-card:nth-of-type(even){grid-column:2}
    .hx-spend{font-size:48px;font-weight:800}.hx-spark{height:110px}
    .hx-three{padding:18px 0 8px;gap:18px;margin-top:6px}.hx-three b{font-size:26px}.hx-three span{font-size:13px}
    .hx-tile{display:grid;grid-template-columns:40px minmax(0,1fr);grid-template-rows:auto auto;column-gap:14px;align-items:center;padding:16px 18px;border-radius:20px}
    .hx-tile i{grid-row:1/3;width:40px;height:40px}.hx-tile b{margin:0;font-size:20px}.hx-tile span{font-size:13px}
    .hx-tile:hover,.hx-camp>div:hover{filter:brightness(.98)}
    .hx-ok{padding:16px 18px}
    .hx-pills{margin-top:14px}
    .hx-sk.hero{grid-column:1}
  }
  @keyframes hxsh{0%,100%{opacity:.55}50%{opacity:1}}
  @media (prefers-reduced-motion:reduce){.hx-sk{animation:none}}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const I = {
    card: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="14" rx="3"/><path d="M2 10h20"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
    img: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 5v14"/><path d="m6 13 6 6 6-6"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  };
  const esc = (s) => escH(String(s == null ? "" : s));

  const HX = (window.HX = window.HX || { cache: {} });
  const hkey = () => [typeof activeAccountId !== "undefined" ? activeAccountId : "", OV.range, window.myProfile && window.myProfile.role].join("|");
  // Home is also kept on this device, so the next time the app opens it paints at once and refreshes in the background.
  const LS = "rv_hx:", TTL = 12 * 3600 * 1000;
  const getC = (k) => {
    const m = HX.cache[k]; if (m) return Date.now() - m.at < TTL ? m : null;
    try { const v = JSON.parse(localStorage.getItem(LS + k) || "null"); if (v && v.html && Date.now() - v.at < TTL) { HX.cache[k] = v; return v; } } catch (e) {}
    return null;
  };
  const putC = (k, html) => { const v = { at: Date.now(), html }; HX.cache[k] = v; try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { try { Object.keys(localStorage).filter((x) => x.startsWith(LS)).forEach((x) => localStorage.removeItem(x)); localStorage.setItem(LS + k, JSON.stringify(v)); } catch (z) {} } };
  const skel = () => `<div class="rv-ui"><div class="hx" aria-busy="true" aria-label="Loading"><div class="hx-greet"><div class="hx-sk" style="width:190px;height:26px"></div></div>
    <div class="hx-sk hero" style="height:262px;border-radius:26px"></div>
    <div class="hx-tiles">${[1, 2, 3].map(() => '<div class="hx-sk card" style="height:112px;margin:0"></div>').join("")}</div>
    <div class="hx-sk card" style="height:300px"></div><div class="hx-sk card" style="height:190px"></div></div></div>`;
  // The screen shell asks bvSkel() for a placeholder before it draws Home: give it the last Home we drew (instant, no flash) or a placeholder shaped like the new Home.
  const prevSkel = window.bvSkel;
  window.bvSkel = function (kind) {
    if (kind === undefined && typeof activeTab !== "undefined" && activeTab === "overview") { const c = getC(hkey()); return c ? c.html : skel(); }
    return prevSkel ? prevSkel.apply(this, arguments) : "";
  };
  // Builds Home (and keeps it) without showing it; used by the start-up warm-up. Other ranges can be warmed by passing 1, 7 or 30.
  window.hxWarm = async function (range) { const keep = OV.range; try { if (range) OV.range = range; const p = hx(document.createElement("div"), true, true); OV.range = keep; await p; } catch (e) { OV.range = keep; } };
  window.hxRefresh = function () { HX.cache = {}; try { Object.keys(localStorage).filter((x) => x.startsWith(LS)).forEach((x) => localStorage.removeItem(x)); } catch (e) {} if (typeof liveDaily !== "undefined") liveDaily.at = 0; render(); };

  async function hx(el, quiet, warm) {
    const role = window.myProfile?.role, isAdmin = bvIsAdminRole(), canAds = ["owner", "admin", "buyer"].includes(role);
    const n = OV.range, until = watDate(0), since = watDate(-(n - 1)), pUntil = watDate(-n), pSince = watDate(-(2 * n - 1));
    const tabAtStart = typeof activeTab !== "undefined" ? activeTab : null, ckey = hkey();
    if (!quiet) el.innerHTML = skel();
    const [orders, buyers, , , live, bals, aiReady, , rcCur] = await Promise.all([
      sbQuery("orders", `select=order_status,order_value_naira,media_buyer_id,ordered_at,delivery_stage&ordered_at=gte.${pSince}T00:00:00%2B01:00&order=ordered_at.desc&limit=5000`).catch(() => []),
      isAdmin ? sbQuery("media_buyers", "select=id,code,name&order=code.asc").catch(() => []) : Promise.resolve([]),
      Promise.resolve(null), Promise.resolve(null),
      canAds ? fetchLiveDaily(pSince, until) : Promise.resolve({ ok: true, rows: [], accounts: [] }),
      canAds ? amCall({ action: "balances" }) : Promise.resolve(null),
      canAds ? sbCount("ai_team_images", "status=eq.ready").catch(() => 0) : Promise.resolve(0),
      Promise.resolve(null),
      canAds ? amCall({ action: "reach", since, until }).catch(() => null) : Promise.resolve(null),
    ]);
    const inCur = (d) => d >= since && d <= until, inPrev = (d) => d >= pSince && d <= pUntil;
    const rows = live.rows || [], curRows = rows.filter((r) => inCur(r.date)), prevRows = rows.filter((r) => inPrev(r.date));
    const C = liveSum(curRows), P = liveSum(prevRows), RC = rcCur && rcCur.ok ? rcCur : null;
    const cur = [], old = [];
    (orders || []).forEach((o) => (inCur(ovWat(o.ordered_at)) ? cur : old).push(o));
    const sumV = (a) => a.reduce((t, o) => t + Number(o.order_value_naira || 0), 0), isDel = (o) => o.order_status === "delivered";
    const delCur = cur.filter(isDel), hasAds = canAds && live.ok && (C.spend > 0 || P.spend > 0);
    const dates = ovDates(since, n), spendByDay = new Map();
    curRows.forEach((r) => spendByDay.set(r.date, (spendByDay.get(r.date) || 0) + r.spend));
    const dSpend = dates.map((d) => spendByDay.get(d) || 0);
    const roas = C.spend > 0 && delCur.length ? sumV(delCur) / C.spend : null, cpo = C.spend > 0 && cur.length ? C.spend / cur.length : null;
    const done = cur.filter((o) => ["delivered", "returned", "cancelled", "failed"].includes(o.order_status)), rate = done.length ? delCur.length / done.length * 100 : null;
    const pendingC = cur.filter((o) => o.order_status === "pending").length;

    // spend curve for the hero
    const pts = dSpend.length > 1 ? dSpend : [0, ...dSpend, 0], mx = Math.max(1, ...pts);
    const xy = pts.map((v, i) => [i * (330 / (pts.length - 1)), 78 - (v / mx) * 66]);
    const line = "M" + xy.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L"), area = line + " L330 90 L0 90 Z";
    const dl = hasAds ? ovDelta(C.spend, P.spend, false, true) : null;

    const three = hasAds
      ? [[ovNum(cur.length), "Orders"], [cpo == null ? "—" : fN(cpo), "Each order"], [roas == null ? "—" : roas.toFixed(1) + "x", "Real ROAS"]]
      : [[ovNum(cur.length), "Orders"], [fN(sumV(cur)), "Order value"], [rate == null ? "—" : rate.toFixed(0) + "%", "Delivered"]];

    // what needs you: only real, checkable things
    const tiles = [];
    const stale = (orders || []).filter((o) => o.order_status === "pending" && Date.now() - new Date(o.ordered_at).getTime() > 86400000);
    const lowAcc = ((bals && bals.ok && bals.accounts) || []).filter((a) => !a.error && ((a.available != null && a.low_threshold != null && a.available <= a.low_threshold) || (a.account_status && a.account_status !== 1)));
    if (lowAcc.length) tiles.push({ c: "#e5484d", bg: "rgba(229,72,77,.14)", ic: I.card, v: lowAcc.length === 1 && lowAcc[0].available != null ? fN(lowAcc[0].available) : String(lowAcc.length), l: lowAcc.length === 1 ? lowAcc[0].name || "Ad account" : "accounts need you", go: "wallet" });
    if (stale.length) tiles.push({ c: "#d98200", bg: "rgba(217,130,0,.16)", ic: I.clock, v: String(stale.length), l: "to confirm", go: "orders" });
    if (aiReady > 0) tiles.push({ c: "#1f6fff", bg: "rgba(31,111,255,.14)", ic: I.img, v: String(aiReady), l: aiReady === 1 ? "image to OK" : "images to OK", href: "/ai-team.html" });
    const tilesHtml = tiles.length
      ? `<div class="hx-tiles">${tiles.slice(0, 3).map((t) => `<button type="button" class="hx-tile" onclick="${t.href ? `location.href='${t.href}'` : `bvGoToTab('${t.go}')`}"><i style="background:${t.bg};color:${t.c}">${t.ic}</i><b>${esc(t.v)}</b><span>${esc(t.l)}</span></button>`).join("")}</div>`
      : `<div class="hx-ok"><i>${I.check}</i>All clear</div>`;

    // funnel (website ads): reached > clicked > opened page > ordered
    let funnel = "";
    if (hasAds && C.clicks > 0) {
      const first = RC && RC.reach > 0 ? RC.reach : C.impressions, firstLabel = RC && RC.reach > 0 ? "Reached" : "Seen";
      const steps = [[firstLabel, first, null]];
      steps.push(["Clicked", C.clicks, first > 0 ? C.clicks / first * 100 : null, "clicked"]);
      if (C.lpv > 0) steps.push(["Opened page", C.lpv, C.clicks > 0 ? Math.min(100, C.lpv / C.clicks * 100) : null, "stayed"]);
      const prevV = steps[steps.length - 1][1];
      steps.push(["Ordered", cur.length, prevV > 0 ? cur.length / prevV * 100 : null, "ordered"]);
      const colors = ["#1f6fff", "#3d86ff", "#5c9bff", cur.length > 0 ? "#18a35a" : "#e5484d"];
      funnel = `<section class="hx-card"><div class="hx-ch"><h3>Where people drop off</h3><button type="button" class="hx-q" onclick="hxExplain()" aria-label="How to read this">${I.info}</button></div>
        <div class="hx-fn">${steps.map((s, i) => `<div>${s[2] != null ? `<div class="hx-drop">${I.down}${s[2] < 10 ? s[2].toFixed(1) : Math.round(s[2])}% ${s[3]}</div>` : ""}<div class="hx-step"><div class="hx-bar" style="width:${Math.max(14, Math.sqrt(s[1] / (steps[0][1] || 1)) * 100 * 0.72)}%;background:${colors[Math.min(i, colors.length - 1)]}">${ovNum(s[1])}</div><em>${esc(s[0])}</em></div></div>`).join("")}</div>
        <button type="button" class="hx-cta" onclick="hxJourney()">See what visitors did${I.arrow}</button></section>`;
    }

    // campaigns as bars
    const byC = new Map();
    curRows.forEach((r) => { const k = r.campaign_id || r.campaign_name || "Campaign"; const x = byC.get(k) || { name: r.campaign_name || "Campaign", id: r.campaign_id || "", spend: 0, res: 0 }; x.spend += r.spend; x.res += (r.results != null ? r.results : r.kind === "purchase" ? r.purchases : r.conversations) || 0; byC.set(k, x); });
    const camps = [...byC.values()].filter((x) => x.spend > 0).sort((a, b) => b.spend - a.spend).slice(0, 3), topSpend = camps.length ? camps[0].spend : 1;
    const campHtml = hasAds ? `<section class="hx-card"><div class="hx-ch"><h3>Campaigns</h3><button type="button" class="hx-link" onclick="hxCampaign()">See all</button></div>
      ${camps.length ? `<div class="hx-camp">${camps.map((x) => `<div data-id="${esc(x.id || "")}" data-name="${esc(x.name)}" onclick="hxCampaign(this)"><div class="hx-cn"><b>${esc(x.name)}</b><span>${fN(x.spend)}</span></div><div class="hx-cb"><i style="width:${Math.max(4, x.spend / topSpend * 100)}%"></i></div><div class="hx-dots">${Array.from({ length: Math.min(8, x.res) }, () => "<i></i>").join("")}<span style="margin-left:${x.res ? 4 : 0}px">${x.res} result${x.res === 1 ? "" : "s"}</span></div></div>`).join("")}</div>` : `<div class="hx-empty">No campaign spent money in this period.</div>`}</section>` : "";

    // ad accounts
    const accs = (bals && bals.ok && bals.accounts) || [];
    const accHtml = accs.length ? `<section class="hx-card"><h3>Ad accounts</h3><div class="hx-pills">${accs.map((a) => { const bad = !a.error && ((a.available != null && a.low_threshold != null && a.available <= a.low_threshold) || (a.account_status && a.account_status !== 1)); return `<span class="hx-p ${a.error ? "warn" : bad ? "bad" : ""}"><i></i>${esc(a.name || "Account")}</span>`; }).join("")}</div></section>` : "";

    // media buyers (admins)
    const byBuyer = new Map(); cur.forEach((o) => { const k = o.media_buyer_id || "none"; const r = byBuyer.get(k) || { n: 0, rev: 0 }; r.n++; r.rev += Number(o.order_value_naira || 0); byBuyer.set(k, r); });
    const nameOf = (id) => { const b = (buyers || []).find((x) => x.id === id); return b ? (b.name || b.code) : "Unassigned"; };
    const buyerHtml = isAdmin && byBuyer.size ? `<section class="hx-card"><div class="hx-ch"><h3>Media buyers</h3><button type="button" class="hx-link" onclick="bvGoToTab('leaderboard')">Leaderboard</button></div><table class="hx-bt">${[...byBuyer.entries()].sort((a, b) => b[1].n - a[1].n).map(([id, r]) => `<tr><td>${esc(id === "none" ? "Unassigned" : nameOf(id))}</td><td>${r.n}</td><td>${fN(r.rev)}</td></tr>`).join("")}</table></section>` : "";

    const failed = canAds && live.ok ? (live.accounts || []).filter((a) => a.error) : [];
    const notes = (canAds && !live.ok ? `<div class="hx-note"><span>Live numbers from Meta could not be loaded just now.</span><button type="button" onclick="hxRefresh()">Try again</button></div>` : "")
      + (failed.length ? `<div class="hx-note"><span>${failed.map((a) => esc(a.name || "An ad account")).join(", ")} could not be read from Meta, so ${failed.length === 1 ? "its" : "their"} numbers are missing.</span><button type="button" onclick="hxRefresh()">Retry</button></div>` : "");

    const hour = new Date(Date.now() + 3600000).getUTCHours(), first = String(window.myProfile?.display_name || "").split(" ")[0];
    const greet = (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening") + (first ? ", " + esc(first) : "");
    const spendLabel = hasAds ? "Spent" : "Orders";
    if (!warm && tabAtStart !== null && typeof activeTab !== "undefined" && activeTab !== tabAtStart) return; // the person already moved to another screen
    if (quiet && !warm && !el.querySelector(".hx")) return;
    el.innerHTML = `<div class="rv-ui"><div class="hx">
      <div class="hx-greet"><div><b>${greet}</b></div></div>
      <div id="hxStartSlot" style="display:contents"></div>
      <div class="hx-hero"><div class="hx-row"><small>${spendLabel}</small><div class="hx-seg">${[[1, "Today"], [7, "7d"], [30, "30d"]].map((r) => `<button type="button" class="${n === r[0] ? "on" : ""}" onclick="OV.range=${r[0]};render()">${r[1]}</button>`).join("")}</div></div>
        <div class="hx-spend">${hasAds ? fN(C.spend) : ovNum(cur.length)}${dl && dl.t ? `<span class="hx-delta">${esc(dl.t)}</span>` : ""}</div>
        ${hasAds ? `<svg class="hx-spark" viewBox="0 0 330 90" preserveAspectRatio="none" aria-hidden="true"><path d="${area}" fill="rgba(120,170,255,.22)"/><path d="${line}" fill="none" stroke="#7fb0ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>` : '<div style="height:14px"></div>'}
        <div class="hx-three">${three.map((t) => `<div><b>${esc(t[0])}</b><span>${esc(t[1])}</span></div>`).join("")}</div></div>
      ${notes}${tilesHtml}${funnel}${campHtml}${accHtml}${buyerHtml}</div></div>`;
    putC(ckey, el.innerHTML);
    hxStartDraw();
  }


  // ── Get Started: what to set up next, from the real state of the account ──
  const GS_ICONS = {
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    page: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    wallet: '<svg viewBox="0 0 24 24"><path d="M3 7a3 3 0 0 1 3-3h12v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3"/><path d="M21 9H6a3 3 0 0 1-3-2M21 9v6h-4a3 3 0 0 1 0-6z"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
    rocket: '<svg viewBox="0 0 24 24"><path d="M5 15c-1 1-1.5 4-1.5 4s3-.5 4-1.5"/><path d="M12 15 9 12c1-4 4-8 11-8 0 7-4 10-8 11z"/><circle cx="15" cy="9" r="1.2"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };
  const gsKey = (n) => "rv_gs_" + n + ":" + (window.myProfile && window.myProfile.id || "");
  const gsGet = (n) => { try { return localStorage.getItem(gsKey(n)); } catch (e) { return null; } };
  const gsSet = (n, v) => { try { v ? localStorage.setItem(gsKey(n), v) : localStorage.removeItem(gsKey(n)); } catch (e) {} };
  function gsHtml(st) {
    const need = st.items.filter((i) => !i.optional), left = need.filter((i) => !i.done).length, next = st.items.find((i) => !i.done);
    const row = (i) => `<button type="button" class="hx-gs-r ${i.done ? "done" : ""} ${i === next ? "next" : ""}" onclick="hxStartGo('${i.go[0]}','${i.go[1] || ""}')"><span class="hx-gs-t" style="background:${i.c}22;color:${i.c}">${GS_ICONS[i.ic]}</span>
      <span class="hx-gs-x"><b>${esc(i.title)}</b><span>${esc(i.text)}</span></span><span class="hx-gs-c">${i.done ? I.check : GS_ICONS.chev}</span></button>`;
    return `<section class="hx-gs ${gsGet("min") ? "min" : ""}" id="hxStart"><div class="hx-gs-h"><i><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></i>
      <b>Get Started<small>${left === 1 ? "1 step left" : left + " steps left"}</small></b>
      <button type="button" class="hx-gs-b cv" onclick="hxStartMin()" aria-label="Show or hide the steps">${GS_ICONS.up}</button>
      <button type="button" class="hx-gs-b" onclick="hxStartClose()" aria-label="Close Get Started">${GS_ICONS.x}</button></div>
      <div class="hx-gs-l">${st.items.map(row).join("")}</div></section>`;
  }
  // Painted at once from the last answer, then refreshed from the account.
  window.hxStartDraw = async function () {
    const slot = document.getElementById("hxStartSlot"); if (!slot) return;
    if (!["owner", "admin", "buyer"].includes(window.myProfile && window.myProfile.role) || Date.now() - Number(gsGet("off") || 0) < 3 * 86400000) { slot.innerHTML = ""; return; }
    const paint = (st) => { const s = document.getElementById("hxStartSlot"); if (s) s.innerHTML = st && !st.done ? gsHtml(st) : ""; };
    try { const c = JSON.parse(gsGet("st") || "null"); if (c) paint(c); } catch (e) {}
    const st = await bvSetupState().catch(() => null);
    if (!st) return;
    gsSet("st", JSON.stringify(st)); paint(st);
  };
  window.hxStartGo = (tab, sec) => bvSetupGo(tab, sec);
  window.hxStartMin = () => { gsSet("min", gsGet("min") ? "" : "1"); const e = document.getElementById("hxStart"); if (e) e.classList.toggle("min"); };
  window.hxStartClose = () => { gsSet("off", String(Date.now())); const s = document.getElementById("hxStartSlot"); if (s) s.innerHTML = ""; if (typeof bvToast === "function") bvToast("Get Started hidden for 3 days. It comes back until your setup is finished."); };

  window.hxExplain = function () {
    const old = document.getElementById("hxSheet"); if (old) old.remove();
    const w = document.createElement("div"); w.id = "hxSheet";
    w.innerHTML = `<div class="cx-scrim" style="position:fixed;inset:0;background:rgba(8,14,30,.45);z-index:9998"></div><div class="cx-sheet" role="dialog" aria-label="How to read this" style="position:fixed;left:0;right:0;bottom:0;max-height:88vh;overflow:auto;background:var(--panel);border-radius:28px 28px 0 0;padding:10px 20px calc(22px + env(safe-area-inset-bottom));z-index:9999;max-width:560px;margin:0 auto;color:var(--text)">
      <div style="width:40px;height:5px;border-radius:3px;background:var(--panel2);margin:0 auto 14px"></div><h3 style="font-size:19px;font-weight:750;margin:0 0 12px">How to read this</h3><div class="hx-ex">
      <p><b>Reached</b> is how many different people saw your ads.</p><p><b>Clicked</b> is how many tapped the link in your ad.</p>
      <p><b>Opened page</b> is how many of those actually saw your page load. The rest left before it opened.</p><p><b>Ordered</b> is the orders you recorded in this period.</p>
      <p>The percentage between two steps is how many of the step above carried on. A small number at the bottom means people see your page but do not buy.</p></div>
      <button type="button" class="hx-cta" onclick="document.getElementById('hxSheet').remove()">Got it</button></div>`;
    w.querySelector(".cx-scrim").onclick = () => w.remove();
    document.body.appendChild(w);
  };
  // Home -> Campaigns. A campaign card opens that campaign; "See all" opens the list with every campaign. The date range follows the one Home was showing.
  window.hxCampaign = function (node) {
    const id = node && node.dataset ? node.dataset.id : "", name = node && node.dataset ? node.dataset.name : "";
    const r = OV.range === 1 ? "today" : OV.range === 30 ? "last30" : "last7";
    if (typeof am !== "undefined") { if (typeof CP !== "undefined" && !CP.cxPrev) CP.cxPrev = { range: am.range, filter: am.filter }; am.range = r; am.filter = "all"; am.level = "campaigns"; }
    if (typeof CP !== "undefined") { CP.mlevel = "campaigns"; CP.mDetail = false; CP.sel = null; CP.cxTrail = []; CP.cxPending = id || name ? { id: id || "", name: name || "" } : null; }
    bvGoToTab("campaigns");
  };
  window.hxJourney = function () { if (typeof window.jnOpen === "function") window.jnOpen(); else bvGoToTab("journeys"); };

  window.renderOverview = async function (el) {
    const c = getC(hkey());
    try {
      if (c) {
        if (!el.querySelector(".hx")) el.innerHTML = c.html;
        hxStartDraw();
        if (window.rcHomeBanner) window.rcHomeBanner(el);
        if (Date.now() - c.at > 45000) { await hx(el, true); if (window.rcHomeBanner) window.rcHomeBanner(el); } // refresh quietly in the background; no placeholder, no flash
        return;
      }
      await hx(el, false);
      if (window.rcHomeBanner) window.rcHomeBanner(el);
    } catch (e) { console.error("home", e); await oldRender(el); }
  };
})();
