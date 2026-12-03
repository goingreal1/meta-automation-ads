// ── Reports: how the period went, from one table (daily_facts), so every number matches everywhere else.
// What is here and not elsewhere: the click-to-cash funnel with bots removed, which ads bring real visitors, delivery by state,
// page summary, and a short "do this next" list. Spend/ROAS tiles stay in Ad Spend & ROAS; buyer ranking stays in the Leaderboard.
// Nothing here changes data. A media buyer sees only their own ads and orders (daily_facts row rules).
(function () {
  if (window.__rpInstalled) return; window.__rpInstalled = true;
  const esc = (s) => escH(String(s == null ? "" : s));
  const RP = { days: 7, seq: 0, allAds: false };
  const css = `
  .rp{max-width:1180px;margin:0 auto;padding:2px 0 28px;color:var(--text);min-width:0}
  .rp svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
  .rp-head{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:12px}.rp-head>div:first-child{flex:1;min-width:220px}
  .rp h1{margin:0;font-size:28px;font-weight:800;letter-spacing:-.02em}.rp .sub{font-size:13.5px;color:var(--muted);margin-top:2px}
  .rp-rc{background:linear-gradient(135deg,#1877F2,#4B5BF0 62%,#7A4DF2);color:#fff;border-radius:18px;padding:14px 16px;margin:0 0 14px;display:flex;flex-direction:column;gap:12px}
  .rp-rc-t{display:flex;gap:12px;align-items:center;min-width:0}.rp-rc-t i{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);display:grid;place-items:center;flex:none}.rp-rc-t i svg{margin-left:2px}
  .rp-rc-t b{display:block;font-size:16px;font-weight:750;letter-spacing:-.01em}.rp-rc-t span{display:block;font-size:12.5px;opacity:.85;line-height:1.35;margin-top:1px}
  .rp-rc-b{display:flex;gap:8px}.rp-rc-b button{flex:1;min-width:0;border:0;border-radius:11px;height:38px;padding:0 10px;background:#fff;color:#0B1220;font-weight:700;font-size:13px;font-family:inherit;cursor:pointer;white-space:nowrap}.rp-rc-b button.g{background:rgba(255,255,255,.22);color:#fff}
  .rp-own{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted);margin:0 2px 12px}.rp-own svg{width:15px;height:15px}
  .rp-need{display:flex;align-items:center;gap:10px;margin-top:12px}.rp-need i{flex:1;height:8px;border-radius:4px;background:rgba(255,255,255,.14);overflow:hidden}.rp-need u{display:block;height:100%;background:#7DB4FF;border-radius:4px}.rp-need span{font-size:12px;color:#b4b0a6;font-weight:600;white-space:nowrap}
  .rp-seg{display:flex;background:var(--panel2);border:1px solid var(--border);border-radius:11px;padding:2px}
  .rp-seg button{border:0;background:transparent;color:var(--text2);padding:7px 14px;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;white-space:nowrap}
  .rp-seg button.on{background:var(--panel);color:var(--text);box-shadow:0 1px 3px rgba(15,30,70,.14)}
  .rp-hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;margin:6px 0 14px}
  .rp-big{background:#14130f;color:#fff;border-radius:18px;padding:20px 24px;min-width:0}
  .rp-big small{font-size:12px;font-weight:700;letter-spacing:.06em;color:#b4b0a6}
  .rp-big .n{font-family:'Fraunces',Georgia,serif;font-size:52px;font-weight:600;line-height:1.05;margin:6px 0 6px;white-space:nowrap}
  .rp-big p{font-size:14px;color:#d8d4c8;line-height:1.5;margin:8px 0 0}
  .rp-dl{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:700;border-radius:99px;padding:3px 10px}
  .rp-dl.good{background:#1e6b3c;color:#c9f5da}.rp-dl.bad{background:#7a2a22;color:#fbd9d4}.rp-dl.flat{background:rgba(255,255,255,.12);color:#d8d4c8}
  .rp-cmp{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap}.rp-cmp div{background:rgba(255,255,255,.08);border-radius:12px;padding:9px 13px;flex:1;min-width:110px}
  .rp-cmp b{display:block;font-size:18px}.rp-cmp span{font-size:11.5px;color:#b4b0a6}
  .rp-kpis{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .rp-k{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:14px 16px;min-width:0}
  .rp-k small{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);font-weight:600}.rp-k small svg{width:15px;height:15px}
  .rp-k b{display:block;font-size:26px;font-weight:800;margin:4px 0 1px;letter-spacing:-.01em;white-space:nowrap}.rp-k b em{font-style:normal;font-size:14px;color:var(--muted);font-weight:600}
  .rp-k span{font-size:12px;color:var(--muted);line-height:1.4;display:block}
  .rp-card{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:16px 18px;margin-bottom:14px;min-width:0}
  .rp-card h3{margin:0 0 2px;font-size:16px;font-weight:750}.rp-card .s{font-size:12.5px;color:var(--muted);margin-bottom:12px}
  .rp-fun{display:flex;align-items:stretch}
  .rp-fs{flex:1;background:var(--panel2);border-radius:13px;padding:11px 12px;min-width:0}.rp-fs small{font-size:11.5px;color:var(--muted);font-weight:600;display:block;min-height:28px}
  .rp-fs b{font-size:21px;font-weight:800;display:block}.rp-fs i{display:block;height:6px;border-radius:3px;background:var(--border);margin-top:8px;overflow:hidden}.rp-fs i u{display:block;height:100%;background:#1877F2;border-radius:3px}
  .rp-fs.g{background:rgba(18,132,61,.12)}.rp-fs.g i u{background:#12843d}
  .rp-fc{width:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:var(--text2);gap:2px;flex:none}.rp-fc svg{width:15px;height:15px;color:var(--muted)}
  .rp-note{display:flex;gap:8px;font-size:12.5px;color:var(--text2);background:rgba(217,130,0,.1);border:1px solid rgba(217,130,0,.28);border-radius:11px;padding:9px 12px;margin-top:12px;line-height:1.45}.rp-note svg{width:16px;height:16px;color:#b8770a;margin-top:1px}
  .rp-info{font-size:12.5px;color:var(--text2);background:var(--panel2);border-radius:11px;padding:9px 12px;margin-bottom:14px;line-height:1.45}
  .rp-cols{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:14px}.rp-cols3{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
  .rp table{width:100%;border-collapse:collapse}.rp th{font-size:11px;font-weight:700;color:var(--muted);text-align:right;padding:7px 8px;border-bottom:1px solid var(--border);letter-spacing:.03em}
  .rp th:first-child,.rp td:first-child{text-align:left}.rp td{padding:10px 8px;text-align:right;font-size:13.5px;border-bottom:1px solid var(--border)}.rp tr:last-child td{border:0}
  .rp td b{font-weight:750}.rp td small{display:block;font-size:11.5px;color:var(--muted)}.rp td:first-child{max-width:230px}.rp td:first-child b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rp-vd{display:inline-block;font-size:11.5px;font-weight:700;border-radius:99px;padding:3px 10px;white-space:nowrap}.rp-vd.g{background:rgba(18,132,61,.14);color:#12843d}.rp-vd.b{background:rgba(229,72,77,.14);color:#c0332f}
  .rp-act{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--border)}.rp-act:last-child{border:0}
  .rp-act i{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:none}.rp-act b{display:block;font-size:14.5px}.rp-act span{display:block;font-size:12.5px;color:var(--text2);line-height:1.45;margin-top:1px}
  .rp-go{margin-top:7px;height:30px;padding:0 12px;border-radius:8px;border:1.5px solid var(--borderStrong,#d6d1c4);background:var(--panel);color:var(--text);font-weight:700;font-size:12.5px;cursor:pointer;font-family:inherit}
  .rp-st{display:grid;grid-template-columns:96px minmax(0,1fr) 54px;gap:10px;align-items:center;padding:6px 0;font-size:13px}.rp-st>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rp-st .b{height:10px;border-radius:5px;background:var(--panel2);overflow:hidden}.rp-st .b i{display:block;height:100%;border-radius:5px}.rp-st b{text-align:right}
  .rp-more{display:block;margin:10px auto 0;border:0;background:transparent;color:#1877F2;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit}
  .rp-empty{padding:30px 18px;text-align:center;color:var(--text2);font-size:14px;line-height:1.55}
  .rp-sk{background:var(--panel2);border-radius:16px;animation:rpsh 1.25s ease-in-out infinite}@keyframes rpsh{50%{opacity:.55}}
  .rp-mini{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}.rp-mini div{background:var(--panel2);border-radius:11px;padding:8px 10px}.rp-mini b{display:block;font-size:16px}.rp-mini span{font-size:11px;color:var(--muted)}
  @media (min-width:901px){.rp-rc{flex-direction:row;align-items:center;justify-content:space-between}.rp-rc-b button{flex:none;padding:0 18px}}
  @media (max-width:900px){.rp-hero,.rp-cols,.rp-cols3{grid-template-columns:1fr}.rp h1{display:none}.rp-big .n{font-size:42px}.rp-big{padding:16px 18px}
    .rp-head{margin-bottom:10px}.rp-head>div:first-child{min-width:100%}.rp-head .rp-seg{width:100%}.rp-head .rp-seg button{flex:1;padding:9px 10px}
    .rp-fun{flex-direction:column}.rp-fc{width:auto;flex-direction:row;padding:3px 0;justify-content:flex-start;gap:6px}.rp-fc svg{transform:rotate(90deg)}.rp-fs small{min-height:0}
    .rp .hm{display:none}.rp td:first-child{max-width:150px}}`;
  const addCss = () => { if (document.getElementById("rpCss")) return; const st = document.createElement("style"); st.id = "rpCss"; st.textContent = css; document.head.appendChild(st); };
  const I = {
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    warn: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/></svg>',
    truck: '<svg viewBox="0 0 24 24"><path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.2"/><circle cx="18.5" cy="18.5" r="2.2"/></svg>',
    cart: '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.7 12.4a1.5 1.5 0 0 0 1.5 1.1h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6"/></svg>',
    bot: '<svg viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16.5h6"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>',
    play: '<svg viewBox="0 0 24 24" style="fill:#fff;stroke:#fff;width:18px;height:18px"><path d="M8 5.5v13l11-6.5z"/></svg>',
    down: '<svg viewBox="0 0 24 24" style="width:13px;height:13px"><path d="M7 7l10 10M17 8v9H8"/></svg>',
    up: '<svg viewBox="0 0 24 24" style="width:13px;height:13px"><path d="M7 17L17 7M8 7h9v9"/></svg>',
  };
  const num = (v) => Number(v) || 0;
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const fmtStay = (s) => { s = Math.round(num(s)); return s >= 60 ? Math.floor(s / 60) + "m " + String(s % 60).padStart(2, "0") + "s" : s + "s"; };
  const adName = (a) => (a.label && String(a.label).trim()) || "Ad …" + String(a.ad_id || "").slice(-6);
  const day = (offset) => (typeof watDate === "function" ? watDate(offset) : new Date(Date.now() + 3600000 + offset * 86400000).toISOString().slice(0, 10));
  const isBuyerOnly = () => !!window.myProfile?.media_buyer_id && !(typeof bvIsAdminRole === "function" && bvIsAdminRole());

  async function load() {
    const n = RP.days, to = day(0), from = day(-(n - 1)), pTo = day(-n), pFrom = day(-(2 * n - 1));
    const [cur, prev, sites] = await Promise.all([
      supabaseClient.rpc("rv_report", { p_from: from, p_to: to }),
      supabaseClient.rpc("rv_report", { p_from: pFrom, p_to: pTo }),
      sbQuery("sites", "select=id,name&limit=300").catch(() => []),
    ]);
    if (cur.error) throw new Error(cur.error.message);
    return { cur: cur.data || {}, prev: prev.error ? {} : prev.data || {}, names: Object.fromEntries((sites || []).map((s) => [s.id, s.name])), from, to };
  }

  // Cost of one customer outcome. Delivered is the truth; until 3 orders are delivered we say so and fall back to confirmed.
  function headline(T) {
    const spend = num(T.spend);
    if (num(T.delivered) >= 3) return { kind: "delivered", label: "REAL COST PER DELIVERED ORDER", value: spend / T.delivered, n: num(T.delivered) };
    if (num(T.confirmed) >= 3) return { kind: "confirmed", label: "COST PER CONFIRMED ORDER", value: spend / T.confirmed, n: num(T.confirmed) };
    if (num(T.placed) >= 3) return { kind: "placed", label: "COST PER ORDER PLACED", value: spend / T.placed, n: num(T.placed) };
    return { kind: "none", label: "REAL COST PER DELIVERED ORDER", value: null, n: 0 };
  }
  const valueOf = (kind, T) => { const d = kind === "delivered" ? num(T.delivered) : kind === "confirmed" ? num(T.confirmed) : num(T.placed); return d > 0 ? num(T.spend) / d : null; };

  function suggestions(T, ads, states, names) {
    const out = [];
    const withSpend = ads.filter((a) => num(a.spend) > 0);
    const medSpend = median(withSpend.map((a) => num(a.spend)));
    const wasted = withSpend.filter((a) => num(a.purchases) === 0 && num(a.spend) >= Math.max(5000, medSpend * 1.5)).sort((a, b) => b.spend - a.spend)[0];
    if (wasted) out.push({ c: "#c0332f", bg: "rgba(229,72,77,.13)", ico: I.pause, t: `Look at "${adName(wasted)}"`, s: `It spent ${fN(wasted.spend)} and Meta shows no purchase. Check it before you spend more.`, go: "campaigns", btn: "Open Campaigns" });
    const buying = withSpend.filter((a) => num(a.purchases) >= 3);
    if (buying.length >= 2) {
      const avg = buying.reduce((t, a) => t + num(a.spend), 0) / buying.reduce((t, a) => t + num(a.purchases), 0);
      const worst = buying.map((a) => ({ a, c: num(a.spend) / num(a.purchases) })).sort((x, y) => y.c - x.c)[0];
      if (worst.c >= avg * 1.5) out.push({ c: "#9a5b00", bg: "rgba(217,130,0,.14)", ico: I.cart, t: `"${adName(worst.a)}" costs the most per purchase`, s: `${fN(worst.c)} per purchase on Meta, against ${fN(avg)} for your other ads.`, go: "campaigns", btn: "Open Campaigns" });
    }
    if (num(T.placed) >= 10 && num(T.delivered) > 0) {
      const rate = num(T.delivered) / num(T.placed);
      const bad = states.filter((s) => num(s.placed) >= 5 && rate - num(s.delivered) / num(s.placed) >= 0.2).sort((a, b) => num(a.delivered) / num(a.placed) - num(b.delivered) / num(b.placed))[0];
      if (bad) out.push({ c: "#9a5b00", bg: "rgba(217,130,0,.14)", ico: I.phone, t: `Call ${esc(bad.state)} customers before you ship`, s: `Only ${pct(bad.delivered, bad.placed)}% of ${esc(bad.state)} orders were delivered, against ${Math.round(rate * 100)}% overall.`, go: "orders", btn: "Open Orders" });
    }
    const waiting = num(T.placed) - num(T.confirmed) - num(T.cancelled);
    if (num(T.placed) >= 10 && waiting / num(T.placed) >= 0.3) out.push({ c: "#1565d8", bg: "rgba(24,119,242,.13)", ico: I.check, t: `${waiting} orders are not confirmed yet`, s: `That is ${pct(waiting, T.placed)}% of the orders placed. Orders that nobody confirms rarely get delivered.`, go: "orders", btn: "Open Orders" });
    const vis = num(T.real_visits) + num(T.bot_visits);
    if (vis >= 50 && num(T.bot_visits) / vis >= 0.25) out.push({ c: "#1565d8", bg: "rgba(24,119,242,.13)", ico: I.bot, t: `${pct(T.bot_visits, vis)}% of visits to your pages were bots`, s: `They are hidden from your numbers. If most of your ad clicks look like this, check the audience and placements.`, go: "journeys", btn: "Open Journeys" });
    return out.slice(0, 3);
  }

  function delta(cur, prev, lowerBetter) {
    if (cur == null || prev == null || prev === 0) return "";
    const p = Math.round(((cur - prev) / prev) * 100);
    if (p === 0) return `<span class="rp-dl flat">same as the period before</span>`;
    const good = lowerBetter ? p < 0 : p > 0;
    return `<span class="rp-dl ${good ? "good" : "bad"}">${p < 0 ? I.down : I.up}${Math.abs(p)}% ${p < 0 ? "lower" : "higher"} than the period before</span>`;
  }

  function draw(c, D) {
    const T = D.cur.totals || {}, P = D.prev.totals || {}, ads = D.cur.ads || [], states = D.cur.states || [], pages = D.cur.pages || [];
    const hasAny = num(T.spend) || num(T.placed) || num(T.real_visits) || num(T.bot_visits);
    const hl = headline(T), prevVal = hl.kind === "none" ? null : valueOf(hl.kind, P);
    const vis = num(T.real_visits) + num(T.bot_visits);
    const days = RP.days;
    const seg = `<div class="rp-seg">${[7, 30].map((n) => `<button type="button" class="${RP.days === n ? "on" : ""}" onclick="rpRange(${n})">Last ${n} days</button>`).join("")}</div>`;
    const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], MONTHS_L = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const dshort = (d) => +d.slice(8, 10) + " " + MON[+d.slice(5, 7) - 1];
    const today = typeof watDate === "function" ? watDate(0) : new Date().toISOString().slice(0, 10), tm = +today.slice(5, 7), lastMonth = MONTHS_L[(tm + 10) % 12];
    const recaps = `<div class="rp-rc"><div class="rp-rc-t"><i>${I.play}</i><div><b>Your recaps</b><span>Your numbers as a short story to share</span></div></div>
      <div class="rp-rc-b"><button type="button" onclick="openRecap('month')">${lastMonth}</button><button type="button" class="g" onclick="openRecap('week')">Last 7 days</button>${tm === 12 || tm === 1 ? `<button type="button" class="g" onclick="openRecap('year')">${tm === 12 ? today.slice(0, 4) : +today.slice(0, 4) - 1} year</button>` : ""}</div></div>`;
    const head = `<div class="rp-head"><div><h1>Reports</h1><div class="sub">${dshort(D.from)} – ${dshort(D.to)} · compared with the ${days} days before</div></div>${seg}</div>
      ${isBuyerOnly() ? `<div class="rp-own">${I.eye}Showing your own ads and orders only</div>` : ""}${recaps}`;
    if (!hasAny) { c.innerHTML = `<div class="rp">${head}<div class="rp-card"><div class="rp-empty">No numbers for these days yet. Reports fill in from your ads, pages and orders, and refresh every hour.</div></div></div>`; return; }

    const heroNote = hl.kind === "delivered" ? `You spent ${fN(T.spend)} and <b>${num(T.delivered)} orders reached the customer</b>.`
      : hl.kind === "none" ? `You spent ${fN(T.spend)}. There are not enough orders yet to work out a cost per order (it needs 3).`
      : `You spent ${fN(T.spend)}. <b>${num(T.delivered) === 0 ? "No orders have been delivered yet" : "Only " + num(T.delivered) + " order" + (num(T.delivered) === 1 ? " has" : "s have") + " been delivered so far"}</b>, so this shows the cost per ${hl.kind === "confirmed" ? "confirmed" : "placed"} order. It switches to cost per delivered order once 3 are delivered.`;
    const metaCpp = num(T.meta_purchases) > 0 ? num(T.spend) / num(T.meta_purchases) : null;
    const tiles = [metaCpp != null ? `<div><b>${fN(metaCpp)}</b><span>what Meta says per purchase</span></div>` : "", hl.kind === "delivered" && metaCpp != null ? `<div><b>${hl.value - metaCpp >= 0 ? "+" : "−"}${fN(Math.abs(hl.value - metaCpp))}</b><span>hidden cost per order</span></div>` : "", num(T.delivered_value) > 0 ? `<div><b>${fN(T.delivered_value)}</b><span>value of delivered orders</span></div>` : ""].join("");
    const need = hl.kind === "none" ? `<div class="rp-need"><i><u style="width:${Math.round((Math.min(num(T.placed), 3) / 3) * 100)}%"></u></i><span>${Math.min(num(T.placed), 3)} of 3 orders</span></div>` : "";
    const hero = `<div class="rp-hero"><div class="rp-big"><small>${hl.kind === "none" ? "YOUR AD SPEND" : hl.label}</small><div class="n">${hl.kind === "none" ? fN(T.spend) : fN(hl.value)}</div>${hl.value == null ? "" : delta(hl.value, prevVal, true)}<p>${hl.kind === "none" ? "Your real cost per order shows here once you have <b>3 orders</b>." : heroNote}</p>${need}
      ${tiles ? `<div class="rp-cmp">${tiles}</div>` : ""}</div>
      <div class="rp-kpis">
        <div class="rp-k"><small>${I.cart}Orders placed</small><b>${num(T.placed)}</b><span>${num(T.confirmed)} confirmed · ${num(T.cancelled)} cancelled</span></div>
        <div class="rp-k"><small>${I.truck}Delivered</small><b>${num(T.delivered)} <em>of ${num(T.placed)}</em></b><span>${num(T.placed) ? pct(T.delivered, T.placed) + "% delivery rate" : "no orders yet"}${num(T.returned) ? " · " + num(T.returned) + " returned" : ""}</span></div>
        <div class="rp-k"><small>${I.eye}Real visits</small><b>${num(T.real_visits).toLocaleString("en-NG")}</b><span>${num(T.real_visits) ? fmtStay(num(T.stay_s) / num(T.real_visits)) + " average time on page" : "none tracked yet"}</span></div>
        <div class="rp-k"><small>${I.bot}Bot visits hidden</small><b>${num(T.bot_visits).toLocaleString("en-NG")}</b><span>${vis ? pct(T.bot_visits, vis) + "% of " + vis.toLocaleString("en-NG") + " visits" : "none"}</span></div>
      </div></div>`;

    const steps = [["Real visits", num(T.real_visits)], ["Started the form", num(T.form_starts)], ["Placed an order", num(T.placed)], ["Confirmed", num(T.confirmed)], ["Delivered", num(T.delivered)]];
    const top = Math.max(1, steps[0][1], steps[2][1]);
    const funnel = `<div class="rp-card"><h3>From visit to delivery</h3><div class="s">Bots are not counted. Each arrow shows how many carried on from the step before. A dash means more orders came in than form starts were tracked (some orders come from pages we cannot see).</div><div class="rp-fun">${steps.map((s, i) => `${i ? `<div class="rp-fc">${I.arrow}${steps[i - 1][1] > 0 ? (s[1] > steps[i - 1][1] ? "—" : pct(s[1], steps[i - 1][1]) + "%") : ""}</div>` : ""}<div class="rp-fs ${i === steps.length - 1 ? "g" : ""}"><small>${s[0]}</small><b>${s[1].toLocaleString("en-NG")}</b><i><u style="width:${Math.max(s[1] > 0 ? 3 : 0, Math.min(100, Math.round((s[1] / top) * 100)))}%"></u></i></div>`).join("")}</div>
      ${num(T.placed) - num(T.confirmed) - num(T.cancelled) > 0 ? `<div class="rp-note">${I.warn}<span><b>${num(T.placed) - num(T.confirmed) - num(T.cancelled)} orders are still waiting for confirmation.</b> Orders are counted on the day they were placed, so recent days can still gain deliveries.</span></div>` : ""}</div>`;

    // Ads: who brings real people. Delivered per ad fills in as orders arrive from tagged links.
    const costs = ads.filter((a) => num(a.purchases) >= 2).map((a) => num(a.spend) / num(a.purchases));
    const bestCost = costs.length ? Math.min(...costs) : null;
    const medSp = median(ads.map((a) => num(a.spend)));
    const shown = RP.allAds ? ads : ads.slice(0, 8);
    const anyDelivered = ads.some((a) => num(a.delivered) > 0);
    const adRows = shown.map((a) => {
      const cpp = num(a.purchases) > 0 ? num(a.spend) / num(a.purchases) : null;
      const verdict = cpp != null && bestCost != null && cpp === bestCost ? `<span class="rp-vd g">Cheapest</span>` : num(a.purchases) === 0 && num(a.spend) >= Math.max(5000, medSp * 1.5) ? `<span class="rp-vd b">No purchase</span>` : "";
      return `<tr><td><b title="${esc(adName(a))}">${esc(adName(a))}</b><small>${num(a.real_visits) ? pct(a.form_starts, a.real_visits) + "% of real visits started the form" : "no tracked visits"}</small></td><td>${fN(a.spend)}</td><td>${cpp == null ? "—" : fN(cpp)}</td><td class="hm">${num(a.real_visits).toLocaleString("en-NG")}</td><td class="hm">${num(a.placed) ? num(a.delivered) + " of " + num(a.placed) : "—"}</td><td>${verdict}</td></tr>`;
    }).join("");
    const adsCard = `<div class="rp-card"><h3>Which ads bring real customers</h3><div class="s">Meta's cost per purchase, next to real visits and orders from your own pages</div>
      ${ads.length ? `<table><tr><th>AD</th><th>SPENT</th><th>PER PURCHASE</th><th class="hm">REAL VISITS</th><th class="hm">DELIVERED</th><th></th></tr>${adRows}</table>${ads.length > 8 ? `<button type="button" class="rp-more" onclick="rpAllAds()">${RP.allAds ? "Show fewer" : "Show all " + ads.length + " ads"}</button>` : ""}
      ${anyDelivered ? "" : `<div class="rp-info" style="margin:12px 0 0">Delivered per ad appears when orders come from a tagged ad link. Orders without the ad on the link cannot be matched to an ad.</div>`}` : `<div class="rp-empty">No ad spend in these days.</div>`}</div>`;

    const sug = suggestions(T, ads, states, D.names);
    const sugCard = `<div class="rp-card"><h3>Do this next</h3><div class="s">${sug.length ? "Biggest first. Nothing changes until you open it and decide." : "Checked against this period's numbers."}</div>
      ${sug.length ? sug.map((s) => `<div class="rp-act"><i style="background:${s.bg};color:${s.c}">${s.ico}</i><div><b>${s.t}</b><span>${s.s}</span><button type="button" class="rp-go" onclick="bvGoToTab('${s.go}')">${s.btn}</button></div></div>`).join("") : `<div class="rp-empty" style="padding:18px 8px">Nothing needs fixing from these numbers.</div>`}</div>`;

    const st = states.filter((s) => num(s.placed) > 0).slice(0, 6);
    const stCard = `<div class="rp-card"><h3>Delivery by state</h3><div class="s">Share of orders placed that reached the customer</div>
      ${st.length ? st.map((s) => { const r = pct(s.delivered, s.placed); return `<div class="rp-st"><span title="${esc(s.state)}">${esc(s.state)}</span><div class="b"><i style="width:${Math.max(r ? 3 : 0, r)}%;background:${r >= 60 ? "#12843d" : r >= 40 ? "#d98200" : "#e5484d"}"></i></div><b>${r}%</b></div><div style="font-size:11px;color:var(--muted);margin:-3px 0 4px 106px">${num(s.delivered)} of ${num(s.placed)} orders</div>`; }).join("") : `<div class="rp-empty" style="padding:18px 8px">No orders with a state yet.</div>`}</div>`;

    const pgs = pages.filter((p) => num(p.real_visits) + num(p.bot_visits) > 0).slice(0, 3);
    const pgCard = `<div class="rp-card"><h3>Your pages</h3><div class="s">Real visits only</div>
      ${pgs.length ? pgs.map((p) => `<div style="padding:8px 0;border-top:1px solid var(--border)"><b style="font-size:14.5px">${esc((p.page_id && D.names[p.page_id]) || "Pages without a site record")}</b>
        <div class="rp-mini"><div><b>${num(p.real_visits).toLocaleString("en-NG")}</b><span>real visits</span></div><div><b>${num(p.real_visits) ? fmtStay(num(p.stay_s) / num(p.real_visits)) : "—"}</b><span>average stay</span></div><div><b>${pct(p.form_starts, p.real_visits)}%</b><span>started the form</span></div></div></div>`).join("") + `<button type="button" class="rp-more" onclick="bvGoToTab('insights')">Open Page insights</button>` : `<div class="rp-empty" style="padding:18px 8px">No page visits tracked in these days.</div>`}</div>`;

    c.innerHTML = `<div class="rp">${head}${hero}${funnel}<div class="rp-cols"><div>${adsCard}</div><div>${sugCard}</div></div><div class="rp-cols3">${stCard}${pgCard}</div>
      <div class="rp-info">Spend and ROAS by buyer live in <a href="javascript:void(0)" onclick="bvGoToTab('performance')" style="color:#1877F2;font-weight:700">Ad Spend &amp; ROAS</a>, and buyer ranking in the <a href="javascript:void(0)" onclick="bvGoToTab('leaderboard')" style="color:#1877F2;font-weight:700">Leaderboard</a>. Numbers refresh every hour.</div></div>`;
  }

  const skel = () => `<div class="rp"><div class="rp-sk" style="height:34px;width:220px;margin-bottom:14px"></div><div class="rp-sk" style="height:190px;margin-bottom:14px"></div><div class="rp-sk" style="height:140px;margin-bottom:14px"></div><div class="rp-sk" style="height:260px"></div></div>`;
  window.rpRange = function (n) { RP.days = n; RP.allAds = false; render(); };
  window.rpAllAds = function () { RP.allAds = !RP.allAds; render(); };
  window.renderReports = async function (c) {
    addCss();
    const my = ++RP.seq;
    c.innerHTML = skel();
    try {
      const D = await load();
      if (my !== RP.seq || activeTab !== "reports") return;
      draw(c, D);
    } catch (e) {
      if (my === RP.seq) c.innerHTML = `<div class="rp"><div class="rp-card"><div class="rp-empty">Could not load Reports. ${esc(e.message || "")}</div></div></div>`;
    }
  };
})();
