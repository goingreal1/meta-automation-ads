// ── Leaderboard: who turns ad spend into cash. Replaces the old table screen.
// Same data and the same privacy rule as before: every buyer sees the whole ranking, but only an owner/admin (or the buyer themselves)
// sees a buyer's spend, and so anything worked out from spend (cost per delivered order, ROAS). Orders and delivery come from
// rv_leaderboard_facts, which carries no spend. Nothing here changes data.
(function () {
  if (window.__lbInstalled) return; window.__lbInstalled = true;
  const esc = (s) => escH(String(s == null ? "" : s));
  const LB = { days: 30, rank: null, seq: 0 };
  const num = (v) => Number(v) || 0;
  const css = `
  .lb{max-width:1180px;margin:0 auto;padding:2px 0 28px;color:var(--text);min-width:0}
  .lb svg{stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
  .lb-head{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:12px}.lb-head>div:first-child{flex:1;min-width:220px}
  .lb h1{margin:0;font-size:28px;font-weight:800;letter-spacing:-.02em}.lb .sub{font-size:13.5px;color:var(--muted);margin-top:2px}
  .lb-ctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .lb-seg{display:flex;background:var(--panel2);border:1px solid var(--border);border-radius:11px;padding:2px}
  .lb-seg button{border:0;background:transparent;color:var(--text2);padding:7px 13px;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;white-space:nowrap}
  .lb-seg button.on{background:var(--panel);color:var(--text);box-shadow:0 1px 3px rgba(15,30,70,.14)}
  .lb select{width:auto;padding:8px 12px;border-radius:11px;font-size:13.5px;font-weight:600}
  .lb-btn{height:36px;padding:0 14px;border-radius:10px;border:1.5px solid var(--borderStrong,#d6d1c4);background:var(--panel);color:var(--text);font-weight:700;font-size:13px;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
  .lb-pod{display:grid;grid-template-columns:1.15fr 1fr 1fr;gap:14px;margin:6px 0 14px}
  .lb-pc{background:var(--panel);border:1px solid var(--border);border-radius:18px;padding:16px 18px;position:relative;min-width:0}
  .lb-pc.first{background:#14130f;color:#fff;border-color:#14130f}.lb-pc.first .mut{color:#b4b0a6}
  .lb-pc .top{display:flex;align-items:center;gap:10px}.lb-pc .rk{font-family:'Fraunces',Georgia,serif;font-size:30px;font-weight:600;line-height:1;color:var(--muted)}.lb-pc.first .rk{color:#fff}
  .lb-pc .nm{font-weight:750;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mut{color:var(--muted);font-size:12.5px}
  .lb-pc .big{font-family:'Fraunces',Georgia,serif;font-size:38px;font-weight:600;line-height:1.1;margin:10px 0 2px;white-space:nowrap}.lb-pc .big small{font-family:inherit;font-size:13px;font-weight:600;margin-left:6px;color:var(--muted)}.lb-pc.first .big small{color:#b4b0a6}
  .lb-pc .mini{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;margin-top:8px;font-size:12.5px;line-height:1.45}
  .lb-crown{position:absolute;right:16px;top:14px;color:#f2c14e;width:22px;height:22px}
  .lb-av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:13px;color:#fff;flex:none}.lb-av.sm{width:28px;height:28px;font-size:11px}
  .lb-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
  .lb-card{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:16px 18px;min-width:0;margin-bottom:14px}.lb-card h3{margin:0 0 2px;font-size:16px;font-weight:750}.lb-card .s{font-size:12.5px;color:var(--muted);margin-bottom:12px}
  .lb table{width:100%;border-collapse:collapse}.lb th{font-size:11px;font-weight:700;color:var(--muted);text-align:right;padding:7px 8px;border-bottom:1px solid var(--border);letter-spacing:.03em;white-space:nowrap}
  .lb th:nth-child(-n+2),.lb td:nth-child(-n+2){text-align:left}.lb td{padding:11px 8px;text-align:right;font-size:13.5px;border-bottom:1px solid var(--border)}.lb tr:last-child td{border:0}
  .lb td b{font-weight:750}.lb td small{display:block;font-size:11.5px;color:var(--muted)}.lb tr.row{cursor:pointer}.lb tr.row:hover td{background:var(--panel2)}.lb tr.me td{background:rgba(24,119,242,.08)}
  .lb tr.tot td{background:var(--panel2);font-weight:700}
  .lb-nm{display:flex;align-items:center;gap:10px;text-align:left}.lb-nm b{display:block}
  .lb-vd{display:inline-block;font-size:11.5px;font-weight:700;border-radius:99px;padding:3px 10px}.lb-vd.g{background:rgba(18,132,61,.14);color:#12843d}.lb-vd.b{background:rgba(229,72,77,.14);color:#c0332f}
  .lb-note{display:flex;gap:8px;font-size:12.5px;color:var(--text2);background:rgba(217,130,0,.1);border:1px solid rgba(217,130,0,.28);border-radius:11px;padding:9px 12px;line-height:1.45;margin-top:12px}.lb-note svg{width:16px;height:16px;color:#b8770a;margin-top:1px}
  .lb-info{font-size:12.5px;color:var(--text2);background:var(--panel2);border-radius:11px;padding:9px 12px;line-height:1.5;margin-bottom:14px}
  .lb-you{display:none;background:#14130f;color:#fff;border-radius:20px;padding:16px 18px;margin-bottom:12px}.lb-you small{font-size:11px;font-weight:700;letter-spacing:.06em;color:#b4b0a6}
  .lb-you .n{font-family:'Fraunces',Georgia,serif;font-size:44px;font-weight:600;line-height:1.05;margin:4px 0}.lb-you .n em{font-style:normal;font-size:16px;color:#b4b0a6;font-family:inherit;font-weight:600}
  .lb-you .r2{display:flex;gap:8px;margin-top:10px}.lb-you .r2 div{flex:1;background:rgba(255,255,255,.09);border-radius:12px;padding:8px 10px;min-width:0}.lb-you .r2 b{display:block;font-size:16px}.lb-you .r2 span{font-size:11px;color:#b4b0a6}
  .lb-mb{display:none}
  .lb-lr{display:flex;align-items:center;gap:11px;padding:11px 0;border-bottom:1px solid var(--border);cursor:pointer}.lb-lr:last-child{border:0}.lb-lr .rk{width:22px;font-weight:800;font-size:15px;color:var(--muted)}
  .lb-lr .mid{flex:1;min-width:0}.lb-lr .mid b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lb-lr .mid span{font-size:12px;color:var(--muted)}.lb-lr .rt{text-align:right}.lb-lr .rt b{display:block;font-size:15px}.lb-lr .rt span{font-size:11px;color:var(--muted)}
  .lb-lr.me{background:rgba(24,119,242,.08);margin:0 -18px;padding:11px 18px}
  .lb-ov{position:fixed;inset:0;z-index:100001;background:rgba(10,10,9,.45);display:flex;align-items:flex-end;justify-content:center}
  .lb-sh{background:var(--panel);color:var(--text);width:100%;max-width:560px;max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:8px 18px 20px;box-shadow:0 -10px 40px rgba(0,0,0,.25)}
  .lb-gr{width:38px;height:5px;border-radius:3px;background:var(--borderStrong,#d6d1c4);margin:0 auto 12px}.lb-sh h3{margin:0;font-size:20px}
  .lb-kp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.lb-kp div{background:var(--panel2);border-radius:12px;padding:9px 11px}.lb-kp b{display:block;font-size:18px;font-weight:800}.lb-kp span{font-size:11.5px;color:var(--muted)}
  .lb-h{font-size:12px;font-weight:700;color:var(--muted);margin:12px 0 2px;letter-spacing:.03em}
  .lb-or{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--border);font-size:13px}.lb-or small{display:block;font-size:11.5px;color:var(--muted)}
  .lb-sk{background:var(--panel2);border-radius:16px;animation:lbsh 1.25s ease-in-out infinite}@keyframes lbsh{50%{opacity:.55}}
  @media (max-width:900px){.lb h1{display:none}.lb-pod{display:none}.lb-dt{display:none}.lb-mb{display:block}.lb-you{display:block}.lb-ctl{width:100%}.lb-ctl .lb-seg{flex:1}.lb-ctl .lb-seg button{flex:1;padding:7px 4px}}
  @media (min-width:701px){.lb-ov{align-items:center}.lb-sh{border-radius:22px}}`;
  const addCss = () => { if (document.getElementById("lbCss")) return; const st = document.createElement("style"); st.id = "lbCss"; st.textContent = css; document.head.appendChild(st); };
  const CROWN = '<svg class="lb-crown" viewBox="0 0 24 24"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/></svg>';
  const WARN = '<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/></svg>';
  const PALETTE = ["#1877F2", "#12843d", "#d98200", "#7a4fd0", "#c0332f", "#0f8b8d", "#b5479a", "#5a6b7b"];
  const colorOf = (s) => { let h = 0; for (const ch of String(s || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
  const initials = (n) => { const w = String(n || "?").trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); };
  const av = (b, sm) => `<div class="lb-av${sm ? " sm" : ""}" style="background:${colorOf(b.name)}">${esc(initials(b.name))}</div>`;
  const money = (n) => (n >= 1e6 ? "₦" + (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : fN(n));
  const spark = (vals, color, w, h) => {
    if (!vals || vals.length < 2) return "";
    const mx = Math.max(1, ...vals), n = vals.length;
    const d = vals.map((v, i) => (i ? "L" : "M") + ((i / (n - 1)) * w).toFixed(1) + " " + ((1 - v / mx) * (h - 4) + 2).toFixed(1)).join(" ");
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${d}" stroke="${color}" stroke-width="2.2" fill="none"/></svg>`;
  };
  const isAdmin = () => typeof bvIsAdminRole === "function" && bvIsAdminRole();
  const myBuyer = () => window.myProfile?.media_buyer_id || null;

  const RANKS = {
    real: { label: "Real ROAS (cash in hand)", unit: "Real ROAS", spendy: true, val: (r) => (r.known && r.spend > 0 ? r.confirmed / r.spend : null), dir: -1, fmt: (v) => v.toFixed(2) + "x" },
    cpd: { label: "Cost per delivered order", unit: "per delivered order", spendy: true, val: (r) => (r.known && r.spend > 0 && r.delivN > 0 ? r.spend / r.delivN : null), dir: 1, fmt: (v) => fN(v) },
    delivered: { label: "Delivered orders", unit: "delivered", spendy: false, val: (r) => r.delivN, dir: -1, fmt: (v) => String(v) },
    rate: { label: "Delivery rate", unit: "delivered", spendy: false, val: (r) => (r.orders > 0 ? Math.min(100, Math.round((r.delivN / r.orders) * 100)) : null), dir: -1, fmt: (v) => v + "%" },
    revenue: { label: "Order revenue", unit: "in orders", spendy: false, val: (r) => r.revenue, dir: -1, fmt: (v) => money(v) },
  };
  const rankKeys = () => (isAdmin() ? ["real", "cpd", "delivered", "revenue"] : ["revenue", "delivered", "rate"]);

  async function load() {
    const since = LB.days ? watDate(-(LB.days - 1)) : null;
    const [roasRaw, live, facts] = await Promise.all([
      fetchBuyerRoas(since, null, true),
      // Spend is read live from Meta (same source as Overview and Ad Spend & ROAS). Meta history here is capped at 92 days.
      fetchLiveDaily(since || watDate(-91), watDate(0)),
      sbRpc("rv_leaderboard_facts", { p_from: since, p_to: null }).catch(() => []),
    ]);
    const { list, tot } = bvMergeLiveSpend(roasRaw, live.rows);
    const fm = new Map((Array.isArray(facts) ? facts : []).map((f) => [f.media_buyer_id || "none", f]));
    const admin = isAdmin(), me = myBuyer();
    const rows = list.filter((r) => r.buyer).map((r) => {
      const f = fm.get(r.id) || {};
      return { ...r, known: admin || r.buyer.id === me, delivN: num(f.delivered), trend: Array.isArray(f.trend) ? f.trend : [] };
    });
    return { rows, tot, live, unattributed: list.find((r) => !r.buyer), since };
  }

  function ranked(rows, key) {
    const R = RANKS[key];
    const withVal = rows.map((r) => ({ r, v: R.val(r) }));
    const active = withVal.filter((x) => x.v != null && (num(x.r.orders) > 0 || num(x.r.spend) > 0));
    active.sort((a, b) => (a.v - b.v) * R.dir);
    const rest = withVal.filter((x) => !active.includes(x));
    return { active, rest };
  }

  function draw(c, D) {
    const admin = isAdmin(), me = myBuyer(), keys = rankKeys();
    if (!keys.includes(LB.rank)) LB.rank = keys[0];
    const R = RANKS[LB.rank];
    const { active, rest } = ranked(D.rows, LB.rank);
    const order = active.concat(rest);
    const teamReal = admin && D.tot.spend > 0 ? D.tot.confirmed / D.tot.spend : null;
    const verdict = (x, i) => {
      const r = x.r;
      if (i === 0 && active.length >= 2 && num(r.orders) >= 5) return '<span class="lb-vd g">Best</span>';
      if (r.known && r.spend > 0 && teamReal && num(r.orders) >= 10 && r.confirmed / r.spend < teamReal * 0.7) return '<span class="lb-vd b">Check</span>';
      return "";
    };
    const rateOf = (r) => (num(r.orders) > 0 ? Math.min(100, Math.round((r.delivN / r.orders) * 100)) : 0);
    const dash = "—";
    const seg = `<div class="lb-seg">${[[1, "Today"], [7, "7 days"], [30, "30 days"], [0, "All time"]].map(([n, l]) => `<button type="button" class="${LB.days === n ? "on" : ""}" onclick="lbRange(${n})">${l}</button>`).join("")}</div>`;
    const sel = `<select onchange="lbRank(this.value)" aria-label="Rank by">${keys.map((k) => `<option value="${k}" ${k === LB.rank ? "selected" : ""}>Rank by: ${esc(RANKS[k].label)}</option>`).join("")}</select>`;
    const head = `<div class="lb-head"><div><h1>Leaderboard</h1><div class="sub">${admin ? "Who turns ad spend into cash." : "How every buyer is doing."} Ranked by ${esc(R.label)}.${LB.days === 0 ? " Spend covers the last 92 days." : ""}</div></div>
      <div class="lb-ctl">${seg}${sel}<button type="button" class="lb-btn" onclick="lbCsv()"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>CSV</button></div></div>
      ${D.live.ok ? "" : `<div class="lb-note" style="margin:0 0 14px">${WARN}<span>Couldn't read live spend from Meta (${esc(D.live.error || "")}). Spend and ROAS may be wrong until you refresh.</span></div>`}`;
    if (!D.rows.length) { c.innerHTML = `<div class="lb">${head}<div class="lb-card"><div style="padding:24px;text-align:center;color:var(--text2)">No media buyers yet. Add one from Settings.</div></div></div>`; return; }

    // podium (laptop)
    const pod = active.slice(0, 3).map((x, i) => {
      const r = x.r, first = i === 0;
      const sub = r.known && r.spend > 0 ? `${fN(r.spend)} spent<br>${r.delivN} delivered${r.delivN > 0 ? " · " + fN(r.spend / r.delivN) + " each" : ""}` : `${num(r.orders)} orders<br>${r.delivN} delivered · ${rateOf(r)}%`;
      return `<div class="lb-pc ${first ? "first" : ""}" ${r.buyer ? `onclick="lbProfile('${r.buyer.id}')" style="cursor:pointer"` : ""}>${first ? CROWN : ""}<div class="top"><div class="rk">${i + 1}</div>${av(r.buyer)}<div style="min-width:0"><div class="nm">${esc(r.buyer.name)}</div><div class="mut">${esc(r.buyer.code || "")} · media buyer</div></div></div>
        <div class="big">${esc(R.fmt(x.v))}<small>${esc(R.unit)}</small></div>
        <div class="mini"><div class="${first ? "" : "mut"}">${sub}</div>${spark(r.trend, first ? "#7fb0f3" : colorOf(r.buyer.name), first ? 120 : 100, first ? 40 : 36)}</div></div>`;
    }).join("");
    const podHtml = active.length >= 2 ? `<div class="lb-pod">${pod}</div>` : "";

    // table (laptop)
    const tr = order.map((x, i) => {
      const r = x.r, isActive = i < active.length, mine = r.buyer.id === me;
      const cp = r.known && r.spend > 0 && r.delivN > 0 ? fN(r.spend / r.delivN) : dash;
      const rl = r.known && r.spend > 0 ? (r.confirmed / r.spend).toFixed(2) + "x" : dash;
      return `<tr class="row ${mine ? "me" : ""}" onclick="lbProfile('${r.buyer.id}')"><td><b>${isActive ? i + 1 : dash}</b></td>
        <td><div class="lb-nm">${av(r.buyer, true)}<b>${esc(r.buyer.name)}${mine ? ' <span class="mut">(you)</span>' : ""}</b></div></td>
        <td>${r.known ? fN(r.spend) : dash}</td><td>${num(r.orders)}</td><td>${r.delivN}${num(r.orders) ? `<small>${rateOf(r)}%</small>` : ""}</td>
        <td><b>${cp}</b></td><td><b>${rl}</b></td><td>${spark(r.trend, colorOf(r.buyer.name), 90, 26)}</td><td>${isActive ? verdict(x, i) : ""}</td></tr>`;
    }).join("");
    const totDeliv = D.rows.reduce((t, r) => t + r.delivN, 0), totOrders = D.rows.reduce((t, r) => t + num(r.orders), 0);
    const totRow = `<tr class="tot"><td></td><td>Whole team</td><td>${admin ? fN(D.tot.spend) : dash}</td><td>${totOrders}</td><td>${totDeliv}${totOrders ? `<small>${Math.min(100, Math.round((totDeliv / totOrders) * 100))}%</small>` : ""}</td>
      <td>${admin && D.tot.spend > 0 && totDeliv > 0 ? fN(D.tot.spend / totDeliv) : dash}</td><td>${admin && D.tot.spend > 0 ? (D.tot.confirmed / D.tot.spend).toFixed(2) + "x" : dash}</td><td></td><td></td></tr>`;
    const table = `<div class="lb-dt"><table><tr><th>#</th><th>BUYER</th><th>SPENT</th><th>ORDERS</th><th>DELIVERED</th><th>COST PER<br>DELIVERED</th><th>REAL<br>ROAS</th><th>LAST 14 DAYS</th><th></th></tr>${tr}${totRow}</table></div>`;

    // list (phone) + "your rank" card for a buyer
    const lr = order.map((x, i) => {
      const r = x.r, mine = r.buyer.id === me;
      return `<div class="lb-lr ${mine ? "me" : ""}" onclick="lbProfile('${r.buyer.id}')"><div class="rk">${i < active.length ? i + 1 : dash}</div>${av(r.buyer)}<div class="mid"><b>${mine ? "You" : esc(r.buyer.name)}</b><span>${num(r.orders)} orders · ${rateOf(r)}% delivered</span></div>
        <div class="rt"><b>${x.v != null ? esc(R.fmt(x.v)) : dash}</b><span>${esc(R.unit)}</span></div></div>`;
    }).join("");
    const mineIdx = order.findIndex((x) => x.r.buyer.id === me);
    let you = "";
    if (me && mineIdx >= 0 && mineIdx < active.length) {
      const x = order[mineIdx], r = x.r, ahead = mineIdx > 0 ? order[mineIdx - 1] : null;
      const gap = ahead ? Math.abs(ahead.v - x.v) : 0;
      you = `<div class="lb-you"><small>YOUR RANK</small><div class="n">${mineIdx + 1} <em>of ${active.length} buyers</em></div>
        <div style="font-size:12.5px;color:#d8d4c8">${ahead ? `${esc(R.fmt(gap))} behind ${esc(ahead.r.buyer.name)}` : "You are in front"}</div>
        <div class="r2"><div><b>${r.spend > 0 ? (r.confirmed / r.spend).toFixed(2) + "x" : dash}</b><span>Real ROAS</span></div><div><b>${r.spend > 0 && r.delivN > 0 ? fN(r.spend / r.delivN) : dash}</b><span>per delivered</span></div><div><b>${rateOf(r)}%</b><span>delivered</span></div></div></div>`;
    }
    const un = D.unattributed && num(D.unattributed.orders) > 0
      ? `<div class="lb-note">${WARN}<span><b>${D.unattributed.orders} order${D.unattributed.orders === 1 ? "" : "s"} (${fN(D.unattributed.revenue)}) in this range aren't tagged to any buyer.</b> Their order link wasn't made inside Revora, so they can't count for anyone. <a href="javascript:void(0)" onclick="bvGoToTab('orders')" style="color:inherit;font-weight:700">See orders</a></span></div>` : "";
    c.innerHTML = `<div class="lb">${head}${you}${podHtml}
      <div class="lb-card"><h3>All buyers</h3><div class="s">Tap a name to see their orders and ads</div>${table}<div class="lb-mb">${lr}</div>${un}</div>
      ${admin ? "" : `<div class="lb-info">You can see how the other buyers are doing. Their spend stays private, because it comes from ad accounts only they can read. Spend-based numbers (ROAS, cost per delivered order) show for your own row.</div>`}</div>`;
    window.__lbData = D;
  }

  const skel = () => `<div class="lb"><div class="lb-sk" style="height:34px;width:220px;margin-bottom:14px"></div><div class="lb-sk" style="height:150px;margin-bottom:14px"></div><div class="lb-sk" style="height:260px"></div></div>`;
  window.lbRange = (n) => { LB.days = n; render(); };
  window.lbRank = (k) => { LB.rank = k; render(); };

  window.lbCsv = function () {
    const D = window.__lbData; if (!D) { bvToast("Nothing to export yet."); return; }
    const R = RANKS[LB.rank], { active, rest } = ranked(D.rows, LB.rank);
    const rows = active.concat(rest).map((x, i) => { const r = x.r; return [i < active.length ? i + 1 : "", r.buyer.name, r.buyer.code || "", r.known ? r.spend : "", num(r.orders), r.delivN, r.known && r.spend > 0 && r.delivN > 0 ? Math.round(r.spend / r.delivN) : "", r.known && r.spend > 0 ? (r.revenue / r.spend).toFixed(2) : "", r.known && r.spend > 0 ? (r.delivered / r.spend).toFixed(2) : "", r.known && r.spend > 0 ? (r.confirmed / r.spend).toFixed(2) : ""]; });
    bvDownloadCsv(`leaderboard-${LB.days ? LB.days + "d" : "all"}-by-${LB.rank}.csv`, ["Rank (by " + R.label + ")", "Buyer", "Code", "Spend (NGN)", "Orders", "Delivered orders", "Cost per delivered order (NGN)", "ROAS", "Delivered ROAS", "Real ROAS (confirmed payments)"], rows);
  };

  // Click a buyer to see everything tied to them: their numbers, best and weakest ad, recent orders.
  window.lbProfile = async function (id) {
    const D = window.__lbData; const r = D && D.rows.find((x) => x.buyer.id === id); if (!r) return;
    const ov = document.createElement("div"); ov.className = "lb-ov";
    const rate = num(r.orders) > 0 ? Math.min(100, Math.round((r.delivN / r.orders) * 100)) : 0;
    const kp = r.known
      ? `<div><b>${fN(r.spend)}</b><span>spent</span></div><div><b>${r.spend > 0 ? money(r.confirmed) : "—"}</b><span>cash in hand</span></div><div><b>${rate}%</b><span>delivered</span></div>`
      : `<div><b>${num(r.orders)}</b><span>orders</span></div><div><b>${r.delivN}</b><span>delivered</span></div><div><b>${rate}%</b><span>delivered</span></div>`;
    ov.innerHTML = `<div class="lb-sh"><div class="lb-gr"></div><div style="display:flex;align-items:center;gap:12px">${av(r.buyer)}<div><h3>${esc(r.buyer.name)}</h3><div class="mut">${esc(r.buyer.code || "")} · media buyer</div></div></div>
      <div class="lb-kp">${kp}</div><div id="lbAds"></div><div class="lb-h">RECENT ORDERS</div><div id="lbOrd"><div class="mut" style="padding:10px 0">Loading…</div></div>
      <button type="button" class="lb-btn" style="width:100%;justify-content:center;margin-top:12px" data-x>Close</button></div>`;
    ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest("[data-x]")) ov.remove(); });
    document.body.appendChild(ov);
    const since = D.since || watDate(-91);
    const [orders, adRows] = await Promise.all([
      sbQuery("orders", `select=customer_name,product_name,customer_state,order_value_naira,order_status&media_buyer_id=eq.${id}&order=ordered_at.desc&limit=8`).catch(() => []),
      r.known ? sbQuery("daily_facts", `select=ad_id,label,ad_spend,ad_purchases&kind=eq.ad&media_buyer_id=eq.${id}&day=gte.${since}&limit=1000`).catch(() => []) : Promise.resolve([]),
    ]);
    if (!document.body.contains(ov)) return;
    const by = new Map();
    for (const a of adRows || []) { const k = a.ad_id, e = by.get(k) || { name: a.label || "Ad …" + String(k).slice(-6), spend: 0, p: 0 }; e.spend += num(a.ad_spend); e.p += num(a.ad_purchases); by.set(k, e); }
    const ads = [...by.values()].filter((a) => a.p >= 2 && a.spend > 0).map((a) => ({ ...a, c: a.spend / a.p })).sort((a, b) => a.c - b.c);
    const adsEl = ov.querySelector("#lbAds");
    if (adsEl && ads.length >= 2) {
      const best = ads[0], worst = ads[ads.length - 1];
      adsEl.innerHTML = `<div class="lb-h">BEST AND WEAKEST AD</div>
        <div class="lb-or"><div><b>${esc(best.name)}</b><small>${fN(best.c)} per purchase on Meta</small></div><span class="lb-vd g">Best</span><span></span></div>
        <div class="lb-or"><div><b>${esc(worst.name)}</b><small>${fN(worst.c)} per purchase on Meta</small></div><span class="lb-vd b">Weakest</span><span></span></div>`;
    }
    const oe = ov.querySelector("#lbOrd");
    if (oe) oe.innerHTML = !orders || !orders.length ? `<div class="mut" style="padding:10px 0">${r.known ? "No orders yet." : "Order details are private to each buyer."}</div>`
      : orders.map((o) => `<div class="lb-or"><div><b>${esc(o.customer_name || "—")}</b><small>${esc(o.product_name || "")}${o.customer_state ? " · " + esc(o.customer_state) : ""}</small></div><b>${fN(o.order_value_naira)}</b><span class="pill ${esc(o.order_status)}">${esc(o.order_status)}</span></div>`).join("");
  };

  window.renderLeaderboard = async function (c) {
    addCss();
    const my = ++LB.seq;
    c.innerHTML = skel();
    try {
      const D = await load();
      if (my !== LB.seq || activeTab !== "leaderboard") return;
      draw(c, D);
    } catch (e) {
      if (my === LB.seq) c.innerHTML = `<div class="lb"><div class="lb-card"><div style="padding:24px;text-align:center;color:var(--text2)">Could not load the Leaderboard. ${esc(e.message || "")}</div></div></div>`;
    }
  };
})();
