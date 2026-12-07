// ── Order to cash: what each delivered order really costs, and where the money leaks between the ad click and cash in hand.
// Reads the same data as Home: orders (status, delivery), live Meta spend, and the live ad list for ad names and spend.
// Nothing here changes data. Tapping a row opens a sheet; the only way out is the screens that already exist (Orders, Campaigns).
(function () {
  if (window.__o2cInstalled) return; window.__o2cInstalled = true;
  const esc = (s) => escH(String(s == null ? "" : s));
  const O2C = { range: 7, seq: 0 };
  const RANGE = { 1: "today", 7: "last7", 30: "last30" };
  const I = {
    phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    truck: '<svg viewBox="0 0 24 24"><path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.2"/><circle cx="18.5" cy="18.5" r="2.2"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M22 17l-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  };
  const css = `
  .oc{max-width:640px;margin:0 auto;padding:2px 0 28px;color:var(--text);min-width:0}
  .oc svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
  .oc button{font-family:inherit}
  .oc-title{margin:0;padding:0 4px 10px;font-size:30px;font-weight:800;letter-spacing:-.02em}
  .oc-sub{padding:0 4px 12px;font-size:13px;color:var(--muted);margin-top:-6px}
  .oc-seg{display:flex;background:var(--panel2);border:1px solid var(--border);border-radius:11px;padding:2px;margin-bottom:14px}
  .oc-seg button{flex:1;height:34px;border:0;border-radius:9px;background:transparent;color:var(--text2);font-size:13px;font-weight:600;cursor:pointer}
  .oc-seg button.on{background:var(--panel);color:var(--text);box-shadow:0 1px 3px rgba(15,30,70,.14)}
  .oc-hero{border-radius:24px;background:linear-gradient(160deg,#10306f,#0b1f4d);color:#fff;padding:18px 20px 14px}
  .oc-hero small{font-size:13px;color:#b9c9ef;font-weight:600}
  .oc-big{font-size:46px;font-weight:800;letter-spacing:-.03em;line-height:1.1;margin-top:2px}
  .oc-big em{font-style:normal;font-size:13px;margin-left:8px;font-weight:700;letter-spacing:0}
  .oc-big em.up{color:#ff9a9d}.oc-big em.dn{color:#8fe0b3}
  .oc-meta{font-size:13px;color:#cfdcf7;margin-top:8px;line-height:1.45}.oc-meta b{color:#fff}
  .oc-row3{display:flex;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.15)}
  .oc-row3>div{flex:1;min-width:0}.oc-row3 b{display:block;font-size:19px;font-weight:750;white-space:nowrap}.oc-row3 span{font-size:11.5px;color:#b9c9ef}
  .oc-sec{display:flex;justify-content:space-between;align-items:baseline;padding:22px 4px 8px}
  .oc-sec b{font-size:20px;font-weight:750;letter-spacing:-.01em}
  .oc-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .oc-card{border:1px solid var(--border);background:var(--panel);border-radius:20px;padding:14px;text-align:left;cursor:pointer;color:var(--text);min-width:0}
  .oc-card i{width:36px;height:36px;border-radius:12px;display:flex;align-items:center;justify-content:center}
  .oc-card b{display:block;font-size:19px;font-weight:750;margin-top:10px}
  .oc-card span{display:block;font-size:12px;color:var(--muted);line-height:1.3}
  .oc-card.zero{opacity:.6}
  .oc-grp{background:var(--panel);border:1px solid var(--border);border-radius:18px;overflow:hidden}
  .oc-li{display:flex;align-items:center;gap:12px;padding:12px 14px;min-height:56px;border-bottom:1px solid var(--border);width:100%;background:transparent;border-left:0;border-right:0;border-top:0;text-align:left;color:var(--text);cursor:pointer}
  .oc-li:last-child{border-bottom:0}
  .oc-li.static{cursor:default}
  .oc-li .t{flex:1;min-width:0}.oc-li .t b{display:block;font-size:15.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .oc-li .t span{display:block;font-size:12.5px;color:var(--muted);margin-top:1px}
  .oc-li .v{font-size:15px;font-weight:650;white-space:nowrap}
  .oc-li .ch svg{width:16px;height:16px;stroke:var(--muted);stroke-width:2.4}
  .oc-dot{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:#fff;flex:none}
  .oc-bar{height:6px;border-radius:3px;background:var(--panel2);margin-top:7px;overflow:hidden}.oc-bar i{display:block;height:100%;border-radius:3px}
  .oc-ok{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:18px;background:rgba(24,163,90,.12);font-weight:650}
  .oc-ok i{width:34px;height:34px;border-radius:11px;background:#18a35a;color:#fff;display:flex;align-items:center;justify-content:center}
  .oc-empty{padding:26px 18px;text-align:center;color:var(--text2);font-size:14px;line-height:1.5}
  .oc-note{padding:6px 6px 0;font-size:12.5px;color:var(--muted);line-height:1.45}
  .oc-sk{background:var(--panel2);border-radius:20px;animation:ocsh 1.25s ease-in-out infinite}@keyframes ocsh{50%{opacity:.55}}
  .oc-dim{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:1200;display:flex;align-items:flex-end;justify-content:center}
  .oc-sheet{background:var(--panel);color:var(--text);width:100%;max-width:560px;max-height:86vh;overflow:auto;border-radius:26px 26px 0 0;padding:8px 16px 22px;box-shadow:0 -8px 30px rgba(0,0,0,.18)}
  .oc-sheet .grab{width:38px;height:5px;border-radius:3px;background:var(--borderStrong,#c7c7cc);margin:0 auto 12px}
  .oc-sheet h2{margin:0;font-size:22px;font-weight:800;letter-spacing:-.01em}.oc-sheet .sub{font-size:13px;color:var(--muted);margin:2px 0 12px}
  .oc-kp{display:flex;gap:8px;margin-bottom:12px}.oc-kp div{flex:1;background:var(--panel2);border-radius:16px;padding:12px;min-width:0}
  .oc-kp b{display:block;font-size:19px;font-weight:800;white-space:nowrap}.oc-kp span{font-size:11.5px;color:var(--muted)}
  .oc-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:48px;margin-top:10px;border:0;border-radius:14px;background:#1f6fff;color:#fff;font-size:15px;font-weight:700;cursor:pointer;text-decoration:none}
  .oc-btn.soft{background:var(--panel2);color:#1f6fff}
  .oc-acts{display:flex;gap:8px;flex:none}.oc-acts a{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;text-decoration:none}
  @media (max-width:760px){.oc-title,.oc-sub{display:none}.oc-card b{font-size:17px}.oc-big{font-size:42px}}
  @media (min-width:761px){
    .oc{max-width:1180px;display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);column-gap:20px;align-items:start}
    .oc>.oc-head,.oc>.oc-full{grid-column:1/-1}
    .oc-seg{max-width:380px}
    .oc-cards{grid-template-columns:minmax(0,1fr)}
    .oc-card{display:grid;grid-template-columns:40px minmax(0,1fr);grid-template-rows:auto auto;column-gap:14px;align-items:center;padding:16px 18px}
    .oc-card i{grid-row:1/3;width:40px;height:40px}.oc-card b{margin:0}
    .oc-sheet{border-radius:26px;margin:auto;max-height:80vh}.oc-dim{align-items:center}
  }`;
  const addCss = () => { if (document.getElementById("o2cCss")) return; const st = document.createElement("style"); st.id = "o2cCss"; st.textContent = css; document.head.appendChild(st); };
  const num = (n) => Number(n || 0).toLocaleString("en-NG");
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : null);
  const money = (n) => (n == null ? "—" : fN(n));
  const short = (n) => (n == null ? "—" : Math.abs(n) >= 1e6 ? "₦" + (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "m" : Math.abs(n) >= 1e5 ? "₦" + Math.round(n / 1000) + "k" : fN(n));
  const rateColor = (r) => (r == null ? "#8c887c" : r >= 70 ? "#18a35a" : r >= 50 ? "#d98200" : "#e5484d");
  const ago = (iso) => { const m = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000); return m < 60 ? Math.round(m) + "m ago" : m < 1440 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; };
  const waLink = (p) => { const d = String(p || "").replace(/\D/g, ""); if (!d) return ""; const n = d.startsWith("0") ? "234" + d.slice(1) : d; return "https://wa.me/" + n; };

  function skel() { return `<div class="oc"><div class="oc-head"><div class="oc-sk" style="height:34px;margin-bottom:14px"></div><div class="oc-sk" style="height:210px;border-radius:24px"></div></div><div class="oc-sk" style="height:120px;margin-top:16px"></div><div class="oc-sk" style="height:200px;margin-top:16px"></div></div>`; }

  function openSheet(html) {
    closeSheet();
    const d = document.createElement("div"); d.className = "oc-dim"; d.id = "ocDim";
    d.innerHTML = `<div class="oc-sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    d.addEventListener("click", (e) => { if (e.target === d) closeSheet(); });
    document.body.appendChild(d);
  }
  function closeSheet() { document.getElementById("ocDim")?.remove(); }
  window.o2cClose = closeSheet;

  async function load() {
    const n = O2C.range, until = watDate(0), since = watDate(-(n - 1)), pSince = watDate(-(2 * n - 1)), pUntil = watDate(-n);
    const role = window.myProfile?.role, canAds = ["owner", "admin", "buyer"].includes(role);
    const [orders, live, adList] = await Promise.all([
      sbQuery("orders", `select=id,order_status,order_value_naira,ordered_at,delivery_stage,shipbubble_error,meta_ad_id,customer_name,customer_phone,customer_state,product_name&ordered_at=gte.${pSince}T00:00:00%2B01:00&order=ordered_at.desc&limit=5000`).catch(() => []),
      canAds ? fetchLiveDaily(pSince, until).catch(() => ({ ok: false, rows: [] })) : Promise.resolve({ ok: true, rows: [] }),
      canAds && typeof activeAccountId !== "undefined" && activeAccountId ? sbFn("ads-manager", { action: "list_cached", range: RANGE[n], status: "all" }).catch(() => null) : Promise.resolve(null),
    ]);
    const inCur = (d) => d >= since && d <= until, inPrev = (d) => d >= pSince && d <= pUntil;
    const rows = live.rows || [];
    const spend = liveSum(rows.filter((r) => inCur(r.date))).spend, pSpend = liveSum(rows.filter((r) => inPrev(r.date))).spend;
    const cur = [], prev = [];
    (orders || []).forEach((o) => { const d = ovWat(o.ordered_at); if (inCur(d)) cur.push(o); else if (inPrev(d)) prev.push(o); });
    const adById = new Map();
    ((adList && adList.ads) || []).forEach((a) => adById.set(String(a.id), a));
    return { n, cur, prev, spend, pSpend, hasSpend: !!(live.ok && spend > 0), adById, canAds };
  }

  function stats(list) {
    const s = { n: list.length, delivered: 0, confirmed: 0, returned: 0, cancelled: 0, stale: [], failed: [], cash: 0 };
    const now = Date.now();
    list.forEach((o) => {
      const st = o.order_status;
      if (st === "delivered") { s.delivered++; s.cash += Number(o.order_value_naira || 0); }
      if (["valid", "delivered", "returned"].includes(st)) s.confirmed++;
      if (st === "returned") s.returned++;
      if (st === "cancelled") s.cancelled++;
      if (st === "pending" && now - new Date(o.ordered_at).getTime() > 86400000) s.stale.push(o);
      if (o.shipbubble_error && st !== "delivered" && st !== "returned" && st !== "cancelled") s.failed.push(o);
    });
    s.pending = list.filter((o) => o.order_status === "pending");
    return s;
  }

  function adRows(D) {
    const by = new Map();
    D.cur.forEach((o) => {
      const k = o.meta_ad_id ? String(o.meta_ad_id) : "";
      const g = by.get(k) || { id: k, orders: 0, delivered: 0 };
      g.orders++; if (o.order_status === "delivered") g.delivered++;
      by.set(k, g);
    });
    return [...by.values()].map((g) => {
      const meta = g.id ? D.adById.get(g.id) : null, sp = meta ? Number(meta.spend || 0) : null;
      return { ...g, name: g.id ? (meta && meta.name) || "Ad " + g.id.slice(-5) : "No ad tracked", spend: sp, rate: pct(g.delivered, g.orders), each: sp != null && g.delivered > 0 ? sp / g.delivered : null };
    }).sort((a, b) => b.orders - a.orders).slice(0, 8);
  }

  function draw(c, D) {
    const S = stats(D.cur), P = stats(D.prev);
    const costDel = D.hasSpend && S.delivered > 0 ? D.spend / S.delivered : null, costOrd = D.hasSpend && S.n > 0 ? D.spend / S.n : null;
    const pCost = D.pSpend > 0 && P.delivered > 0 ? D.pSpend / P.delivered : null;
    const dl = costDel != null && pCost != null && Math.abs(costDel - pCost) >= 1 ? { d: costDel - pCost } : null;
    const ads = adRows(D), bad = ads.filter((a) => a.id && a.orders >= 5 && a.rate != null && a.rate < 60);
    const range = O2C.range;
    const label = range === 1 ? "today" : "the last " + range + " days";

    const hero = D.hasSpend
      ? `<small>Real cost per delivered order</small>
         <div class="oc-big">${costDel != null ? money(costDel) : "—"}${dl ? `<em class="${dl.d > 0 ? "up" : "dn"}">${dl.d > 0 ? "↑" : "↓"} ${money(Math.abs(dl.d))}</em>` : ""}</div>
         <div class="oc-meta">${S.n === 0 ? "No orders in " + label + " yet." : S.delivered === 0 ? `You spent <b>${money(D.spend)}</b> and none of your ${num(S.n)} orders is delivered yet.` : `Per order placed you pay <b>${money(costOrd)}</b>. But only ${num(S.delivered)} of ${num(S.n)} orders were delivered, so each delivered order costs <b>${money(costDel)}</b>.`}</div>
         <div class="oc-row3"><div><b>${short(D.spend)}</b><span>Ad spend</span></div><div><b>${num(S.delivered)}</b><span>Delivered</span></div><div><b>${short(S.cash)}</b><span>Cash in</span></div></div>`
      : `<small>Delivered orders</small>
         <div class="oc-big">${num(S.delivered)}</div>
         <div class="oc-meta">${D.canAds ? "Connect an ad account with spend to see what each delivered order costs." : "Your orders from click to delivery."}</div>
         <div class="oc-row3"><div><b>${num(S.n)}</b><span>Orders</span></div><div><b>${num(S.confirmed)}</b><span>Confirmed</span></div><div><b>${short(S.cash)}</b><span>Cash in</span></div></div>`;

    const tile = (key, ic, bg, col, v, l) => `<button type="button" class="oc-card ${v === 0 ? "zero" : ""}" onclick="o2cOpen('${key}')"><i style="background:${bg};color:${col}">${ic}</i><b>${num(v)}${key === "ads" ? (v === 1 ? " ad" : " ads") : key === "pend" ? (v === 1 ? " order" : " orders") : " failed"}</b><span>${l}</span></button>`;
    const cards = `<div class="oc-cards">${tile("pend", I.phone, "rgba(217,130,0,.16)", "#c77800", S.pending.length, "Waiting to be confirmed")}${tile("fail", I.truck, "rgba(229,72,77,.14)", "#d23a40", S.failed.length, "Delivery failed. Fix the address")}${D.canAds ? tile("ads", I.down, "rgba(31,111,255,.12)", "#1f6fff", bad.length, "Many orders never delivered") : ""}</div>`;

    const row = (t, s, v, extra) => `<div class="oc-li static"><div class="t"><b>${t}</b><span>${s}</span></div><div class="v"${extra || ""}>${v}</div></div>`;
    const funnel = `<div class="oc-grp">${row("Orders", "Placed in " + label, num(S.n))}${row("Confirmed", (pct(S.confirmed, S.n) ?? 0) + "% of orders", num(S.confirmed))}${row("Delivered and paid", (pct(S.delivered, S.confirmed) ?? 0) + "% of confirmed", num(S.delivered))}</div>`;

    const wasted = (k) => (costOrd != null ? ` · ${money(k * costOrd)} of ad spend` : "");
    const lost = [["Never confirmed", "Pending for more than a day", S.stale.length], ["Delivery failed", "Shipbubble could not deliver", S.failed.length], ["Returned", "After delivery", S.returned], ["Cancelled", "Customer or you cancelled", S.cancelled]];
    const lostHtml = lost.some((x) => x[2] > 0)
      ? `<div class="oc-grp">${lost.map((x) => row(x[0], x[1] + wasted(x[2]), num(x[2]), x[2] ? ' style="color:#e5484d"' : "")).join("")}</div>`
      : `<div class="oc-ok"><i>${I.check}</i>No leaks in ${label}</div>`;

    const adsHtml = ads.length
      ? `<div class="oc-grp">${ads.map((a, i) => `<button type="button" class="oc-li" onclick="o2cOpen('ad${i}')"><div class="oc-dot" style="background:${a.id ? rateColor(a.rate) : "#8c887c"}">${i + 1}</div><div class="t"><b>${esc(a.name)}</b><span>${num(a.orders)} orders · ${num(a.delivered)} delivered${a.rate != null ? " · " + a.rate + "%" : ""}</span><div class="oc-bar"><i style="width:${a.rate || 0}%;background:${rateColor(a.rate)}"></i></div></div><div class="v">${a.each != null ? money(a.each) : "—"}</div><div class="ch">${I.chev}</div></button>`).join("")}</div><div class="oc-note">Right side: what each delivered order cost on that ad. Only the active ad account's spend is matched to ads.</div>`
      : `<div class="oc-grp"><div class="oc-empty">No orders in ${label} yet. When orders come in, you will see which ads bring cash.</div></div>`;

    c.innerHTML = `<div class="rv-ui"><div class="oc">
      <div class="oc-head"><h1 class="oc-title">Order to cash</h1><div class="oc-sub">Every naira, from the ad click to cash in your hand</div>
        <div class="oc-seg">${[[1, "Today"], [7, "7 days"], [30, "30 days"]].map((r) => `<button type="button" class="${O2C.range === r[0] ? "on" : ""}" onclick="o2cRange(${r[0]})">${r[1]}</button>`).join("")}</div>
        <div class="oc-hero">${hero}</div></div>
      <div><div class="oc-sec"><b>Needs you</b></div>${cards}</div>
      <div><div class="oc-sec"><b>From click to cash</b></div>${funnel}</div>
      <div><div class="oc-sec"><b>Where money is lost</b></div>${lostHtml}</div>
      <div><div class="oc-sec"><b>Which ads bring cash</b></div>${adsHtml}</div>
    </div></div>`;
    window.__o2cData = { S, ads, bad, costOrd };
  }

  function orderRow(o) {
    const wa = waLink(o.customer_phone), tel = o.customer_phone ? "tel:" + String(o.customer_phone).replace(/[^\d+]/g, "") : "";
    return `<div class="oc-li static"><div class="t"><b>${esc(o.customer_name || "Customer")}</b><span>${money(o.order_value_naira)}${o.customer_state ? " · " + esc(o.customer_state) : ""} · ${ago(o.ordered_at)}</span></div>
      <div class="oc-acts">${tel ? `<a href="${tel}" aria-label="Call" style="background:rgba(24,163,90,.14);color:#18a35a">${I.phone}</a>` : ""}${wa ? `<a href="${wa}" target="_blank" rel="noopener" aria-label="WhatsApp" style="background:rgba(31,111,255,.12);color:#1f6fff">${I.chat}</a>` : ""}</div></div>`;
  }

  window.o2cOpen = function (key) {
    const D = window.__o2cData; if (!D) return;
    if (key === "pend" || key === "fail") {
      const list = (key === "pend" ? D.S.pending : D.S.failed).slice(0, 30);
      openSheet(`<h2>${key === "pend" ? "Waiting to be confirmed" : "Delivery failed"}</h2><div class="sub">${key === "pend" ? "Call or message each customer to confirm" : "Fix the address or phone, then book delivery again from Orders"}</div>
        ${list.length ? `<div class="oc-grp">${list.map(orderRow).join("")}</div>` : `<div class="oc-empty">Nothing here.</div>`}
        <button type="button" class="oc-btn" onclick="o2cClose();bvGoToTab('orders')">Open Orders</button>`);
    } else if (key === "ads") {
      openSheet(`<h2>Ads to look at</h2><div class="sub">Under 60% of their orders were delivered</div>
        <div class="oc-grp">${D.bad.map((a) => `<div class="oc-li static"><div class="t"><b>${esc(a.name)}</b><span>${num(a.orders)} orders · ${num(a.delivered)} delivered · ${a.rate}%</span></div><div class="v">${a.each != null ? money(a.each) : "—"}</div></div>`).join("") || `<div class="oc-empty">Nothing here.</div>`}</div>
        <button type="button" class="oc-btn" onclick="o2cClose();bvGoToTab('campaigns')">Open Campaigns</button>`);
    } else if (key.startsWith("ad")) {
      const a = D.ads[Number(key.slice(2))]; if (!a) return;
      openSheet(`<h2>${esc(a.name)}</h2><div class="sub">${a.spend != null ? money(a.spend) + " spent in this range" : "Spend not matched to this ad"}</div>
        <div class="oc-kp"><div><b>${num(a.orders)}</b><span>Orders</span></div><div><b>${num(a.delivered)}</b><span>Delivered</span></div><div><b>${a.each != null ? money(a.each) : "—"}</b><span>Cost each</span></div></div>
        <div class="oc-grp"><div class="oc-li static"><div class="t"><b>Delivered rate</b><span>Delivered orders out of all orders from this ad</span></div><div class="v" style="color:${rateColor(a.rate)}">${a.rate == null ? "—" : a.rate + "%"}</div></div></div>
        <button type="button" class="oc-btn" onclick="o2cClose();bvGoToTab('campaigns')">See in Campaigns</button>`);
    }
  };

  window.o2cRange = function (n) { O2C.range = n; render(); };

  window.renderO2C = async function (c) {
    addCss();
    const my = ++O2C.seq;
    c.innerHTML = skel();
    try {
      const D = await load();
      if (my !== O2C.seq || activeTab !== "o2c") return;
      draw(c, D);
    } catch (e) {
      if (my === O2C.seq) c.innerHTML = `<div class="rv-ui"><div class="oc"><div class="oc-full"><div class="oc-grp"><div class="oc-empty">Could not load this screen. ${esc(e.message || "")}</div></div></div></div></div>`;
    }
  };
})();
