// ── Ad Spend & ROAS: where the money went and how much came back as cash. Replaces the old tile-wall screen.
// Every number the old screen showed is still here: the ladder holds the four ROAS levels, awaiting payout and fees; the buyer table opens
// to all its columns; the day-by-day rows open to the full table. Spend is live from Meta; orders and cash come from the same sources as before.
// Nothing here changes data.
(function () {
  if (window.__pfInstalled) return; window.__pfInstalled = true;
  const esc = (s) => escH(String(s == null ? "" : s));
  const PF = { preset: 30, from: "", to: "", seq: 0, cols: false, rowsAll: false, force: false, at: null };
  const num = (v) => Number(v) || 0;
  const css = `
  .pf{max-width:1180px;margin:0 auto;padding:2px 0 28px;color:var(--text);min-width:0}
  .pf svg{stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
  .pf-head{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:12px}.pf-head>div:first-child{flex:1;min-width:220px}
  .pf h1{margin:0;font-size:28px;font-weight:800;letter-spacing:-.02em}.pf .sub{font-size:13.5px;color:var(--muted);margin-top:2px}
  .pf-ctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .pf-seg{display:flex;background:var(--panel2);border:1px solid var(--border);border-radius:11px;padding:2px}
  .pf-seg button{border:0;background:transparent;color:var(--text2);padding:7px 13px;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;white-space:nowrap}
  .pf-seg button.on{background:var(--panel);color:var(--text);box-shadow:0 1px 3px rgba(15,30,70,.14)}
  .pf input[type=date]{width:auto;background:var(--panel2);border:1px solid var(--border);color:var(--text);border-radius:9px;padding:7px 9px;font-size:12.5px}
  .pf-btn{height:36px;padding:0 14px;border-radius:10px;border:1.5px solid var(--borderStrong,#d6d1c4);background:var(--panel);color:var(--text);font-weight:700;font-size:13px;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
  .pf svg rect{stroke:none}
  .pf-card{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:16px 18px;min-width:0;margin-bottom:14px}.pf-card h3{margin:0 0 2px;font-size:16px;font-weight:750}.pf-card .s{font-size:12.5px;color:var(--muted);margin-bottom:12px}
  .pf-ls{display:grid;grid-template-columns:minmax(0,230px) minmax(0,1fr) 150px;gap:16px;align-items:center;padding:10px 0;border-bottom:1px solid var(--border)}.pf-ls:last-of-type{border:0}
  .pf-ls b{display:block;font-size:14.5px}.pf-ls .d{display:block;font-size:12px;color:var(--muted);line-height:1.4;margin-top:1px}
  .pf-lb{height:22px;border-radius:7px;background:var(--panel2);overflow:hidden}.pf-lb i{display:block;height:100%;border-radius:7px;min-width:3px}
  .pf-lv{text-align:right}.pf-lv b{font-family:'Fraunces',Georgia,serif;font-size:21px;font-weight:600;white-space:nowrap}.pf-lv span{display:block;font-size:12px;font-weight:800;color:#1877F2}
  .pf-chips{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.pf-chips span{font-size:12.5px;font-weight:650;background:var(--panel2);border-radius:99px;padding:6px 12px;color:var(--text2)}.pf-chips b{font-weight:800;color:var(--text)}
  .pf-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}
  .pf-t{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:13px 15px;min-width:0}.pf-t small{font-size:12px;color:var(--muted);font-weight:600;display:block}
  .pf-t b{display:block;font-size:24px;font-weight:800;margin:4px 0 1px;letter-spacing:-.01em;white-space:nowrap}.pf-t span{font-size:12px;color:var(--muted)}
  .pf-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:14px}
  .pf table{width:100%;border-collapse:collapse}.pf th{font-size:11px;font-weight:700;color:var(--muted);text-align:right;padding:7px 8px;border-bottom:1px solid var(--border);letter-spacing:.03em;white-space:nowrap}
  .pf th:first-child,.pf td:first-child{text-align:left}.pf td{padding:10px 8px;text-align:right;font-size:13.5px;border-bottom:1px solid var(--border);white-space:nowrap}.pf tr:last-child td{border:0}
  .pf td b{font-weight:750}.pf tr.tot td{background:var(--panel2);font-weight:700}.pf .dly td:nth-child(2),.pf .dly th:nth-child(2){text-align:left;max-width:240px;overflow:hidden;text-overflow:ellipsis}
  .pf-scroll{overflow-x:auto}
  .pf-more{display:block;margin:10px 0 0;border:0;background:transparent;color:#1877F2;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit;padding:0}
  .pf-note{display:flex;gap:8px;font-size:12.5px;color:var(--text2);background:rgba(217,130,0,.1);border:1px solid rgba(217,130,0,.28);border-radius:11px;padding:9px 12px;line-height:1.45;margin-bottom:14px}
  .pf-empty{padding:26px 14px;text-align:center;color:var(--text2);font-size:14px}
  .pf-mob{display:none;background:#14130f;color:#fff;border-radius:20px;padding:16px 18px;margin-bottom:12px}.pf-mob small{font-size:11px;font-weight:700;letter-spacing:.06em;color:#b4b0a6}
  .pf-mob .n{font-family:'Fraunces',Georgia,serif;font-size:42px;font-weight:600;line-height:1.05;margin:4px 0}
  .pf-mob .r2{display:flex;gap:8px;margin-top:10px}.pf-mob .r2 div{flex:1;background:rgba(255,255,255,.09);border-radius:12px;padding:8px 10px;min-width:0}.pf-mob .r2 b{display:block;font-size:16px}.pf-mob .r2 span{font-size:11px;color:#b4b0a6}
  .pf-bl{display:none}.pf-lr{display:flex;align-items:center;gap:11px;padding:10px 0;border-bottom:1px solid var(--border)}.pf-lr:last-child{border:0}
  .pf-lr .mid{flex:1;min-width:0}.pf-lr .mid b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pf-lr .mid span{font-size:12px;color:var(--muted)}.pf-lr .rt{text-align:right}.pf-lr .rt b{display:block;font-size:15px}.pf-lr .rt span{font-size:11px;color:var(--muted)}
  .pf-sk{background:var(--panel2);border-radius:16px;animation:pfsh 1.25s ease-in-out infinite}@keyframes pfsh{50%{opacity:.55}}
  @media (max-width:900px){.pf h1{display:none}.pf-mob{display:block}.pf-g{grid-template-columns:1fr}.pf-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.pf-ls{grid-template-columns:minmax(0,1fr) auto;gap:10px}.pf-lb{display:none}
    .pf-bt{display:none}.pf-bl{display:block}.pf-ctl{width:100%}.pf-ctl .pf-seg{flex:1}.pf-ctl .pf-seg button{flex:1;padding:7px 4px}}`;
  const addCss = () => { if (document.getElementById("pfCss")) return; const st = document.createElement("style"); st.id = "pfCss"; st.textContent = css; document.head.appendChild(st); };
  const money = (n) => (n >= 1e6 ? "₦" + (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : fN(n));
  const x2 = (a, b) => (b > 0 ? (a / b).toFixed(2) + "x" : "—");
  const dmy = (d) => { try { return new Date(d + "T12:00:00").toLocaleDateString("en-NG", { day: "numeric", month: "short" }); } catch (e) { return d; } };
  const PALETTE = ["#1877F2", "#12843d", "#d98200", "#7a4fd0", "#c0332f", "#0f8b8d", "#b5479a", "#5a6b7b"];
  const colorOf = (s) => { let h = 0; for (const ch of String(s || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
  const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase();

  function range() {
    if (PF.preset === "custom" && PF.from && PF.to) return [PF.from, PF.to];
    const n = PF.preset === 7 ? 7 : 30;
    return [watDate(-(n - 1)), watDate(0)];
  }

  async function load(force) {
    const [from, to] = range();
    const [live, roasRaw, rep] = await Promise.all([
      fetchLiveDaily(from, to, force),
      fetchBuyerRoas(from, to),
      supabaseClient.rpc("rv_report", { p_from: from, p_to: to }).then((r) => (r.error ? {} : r.data || {})).catch(() => ({})),
    ]);
    const { list, tot } = bvMergeLiveSpend(roasRaw, live.rows);
    PF.at = new Date();
    return { from, to, live, list, tot, rep };
  }

  function chart(D) {
    const byDay = liveByDay(D.live.rows), days = [...byDay.keys()].sort();
    if (!days.length) return `<div class="pf-empty">No spend in these days.</div>`;
    const orders = new Map((D.rep.days || []).map((d) => [d.day, num(d.placed)]));
    const sp = days.map((d) => byDay.get(d).spend), od = days.map((d) => orders.get(d) || 0);
    const mxS = Math.max(1, ...sp), mxO = Math.max(1, ...od), n = days.length, w = 520, h = 190, step = w / n;
    const bars = sp.map((v, i) => { const bh = Math.max(2, (h - 8) * (v / mxS)); return `<rect x="${(i * step + step * 0.12).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${(step * 0.76).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="#cfe0fb"><title>${dmy(days[i])}: ${fN(v)} spent, ${od[i]} orders</title></rect>`; }).join("");
    const line = od.map((v, i) => (i ? "L" : "M") + (i * step + step / 2).toFixed(1) + " " + ((h - 8) * (1 - v / mxO) + 8).toFixed(1)).join(" ");
    return `<svg width="100%" height="190" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${bars}<path d="${line}" stroke="#14130f" stroke-width="2.4" fill="none" vector-effect="non-scaling-stroke"/></svg>
      <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted);margin-top:4px"><span>${dmy(days[0])}</span><span>${dmy(days[Math.floor(n / 2)])}</span><span>${dmy(days[n - 1])}</span></div>`;
  }

  function draw(c, D) {
    const T = D.tot, t = liveSum(D.live.rows), rep = D.rep.totals || {};
    const S = num(T.spend), net = num(T.confirmed) + num(T.awaiting) - num(T.fees), dash = "—";
    const delivN = num(rep.delivered), cpd = S > 0 && delivN > 0 ? S / delivN : null;
    window._bvLastRoasExport = { fromDate: D.from, toDate: D.to, buyerList: D.list };
    const acct = typeof accountsList !== "undefined" ? accountsList.find((a) => a.id === activeAccountId) : null;
    const dates = PF.preset === "custom"
      ? `<input type="date" id="pfFrom" value="${esc(D.from)}"><input type="date" id="pfTo" value="${esc(D.to)}"><button type="button" class="pf-btn" onclick="pfApply()">Apply</button>` : "";
    const seg = `<div class="pf-seg">${[[7, "7 days"], [30, "30 days"], ["custom", "Dates"]].map(([k, l]) => `<button type="button" class="${PF.preset === k ? "on" : ""}" onclick="pfPreset('${k}')">${l}</button>`).join("")}</div>`;
    const upd = PF.at ? PF.at.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" }) : "";
    const head = `<div class="pf-head"><div><h1>Ad Spend &amp; ROAS</h1><div class="sub">Where the money went, and how much of it came back as cash · live from Meta${upd ? ", updated " + upd : ""}</div></div>
      <div class="pf-ctl">${seg}${dates}<button type="button" class="pf-btn" onclick="pfRefresh()"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/></svg>Refresh</button><button type="button" class="pf-btn" onclick="bvExportRoasCsv()"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>CSV</button></div></div>
      ${typeof liveNotice === "function" ? liveNotice(D.live) : ""}`;

    // 1. the ladder
    const top = Math.max(1, num(T.revenue), num(T.delivered), num(T.confirmed), net, S);
    const w = (v) => Math.max(0, Math.min(100, (v / top) * 100)).toFixed(1);
    const step = (title, desc, val, color, roas, label) => `<div class="pf-ls"><div><b>${title}</b><span class="d">${desc}</span></div><div class="pf-lb"><i style="width:${w(val)}%;background:${color}"></i></div><div class="pf-lv"><b>${S > 0 || val > 0 ? money(val) : dash}</b>${roas ? `<span>${roas} ${label}</span>` : ""}</div></div>`;
    const ladder = `<div class="pf-card"><h3>From spend to cash</h3><div class="s">Read down the list. Each line is a stricter test of the same ${S > 0 ? money(S) : "spend"}.</div>
      ${step("Ad spend", "What Meta charged you", S, "#14130f", "", "")}
      ${step("Orders placed", "Every order not cancelled or returned. Includes orders nobody confirmed.", num(T.revenue), "#b9d3f8", x2(T.revenue, S), "ROAS")}
      ${step("Delivered", "Orders marked delivered. Not proof of payment.", num(T.delivered), "#7fb0f3", x2(T.delivered, S), "Delivered ROAS")}
      ${step("Cash in hand", "Payments confirmed: transfers, plus cash on delivery already paid out to you.", num(T.confirmed), "#1877F2", x2(T.confirmed, S), "Real ROAS")}
      ${step("After fees", "Cash, plus delivered cash on delivery not yet paid out, minus Shipbubble fees.", net, "#12843d", x2(net, S), "Net ROAS")}
      <div class="pf-chips"><span>Awaiting payout <b>${fN(T.awaiting)}</b> · ${num(T.awaitingOrders)} cash-on-delivery order${num(T.awaitingOrders) === 1 ? "" : "s"}</span><span>Shipbubble fees <b>${fN(T.fees)}</b></span><span>ROAS including awaiting payout <b>${x2(num(T.confirmed) + num(T.awaiting), S)}</b></span><span>Unassigned orders <b>${num(T.unassigned)}</b></span></div></div>`;

    const mobHero = `<div class="pf-mob"><small>COST PER DELIVERED ORDER</small><div class="n">${cpd == null ? dash : fN(cpd)}</div><div style="font-size:12.5px;color:#d8d4c8">${S > 0 ? money(S) + " spent" : "No spend"} · ${delivN} order${delivN === 1 ? "" : "s"} delivered</div>
      <div class="r2"><div><b>${x2(T.confirmed, S)}</b><span>Real ROAS</span></div><div><b>${money(num(T.confirmed))}</b><span>cash in hand</span></div></div></div>`;

    // 2. the cost tiles
    const tiles = `<div class="pf-tiles">
      <div class="pf-t"><small>Cost per order</small><b>${num(T.orders) > 0 && S > 0 ? fN(S / T.orders) : dash}</b><span>${num(T.orders)} order${num(T.orders) === 1 ? "" : "s"}</span></div>
      <div class="pf-t"><small>Cost per delivered order</small><b>${cpd == null ? dash : fN(cpd)}</b><span>${delivN ? delivN + " delivered · same as Reports" : "no delivered orders yet"}</span></div>
      <div class="pf-t"><small>Conversations</small><b>${D.live.ok ? t.conversations.toLocaleString("en-NG") : dash}</b><span>${D.live.ok && t.costPerConv != null ? fN(t.costPerConv) + " each" : "from message ads"}</span></div>
      <div class="pf-t"><small>Impressions</small><b>${D.live.ok ? t.impressions.toLocaleString("en-NG") : dash}</b><span>${D.live.ok ? t.clicks.toLocaleString("en-NG") + " link clicks" + (t.linkCtr != null ? " · " + t.linkCtr.toFixed(1) + "% CTR" : "") : ""}</span></div></div>`;

    // 3. by media buyer
    const buyers = D.list.filter((r) => r.spend || r.orders).sort((a, b) => b.spend - a.spend);
    const nm = (r) => (r.buyer ? esc(r.buyer.name) : '<span style="color:var(--muted)">Unattributed</span>');
    const cell = (v, d) => (v ? fN(v) : d);
    const cols = PF.cols;
    const bHead = cols ? "<tr><th>BUYER</th><th>SPENT</th><th>CONVERSATIONS</th><th>COST PER<br>CONVERSATION</th><th>ORDERS</th><th>COST PER<br>ORDER</th><th>REVENUE</th><th>ROAS</th><th>DELIVERED<br>ROAS</th><th>REAL<br>ROAS</th><th>AWAITING<br>PAYOUT</th><th>ROAS INCL.<br>AWAITING</th><th>NET<br>ROAS</th></tr>"
      : "<tr><th>BUYER</th><th>SPENT</th><th>ORDERS</th><th>COST PER<br>ORDER</th><th>REAL<br>ROAS</th><th>NET<br>ROAS</th></tr>";
    const bRow = (r, tot) => {
      const netR = num(r.confirmed) + num(r.awaiting) - num(r.fees), cls = (a) => roasCls(a, r.spend);
      const name = tot ? "Whole team" : nm(r);
      return cols
        ? `<tr class="${tot ? "tot" : ""}"><td><b>${name}</b></td><td>${fN(r.spend)}</td><td>${num(r.conversations)}</td><td>${r.conversations ? fN(r.spend / r.conversations) : dash}</td><td>${num(r.orders)}</td><td>${r.orders ? fN(r.spend / r.orders) : dash}</td><td>${fN(r.revenue)}</td>
          <td class="${cls(r.revenue)}">${x2(r.revenue, r.spend)}</td><td class="${cls(r.delivered)}">${x2(r.delivered, r.spend)}</td><td class="${cls(r.confirmed)}" title="Confirmed payments only: transfers and cash on delivery already paid out.">${x2(r.confirmed, r.spend)}</td>
          <td>${cell(r.awaiting, dash)}</td><td class="${cls(num(r.confirmed) + num(r.awaiting))}">${x2(num(r.confirmed) + num(r.awaiting), r.spend)}</td><td class="${cls(netR)}" title="After Shipbubble delivery and cash-on-delivery fees on delivered orders.">${x2(netR, r.spend)}</td></tr>`
        : `<tr class="${tot ? "tot" : ""}"><td><b>${name}</b></td><td>${fN(r.spend)}</td><td>${num(r.orders)}</td><td>${r.orders ? fN(r.spend / r.orders) : dash}</td><td class="${cls(r.confirmed)}"><b>${x2(r.confirmed, r.spend)}</b></td><td class="${cls(netR)}">${x2(netR, r.spend)}</td></tr>`;
    };
    const bList = buyers.map((r) => `<div class="pf-lr"><div class="mid"><b>${nm(r)}</b><span>${fN(r.spend)} spent · ${num(r.orders)} orders</span></div><div class="rt"><b>${x2(r.confirmed, r.spend)}</b><span>Real ROAS</span></div></div>`).join("");
    const byBuyer = `<div class="pf-card"><h3>By media buyer</h3><div class="s">Same numbers as the Leaderboard, with the spend detail${acct ? "" : ""}</div>
      ${buyers.length ? `<div class="pf-bt pf-scroll"><table>${bHead}${buyers.map((r) => bRow(r, false)).join("")}${buyers.length > 1 ? bRow(T, true) : ""}</table></div><div class="pf-bl">${bList}</div>
      <button type="button" class="pf-more pf-bt" onclick="pfCols()">${cols ? "Show fewer columns" : "All 12 columns (conversations, awaiting payout, and more)"}</button>` : `<div class="pf-empty">No spend or orders in this range yet.</div>`}</div>`;

    // 4. day by day, per ad set
    const rows = (D.live.rows || []).filter((r) => !activeAccountId || r.account_id === activeAccountId).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.spend - a.spend)).slice(0, 500);
    const hasPurchases = rows.some((r) => r.purchases > 0), hasWeb = rows.some((r) => r.kind === "purchase");
    const shown = PF.rowsAll ? rows : rows.slice(0, 6);
    const ctr = (r) => (r.impressions ? r.ctr.toFixed(2) + "%" : dash);
    const dHead = PF.rowsAll
      ? `<tr><th>DATE</th><th>AD SET</th><th>SPENT</th><th>CONVERSATIONS</th><th>COST PER<br>CONVERSATION</th>${hasPurchases ? "<th>PURCHASES</th>" : ""}${hasWeb ? "<th>LANDING PAGE<br>VIEWS</th><th>COST PER<br>PAGE VIEW</th>" : ""}<th>IMPRESSIONS</th><th>REACH</th><th>CLICKS</th><th>CTR</th><th>CPC</th><th>CPM</th><th>FREQUENCY</th></tr>`
      : `<tr><th>DATE</th><th>AD SET</th><th>SPENT</th><th>CONVERSATIONS</th>${hasPurchases ? "<th>PURCHASES</th>" : ""}<th>CLICKS</th><th>CTR</th></tr>`;
    const dRow = (r) => PF.rowsAll
      ? `<tr><td>${esc(r.date)}</td><td title="${esc(r.adset_name || "")}">${esc(r.adset_name || dash)}</td><td>${fN(r.spend)}</td><td>${r.conversations}</td><td>${r.cost_per_conversation != null ? fN(r.cost_per_conversation) : dash}</td>${hasPurchases ? `<td>${r.purchases}</td>` : ""}${hasWeb ? `<td>${r.kind === "purchase" ? (r.landing_page_views || 0).toLocaleString("en-NG") : dash}</td><td>${r.kind === "purchase" && r.cost_per_landing_page_view != null ? fN(r.cost_per_landing_page_view) : dash}</td>` : ""}<td>${r.impressions.toLocaleString("en-NG")}</td><td>${r.reach.toLocaleString("en-NG")}</td><td>${r.clicks.toLocaleString("en-NG")}</td><td class="${ctrCls(r.ctr)}">${ctr(r)}</td><td>${r.cpc ? fN(r.cpc) : dash}</td><td>${r.cpm ? fN(r.cpm) : dash}</td><td>${r.reach ? r.frequency.toFixed(2) + "×" : dash}</td></tr>`
      : `<tr><td>${esc(r.date)}</td><td title="${esc(r.adset_name || "")}">${esc(r.adset_name || dash)}</td><td>${fN(r.spend)}</td><td>${r.conversations}</td>${hasPurchases ? `<td>${r.purchases}</td>` : ""}<td>${r.clicks.toLocaleString("en-NG")}</td><td>${ctr(r)}</td></tr>`;
    const daily = `<div class="pf-card"><h3>Every day, per ad set${acct ? " · " + esc(acct.nickname || acct.name || "") : ""}</h3><div class="s">${rows.length} row${rows.length === 1 ? "" : "s"} for these days</div>
      ${!D.live.ok ? "" : !rows.length ? `<div class="pf-empty">No ad spend in this date range for this ad account.</div>` : `<div class="pf-scroll"><table class="dly">${dHead}${shown.map(dRow).join("")}</table></div>
      ${rows.length > 6 ? `<button type="button" class="pf-more" onclick="pfRows()">${PF.rowsAll ? "Show fewer rows" : "See all " + rows.length + " rows, with reach, CPM and frequency"}</button>` : ""}`}</div>`;

    c.innerHTML = `<div class="pf">${head}${mobHero}${ladder}${tiles}<div class="pf-g"><div class="pf-card"><h3>Spend and orders by day</h3><div class="s">Bars are spend. The line is orders placed.</div>${chart(D)}</div>${byBuyer}</div>${daily}</div>`;
  }

  const skel = () => `<div class="pf"><div class="pf-sk" style="height:34px;width:240px;margin-bottom:14px"></div><div class="pf-sk" style="height:300px;margin-bottom:14px"></div><div class="pf-sk" style="height:90px;margin-bottom:14px"></div><div class="pf-sk" style="height:240px"></div></div>`;
  window.pfPreset = (k) => { PF.preset = k === "custom" ? "custom" : Number(k); if (k === "custom") { PF.from = PF.from || watDate(-29); PF.to = PF.to || watDate(0); } render(); };
  window.pfApply = () => { const a = document.getElementById("pfFrom")?.value, b = document.getElementById("pfTo")?.value; if (a && b) { PF.from = a; PF.to = b; PF.preset = "custom"; render(); } };
  window.pfRefresh = () => { PF.force = true; render(); };
  window.pfCols = () => { PF.cols = !PF.cols; render(); };
  window.pfRows = () => { PF.rowsAll = !PF.rowsAll; render(); };

  // Same name and arguments as the old screen, so anything that called it keeps working.
  window.renderPerformance = async function (c, fromDate, toDate, force) {
    addCss();
    if (fromDate && toDate) { PF.from = fromDate; PF.to = toDate; PF.preset = "custom"; }
    const my = ++PF.seq, f = !!(force || PF.force); PF.force = false;
    c.innerHTML = skel();
    try {
      const D = await load(f);
      if (my !== PF.seq || activeTab !== "performance") return;
      draw(c, D);
    } catch (e) {
      if (my === PF.seq) c.innerHTML = `<div class="pf"><div class="pf-card"><div class="pf-empty">Could not load Ad Spend &amp; ROAS. ${esc(e.message || "")}</div></div></div>`;
    }
  };
})();
