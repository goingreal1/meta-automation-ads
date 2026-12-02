// ── Page insights: what visitors did on one page, block by block, and what to fix first.
// Reads real (non-bot) visits from site_sessions. Block times, taps, video watching and first-screen speed come from rv/rec.js.
// Nothing here changes data. "Open in builder" is the only way out.
(function () {
  if (window.__piInstalled) return; window.__piInstalled = true;
  const esc = (s) => escH(String(s == null ? "" : s));
  const PI = { days: 30, key: "", filter: "all", seq: 0, pages: [] };
  const css = `
  .pi{max-width:1180px;margin:0 auto;padding:2px 0 28px;color:var(--text);min-width:0}
  .pi svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
  .pi-head{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:12px}.pi-head>div:first-child{flex:1;min-width:220px}
  .pi h1{margin:0;font-size:28px;font-weight:800;letter-spacing:-.02em}.pi .sub{font-size:13.5px;color:var(--muted);margin-top:2px}
  .pi select{width:auto;max-width:100%;padding:9px 12px;border-radius:11px;font-size:13.5px;font-weight:600}
  .pi-seg{display:flex;background:var(--panel2);border:1px solid var(--border);border-radius:11px;padding:2px}
  .pi-seg button{border:0;background:transparent;color:var(--text2);padding:7px 14px;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}
  .pi-seg button.on{background:var(--panel);color:var(--text);box-shadow:0 1px 3px rgba(15,30,70,.14)}
  .pi-chips{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 14px}
  .pi-chip{border:1px solid var(--border);background:var(--panel);color:var(--text2);padding:7px 14px;border-radius:99px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}.pi-chip.on{background:#1877F2;border-color:#1877F2;color:#fff}
  .pi-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:14px}
  .pi-st{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:13px 15px;min-width:0}.pi-st small{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);font-weight:600}
  .pi-st b{display:block;font-size:26px;font-weight:800;margin-top:3px;letter-spacing:-.02em;white-space:nowrap}.pi-st span{font-size:12px;color:var(--muted)}
  .pi-cols{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px}
  .pi-card{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:16px 18px;margin-bottom:14px;min-width:0}.pi-card h3{margin:0 0 2px;font-size:16px;font-weight:750}.pi-card .s{font-size:12.5px;color:var(--muted);margin-bottom:12px}
  .pi-bk{display:grid;grid-template-columns:minmax(0,200px) minmax(0,1fr) 70px;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--border)}.pi-bk:last-of-type{border:0}
  .pi-bk b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pi-bk small{display:block;font-size:12px;color:var(--muted)}
  .pi-bar{height:12px;border-radius:6px;background:var(--panel2);overflow:hidden}.pi-bar i{display:block;height:100%;border-radius:6px}
  .pi-bb{display:flex;align-items:center;gap:10px}.pi-bb .pi-bar{flex:1}.pi-bb em{font-style:normal;font-size:14px;font-weight:800;width:42px;text-align:right}
  .pi-tm{text-align:right;font-size:13.5px;font-weight:650;white-space:nowrap}
  .pi-dr{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#b03a2e;background:rgba(229,72,77,.1);border:1px dashed rgba(229,72,77,.4);border-radius:10px;padding:7px 12px;margin:6px 0}
  .pi-sg{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--border)}.pi-sg:last-child{border:0}
  .pi-sg i{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:none}.pi-sg b{display:block;font-size:14.5px}.pi-sg span{display:block;font-size:12.5px;color:var(--text2);line-height:1.45;margin-top:2px}.pi-sg>div:nth-child(2){flex:1;min-width:0}
  .pi-go{height:34px;padding:0 13px;border-radius:9px;border:1.5px solid var(--borderStrong,#d6d1c4);background:var(--panel);color:var(--text);font-weight:700;font-size:12.5px;cursor:pointer;white-space:nowrap;font-family:inherit}
  .pi-kp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:6px}.pi-kp div{background:var(--panel2);border-radius:12px;padding:10px 12px}.pi-kp b{display:block;font-size:20px;font-weight:800}.pi-kp span{font-size:11.5px;color:var(--muted)}
  .pi-tp{display:grid;grid-template-columns:minmax(0,150px) minmax(0,1fr) 34px;gap:10px;align-items:center;padding:6px 0;font-size:13px}.pi-tp span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pi-tp b{text-align:right}
  .pi-empty{padding:30px 18px;text-align:center;color:var(--text2);font-size:14px;line-height:1.55}
  .pi-note{padding:10px 14px;border-radius:12px;background:var(--panel2);font-size:12.5px;color:var(--text2);margin-bottom:14px;line-height:1.45}
  .pi-sk{background:var(--panel2);border-radius:16px;animation:pish 1.25s ease-in-out infinite}@keyframes pish{50%{opacity:.55}}
  @media (max-width:900px){.pi-cols{grid-template-columns:1fr}.pi-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.pi-kp{grid-template-columns:repeat(2,minmax(0,1fr))}.pi h1{display:none}.pi-bk{grid-template-columns:minmax(0,1fr) 64px;grid-template-areas:"n t" "b b"}.pi-bk>div:first-child{grid-area:n}.pi-bk>.pi-bb{grid-area:b}.pi-bk>.pi-tm{grid-area:t}}`;
  const addCss = () => { if (document.getElementById("piCss")) return; const st = document.createElement("style"); st.id = "piCss"; st.textContent = css; document.head.appendChild(st); };
  const I = {
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>',
    tap: '<svg viewBox="0 0 24 24"><path d="M9 11V5a2 2 0 0 1 4 0v6M13 11V9a2 2 0 0 1 4 0v5a6 6 0 0 1-6 6h-1a5 5 0 0 1-4.4-2.6L3 13a2 2 0 0 1 3-2l3 3"/></svg>',
    cart: '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.7 12.4a1.5 1.5 0 0 0 1.5 1.1h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6"/></svg>',
    bulb: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    down: '<svg viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M6 9l6 6 6-6"/></svg>',
  };
  const fmt = (s) => { s = Math.round(Number(s) || 0); return s >= 60 ? Math.floor(s / 60) + "m " + String(s % 60).padStart(2, "0") + "s" : s + "s"; };
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const avg = (a) => (a.length ? a.reduce((t, x) => t + x, 0) / a.length : 0);
  const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const colorOf = (p) => (p >= 40 ? "#1877F2" : p >= 20 ? "#d98200" : "#e5484d");

  async function loadPages() {
    const since = new Date(Date.now() - PI.days * 86400000).toISOString();
    const [sess, sites, pages] = await Promise.all([
      sbQuery("site_sessions", `select=site_id,page_slug&site_id=not.is.null&is_bot=eq.false&blocks=not.is.null&started_at=gte.${since}&limit=3000`).catch(() => []),
      sbQuery("sites", "select=id,name&order=created_at.desc&limit=200").catch(() => []),
      sbQuery("site_pages", "select=site_id,slug,title&limit=1000").catch(() => []),
    ]);
    const nameOf = new Map((sites || []).map((s) => [s.id, s.name])), titleOf = new Map((pages || []).map((p) => [p.site_id + "|" + p.slug, p.title]));
    const cnt = new Map(); (sess || []).forEach((r) => { const k = r.site_id + "|" + r.page_slug; cnt.set(k, (cnt.get(k) || 0) + 1); });
    const list = [...cnt.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [sid, slug] = k.split("|"); return { key: k, sid, slug, n, label: (nameOf.get(sid) || "Website") + (titleOf.get(k) && titleOf.get(k) !== nameOf.get(sid) ? " · " + titleOf.get(k) : slug && slug !== "home" ? " · " + slug : "") }; });
    // pages that have visits but no block data yet
    const more = (sites || []).filter((s) => !list.some((x) => x.sid === s.id)).map((s) => ({ key: s.id + "|", sid: s.id, slug: "", n: 0, label: s.name }));
    PI.pages = list.concat(more);
  }

  async function loadSessions(p) {
    const since = new Date(Date.now() - PI.days * 86400000).toISOString();
    const slug = p.slug ? `&page_slug=eq.${encodeURIComponent(p.slug)}` : "";
    return (await sbQuery("site_sessions", `select=id,blocks,taps,video,lcp_ms,duration_s,ordered,form_started,device,placement,country,meta_ad_id,fbclid&site_id=eq.${p.sid}${slug}&is_bot=eq.false&started_at=gte.${since}&order=started_at.desc&limit=2000`).catch(() => [])) || [];
  }

  function analyse(all, f) {
    const isAd = (r) => !!(r.meta_ad_id || r.fbclid);
    const rows = all.filter((r) => f === "all" || (f === "mobile" && r.device === "mobile") || (f === "ads" && isAd(r)) || (f === "fb" && /facebook/i.test(r.placement || "")) || (f === "bought" && r.ordered));
    const withB = rows.filter((r) => Array.isArray(r.blocks) && r.blocks.length);
    const by = new Map();
    withB.forEach((r) => r.blocks.forEach((b) => { const k = b.n; const g = by.get(k) || { n: k, i: b.i, seen: 0, t: [] }; g.i = Math.min(g.i, b.i); if (b.v) { g.seen++; g.t.push(Number(b.s) || 0); } by.set(k, g); }));
    const blocks = [...by.values()].sort((a, b) => a.i - b.i).map((g) => ({ ...g, reach: pct(g.seen, withB.length), avgT: avg(g.t) }));
    const taps = {}; withB.forEach((r) => { Object.entries(r.taps || {}).forEach(([k, v]) => { taps[k] = (taps[k] || 0) + Number(v || 0); }); });
    const players = rows.filter((r) => r.video && Number(r.video.plays) > 0), nonp = rows.filter((r) => !(r.video && Number(r.video.plays) > 0));
    const buyers = rows.filter((r) => r.ordered);
    return { rows, withB, blocks, taps: Object.entries(taps).sort((a, b) => b[1] - a[1]).slice(0, 8), players, nonp, buyers, lcp: median(rows.filter((r) => r.lcp_ms && r.device === "mobile").map((r) => r.lcp_ms)), lcpN: rows.filter((r) => r.lcp_ms && r.device === "mobile").length };
  }

  function suggest(A, p) {
    const out = [], b = A.blocks;
    let worst = null;
    for (let i = 1; i < b.length; i++) { const drop = b[i - 1].reach - b[i].reach; if (A.withB.length >= 20 && drop >= 15 && (!worst || drop > worst.drop)) worst = { drop, from: b[i - 1], to: b[i] }; }
    if (worst) out.push({ ic: I.bulb, bg: "rgba(24,119,242,.12)", c: "#1565d8", t: `Look at the gap between "${worst.from.n}" and "${worst.to.n}"`, d: `${worst.drop} points of visitors leave between these two blocks (${worst.from.reach}% reach the first, ${worst.to.reach}% reach the second). Move your order button above it, or make the first one shorter.`, go: "Open in builder" });
    if (A.players.length >= 10 && A.nonp.length >= 10) {
      const a = avg(A.players.map((r) => r.duration_s || 0)), n = avg(A.nonp.map((r) => r.duration_s || 0));
      if (n > 0 && a / n >= 1.3) out.push({ ic: I.play, bg: "rgba(24,163,90,.14)", c: "#12843d", t: "Move the video higher", d: `Visitors who press play stay ${(a / n).toFixed(1)} times longer (${fmt(a)} against ${fmt(n)}). Only ${pct(A.players.length, A.rows.length)}% press play today.`, go: "Open in builder" });
    }
    if (A.lcpN >= 10 && A.lcp > 2500) out.push({ ic: I.bolt, bg: "rgba(217,130,0,.16)", c: "#9a5b00", t: "The first screen is slow on phones", d: `The main picture or heading takes about ${(A.lcp / 1000).toFixed(1)} seconds to show on phones (middle of ${A.lcpN} visits). Slow pages lose Meta visitors before they see anything. Use smaller pictures.`, go: "Open in builder" });
    if (A.buyers.length >= 3 && A.rows.length >= 20) {
      const bs = avg(A.buyers.map((r) => r.duration_s || 0)), ns = avg(A.rows.filter((r) => !r.ordered).map((r) => r.duration_s || 0));
      if (ns > 0 && bs / ns >= 1.5) out.push({ ic: I.clock, bg: "rgba(24,119,242,.12)", c: "#1565d8", t: "Buyers read the page. Keep visitors there longer", d: `People who order stay ${fmt(bs)} on average and others only ${fmt(ns)}. Anything that keeps visitors reading (a video, reviews near the top) helps.`, go: "" });
    }
    return out;
  }

  function draw(c, p, all) {
    const A = analyse(all, PI.filter), n = A.rows.length, ord = A.buyers.length, form = A.rows.filter((r) => r.form_started).length;
    const avgAll = avg(A.rows.map((r) => r.duration_s || 0)), avgBuy = avg(A.buyers.map((r) => r.duration_s || 0));
    const sg = suggest(A, p), hasData = A.withB.length >= 5;
    const F = [["all", "All real visits"], ["mobile", "Mobile"], ["ads", "From ads"], ["fb", "From Facebook Feed"], ["bought", "Bought"]];
    const stats = `<div class="pi-stats">
      <div class="pi-st"><small>${I.eye}Real visits</small><b>${n}</b><span>not bots</span></div>
      <div class="pi-st"><small>${I.clock}Average stay</small><b>${fmt(avgAll)}</b><span>${ord ? "buyers: " + fmt(avgBuy) : "no buyers yet"}</span></div>
      <div class="pi-st"><small>${I.play}Pressed play</small><b>${A.players.length ? pct(A.players.length, n) + "%" : "—"}</b><span>${A.players.length ? A.players.length + " visits" : "no video played"}</span></div>
      <div class="pi-st"><small>${I.tap}Started the form</small><b>${pct(form, n)}%</b><span>${form} visits</span></div>
      <div class="pi-st"><small>${I.cart}Ordered</small><b>${ord}</b><span>${pct(ord, n)}% of visits</span></div></div>`;
    const blocksHtml = hasData
      ? A.blocks.map((b, i) => {
        const prev = A.blocks[i - 1], drop = prev ? prev.reach - b.reach : 0, isWorst = sg.length && sg[0].t.indexOf('"' + b.n + '"') > -1 && prev && sg[0].t.indexOf('"' + prev.n + '"') > -1;
        return (isWorst ? `<div class="pi-dr">${I.down}${drop} points drop between "${esc(prev.n)}" and "${esc(b.n)}": the biggest drop</div>` : "") +
          `<div class="pi-bk"><div><b>${esc(b.n)}</b><small>${b.seen} of ${A.withB.length} visits saw it</small></div><div class="pi-bb"><div class="pi-bar"><i style="width:${b.reach}%;background:${colorOf(b.reach)}"></i></div><em>${b.reach}%</em></div><div class="pi-tm">${fmt(b.avgT)}</div></div>`;
      }).join("")
      : `<div class="pi-empty">Block times start collecting from now. ${A.withB.length ? A.withB.length + " visit" + (A.withB.length === 1 ? " has" : "s have") + " block data so far. " : ""}Open your page on your phone, scroll through it, and come back in a minute.<br>Older visits were recorded before this existed, so they have no block data.</div>`;
    const sgHtml = sg.length ? sg.map((s) => `<div class="pi-sg"><i style="background:${s.bg};color:${s.c}">${s.ic}</i><div><b>${esc(s.t)}</b><span>${esc(s.d)}</span></div>${s.go ? `<button type="button" class="pi-go" onclick="location.href='/builder.html?site=${p.sid}'">${s.go}</button>` : ""}</div>`).join("")
      : `<div class="pi-empty">${hasData ? "Nothing stands out right now. Check again after more visits." : "Suggestions appear once enough visits have block data (at least 20)."}</div>`;
    const maxTap = A.taps.length ? A.taps[0][1] : 1;
    const tapsHtml = A.taps.length ? A.taps.map(([k, v]) => `<div class="pi-tp"><span title="${esc(k)}">${esc(k)}</span><div class="pi-bar"><i style="width:${Math.round(v / maxTap * 100)}%;background:#1877F2"></i></div><b>${v}</b></div>`).join("") : `<div class="pi-empty">No taps recorded yet.</div>`;
    const pl = A.players, vAvg = pl.length ? Math.round(avg(pl.map((r) => r.video.watched || 0))) : 0, vLen = pl.length ? Math.max(...pl.map((r) => r.video.len || 0)) : 0, vEnd = pl.filter((r) => r.video.ended > 0).length;
    const ratio = pl.length >= 5 && A.nonp.length >= 5 ? avg(pl.map((r) => r.duration_s || 0)) / Math.max(1, avg(A.nonp.map((r) => r.duration_s || 0))) : 0;
    const videoHtml = pl.length
      ? `<div class="pi-kp"><div><b>${pct(pl.length, n)}%</b><span>pressed play</span></div><div><b>${fmt(vAvg)}</b><span>average watched${vLen ? " of " + fmt(vLen) : ""}</span></div><div><b>${pct(vEnd, pl.length)}%</b><span>watched to the end</span></div><div><b>${ratio ? ratio.toFixed(1) + "x" : "—"}</b><span>longer stay if played</span></div></div>`
      : `<div class="pi-empty">No one has played a video on this page yet. Videos you upload as MP4 are measured. YouTube and Vimeo videos are not measured yet.</div>`;
    c.innerHTML = `<div class="rv-ui"><div class="pi">
      <div class="pi-head"><div><h1>Page insights</h1><div class="sub">What visitors did on your page, block by block, and what to fix first</div></div>
        <select id="piPage">${PI.pages.map((x) => `<option value="${esc(x.key)}"${x.key === PI.key ? " selected" : ""}>${esc(x.label)}</option>`).join("")}</select>
        <div class="pi-seg">${[[7, "7 days"], [30, "30 days"], [60, "60 days"]].map((d) => `<button type="button" data-d="${d[0]}" class="${PI.days === d[0] ? "on" : ""}">${d[1]}</button>`).join("")}</div></div>
      <div class="pi-chips">${F.map((x) => `<button type="button" class="pi-chip${PI.filter === x[0] ? " on" : ""}" data-f="${x[0]}">${x[1]}</button>`).join("")}</div>
      ${stats}
      <div class="pi-cols"><div class="pi-card"><h3>Where visitors drop off</h3><div class="s">Share of visits that reached each block, and the average time they stayed on it</div>${blocksHtml}</div>
        <div class="pi-card"><h3>What to fix first</h3><div class="s">Based on real visits only. Bots are left out</div>${sgHtml}</div></div>
      <div class="pi-cols"><div class="pi-card"><h3>The video</h3><div class="s">How visitors watched videos you uploaded</div>${videoHtml}</div>
        <div class="pi-card"><h3>What visitors tapped</h3><div class="s">Taps on buttons, links and pictures, most first</div>${tapsHtml}</div></div>
    </div></div>`;
    document.getElementById("piPage").onchange = (e) => { PI.key = e.target.value; render(); };
    c.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => { PI.days = Number(b.dataset.d); render(); }));
    c.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { PI.filter = b.dataset.f; draw(c, p, all); }));
  }

  window.renderInsights = async function (c) {
    addCss();
    const my = ++PI.seq;
    c.innerHTML = `<div class="rv-ui"><div class="pi"><div class="pi-sk" style="height:60px;margin-bottom:12px"></div><div class="pi-sk" style="height:96px;margin-bottom:12px"></div><div class="pi-sk" style="height:320px"></div></div></div>`;
    try {
      await loadPages();
      if (my !== PI.seq || activeTab !== "insights") return;
      if (!PI.pages.length) { c.innerHTML = `<div class="rv-ui"><div class="pi"><div class="pi-head"><div><h1>Page insights</h1></div></div><div class="pi-card"><div class="pi-empty">No website pages yet. Build a page, share it, and its visits will appear here.</div></div></div></div>`; return; }
      if (!PI.pages.some((x) => x.key === PI.key)) PI.key = PI.pages[0].key;
      const p = PI.pages.find((x) => x.key === PI.key);
      const all = await loadSessions(p);
      if (my !== PI.seq || activeTab !== "insights") return;
      draw(c, p, all);
    } catch (e) { if (my === PI.seq) c.innerHTML = `<div class="rv-ui"><div class="pi"><div class="pi-card"><div class="pi-empty">Could not load Page insights. ${esc(e.message || "")}</div></div></div></div>`; }
  };
})();
