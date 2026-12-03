// ── Recap: a full-screen story of the last month (or last 7 days), built from the same numbers as Reports (rv_report on daily_facts).
// Cards that have nothing to say are skipped, so a quiet month is a short story. A media buyer sees only their own ads and orders (daily_facts row rules).
// Pictures come from the seller's own ad images (creatives) and product photos (products). Music is optional, off until tapped, and made in the browser.
(function () {
  if (window.__rcInstalled) return; window.__rcInstalled = true;
  const esc = (s) => escH(String(s == null ? "" : s));
  const num = (v) => Number(v) || 0;
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const day = (offset) => (typeof watDate === "function" ? watDate(offset) : new Date(Date.now() + 3600000 + offset * 86400000).toISOString().slice(0, 10));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const iso = (d) => d.toISOString().slice(0, 10);
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const css = `
  .rc-ov{position:fixed;inset:0;z-index:10050;background:rgba(8,12,22,.72);display:flex;align-items:center;justify-content:center;font-family:Inter,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
  .rc-stage{position:relative;width:min(100%,420px);height:min(100dvh,860px);border-radius:30px;overflow:hidden;background:#0B1220;box-shadow:0 30px 80px rgba(0,0,0,.55);user-select:none;-webkit-user-select:none;touch-action:manipulation}
  @media (max-width:520px){.rc-stage{width:100%;height:100dvh;border-radius:0}}
  .rc-ov svg{stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
  .rc-card{--bg:#fff;--fg:#0B1220;--mute:#5B6578;--line:#E3E7EF;--soft:#F3F5F9;--acc:#1877F2;--chip:#EAF2FE;--chipfg:#0B57C7;position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;background:var(--bg);color:var(--fg)}
  .rc-card[data-th=mist]{--bg:#EDF0F6;--soft:#fff}
  .rc-card[data-th=ink]{--bg:#0B1220;--fg:#fff;--mute:#9AA6BD;--line:rgba(255,255,255,.13);--soft:rgba(255,255,255,.07);--acc:#5AA2FF;--chip:rgba(90,162,255,.16);--chipfg:#BBD7FF}
  .rc-card[data-th=blue]{--bg:#1566E0;--fg:#fff;--mute:rgba(255,255,255,.8);--line:rgba(255,255,255,.24);--soft:rgba(255,255,255,.14);--acc:#fff;--chip:rgba(255,255,255,.18);--chipfg:#fff}
  .rc-glow{position:absolute;inset:0;pointer-events:none}
  .rc-card[data-th=ink] .rc-glow{background:radial-gradient(70% 45% at 85% 0%,rgba(24,119,242,.55),transparent 70%),radial-gradient(60% 40% at 0% 100%,rgba(24,119,242,.25),transparent 70%)}
  .rc-card[data-th=blue] .rc-glow{background:radial-gradient(80% 50% at 100% 0%,rgba(255,255,255,.22),transparent 65%),radial-gradient(60% 40% at 0% 100%,rgba(0,40,140,.5),transparent 70%)}
  .rc-card[data-th=light] .rc-glow{background:radial-gradient(70% 40% at 100% 0%,rgba(24,119,242,.10),transparent 70%)}
  .rc-card[data-th=mist] .rc-glow{background:radial-gradient(70% 40% at 0% 0%,rgba(24,119,242,.10),transparent 70%)}
  .rc-head{position:relative;z-index:6;padding:calc(34px + env(safe-area-inset-top,0px)) 20px 0;display:flex;justify-content:space-between;align-items:center;gap:8px}
  .rc-brand{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;letter-spacing:-.01em}.rc-brand img{width:22px;height:22px;border-radius:6px}.rc-brand span{color:var(--mute);font-weight:600}
  .rc-ctl{display:flex;gap:8px}
  .rc-ctl button{all:unset;cursor:pointer;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--soft);color:var(--fg);box-sizing:border-box}
  .rc-ctl button:focus-visible,.rc-btn:focus-visible{outline:2px solid #1877F2;outline-offset:2px}
  .rc-body{position:relative;z-index:12;pointer-events:none;flex:1;display:flex;flex-direction:column;justify-content:center;padding:6px 24px 10px;min-height:0}
  .rc-body button,.rc-body .rc-seg{pointer-events:auto}
  .rc-foot{position:relative;z-index:6;display:flex;justify-content:space-between;align-items:center;padding:0 24px calc(20px + env(safe-area-inset-bottom,0px));font-size:12px;font-weight:600;color:var(--mute);font-variant-numeric:tabular-nums}
  .rc-eye{font-size:12px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--mute);margin-bottom:10px}
  .rc-n{font-weight:700;font-size:76px;line-height:.95;letter-spacing:-.05em;font-variant-numeric:tabular-nums}.rc-n.m{font-size:58px}.rc-n.s{font-size:40px;letter-spacing:-.04em}
  .rc-h{font-weight:700;font-size:40px;line-height:1.04;letter-spacing:-.04em;overflow-wrap:anywhere}
  .rc-t{font-size:17px;line-height:1.45;font-weight:500;color:var(--mute);margin-top:14px;max-width:34ch}.rc-t b{color:var(--fg);font-weight:700}
  .rc-chip{align-self:flex-start;display:inline-flex;gap:7px;align-items:center;background:var(--chip);color:var(--chipfg);border-radius:99px;padding:7px 13px;font-size:13px;font-weight:600;margin-top:16px}
  .rc-kp{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:20px}.rc-kp div{background:var(--soft);border:1px solid var(--line);border-radius:16px;padding:13px 14px;min-width:0}
  .rc-kp b{display:block;font-size:24px;font-weight:700;letter-spacing:-.03em;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rc-kp span{font-size:12px;font-weight:500;color:var(--mute)}
  .rc-card[data-th=light] .rc-kp div{background:#fff;box-shadow:0 1px 2px rgba(11,18,32,.05)}
  .rc-chart{margin-top:22px}.rc-chart svg{width:100%;height:150px;stroke:none;overflow:visible;display:block}
  .rc-chart .gl{stroke:var(--line);stroke-width:1}.rc-chart .tx{fill:var(--mute);font-size:10.5px;font-weight:600}
  .rc-chart .ln{fill:none;stroke:var(--acc);stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;animation:rcdraw 1.6s cubic-bezier(.4,.1,.2,1) .45s forwards}
  .rc-chart .ar{opacity:0;animation:rcfade 1s ease .9s forwards}.rc-chart .dot{fill:var(--acc);opacity:0;animation:rcfade .4s ease 1.9s forwards}
  @keyframes rcdraw{to{stroke-dashoffset:0}}@keyframes rcfade{to{opacity:1}}
  .rc-legend{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;font-weight:600;color:var(--mute);margin-top:6px}
  .rc-donut{position:relative;width:170px;height:170px;flex:none;margin:20px 0 0}.rc-donut svg{width:100%;height:100%;stroke:none;transform:rotate(-90deg)}
  .rc-donut circle{fill:none;stroke-width:16;stroke-linecap:round}.rc-donut .bg{stroke:var(--line)}.rc-donut .fg{stroke:var(--acc);stroke-dasharray:var(--a) 999;stroke-dashoffset:var(--a);animation:rcring 1.4s cubic-bezier(.3,.1,.2,1) .5s forwards}
  @keyframes rcring{to{stroke-dashoffset:0}}
  .rc-donut .mid{position:absolute;inset:0;display:grid;place-items:center;text-align:center}.rc-donut .mid b{display:block;font-size:30px;font-weight:700;letter-spacing:-.04em}.rc-donut .mid span{font-size:11.5px;font-weight:600;color:var(--mute)}
  .rc-split{display:flex;gap:20px;align-items:center}.rc-lg{display:grid;gap:12px;font-size:13px;font-weight:600;color:var(--mute);margin-top:20px}.rc-lg b{display:block;font-size:22px;color:var(--fg);letter-spacing:-.03em}
  .rc-dotk{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:var(--acc)}.rc-dotk.g{background:var(--line)}
  .rc-fun{margin-top:22px;display:grid;gap:10px}.rc-fun .r{display:grid;grid-template-columns:92px 1fr 34px;gap:10px;align-items:center;font-size:13px;font-weight:600}
  .rc-fun .tr{height:12px;border-radius:7px;background:var(--soft);overflow:hidden}.rc-fun .tr i{display:block;height:100%;border-radius:7px;background:var(--fg);transform-origin:left;animation:rcslide 1s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*160ms + .5s)}.rc-fun .r b{text-align:right;font-variant-numeric:tabular-nums}
  @keyframes rcslide{from{transform:scaleX(0)}}
  .rc-rank{margin-top:22px;display:grid;gap:10px}.rc-rk{display:grid;grid-template-columns:20px 1fr 28px;gap:12px;align-items:center;font-weight:700}
  .rc-rk em{font-style:normal;font-size:15px;color:var(--mute);text-align:right}.rc-rk .b{height:42px;background:var(--soft);border:1px solid var(--line);border-radius:12px;position:relative;overflow:hidden}
  .rc-rk .b i{position:absolute;inset:0 auto 0 0;background:var(--chip);transform-origin:left;animation:rcslide 1s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*140ms + .5s)}
  .rc-rk .b span{position:absolute;left:14px;right:8px;line-height:40px;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rc-rk b.v{font-size:17px;text-align:right;font-variant-numeric:tabular-nums}
  .rc-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:22px}
  .rc-cal i{aspect-ratio:1;border-radius:9px;background:var(--soft);border:1px solid var(--line);display:grid;place-items:center;font-style:normal;font-size:10.5px;font-weight:600;color:var(--mute);opacity:0;animation:rcfade .5s ease both;animation-delay:calc(var(--i)*26ms + .3s)}
  .rc-cal i.a{background:var(--chip);color:var(--chipfg);border-color:transparent}.rc-cal i.hi{background:var(--acc);color:#0B1220;border-color:transparent;font-weight:800;box-shadow:0 0 0 4px rgba(90,162,255,.25)}
  .rc-cal.run i.a{background:var(--acc);color:#fff;border-color:transparent}.rc-card[data-th=ink] .rc-cal.run i.a,.rc-card[data-th=blue] .rc-cal.run i.a{color:#0B1220}
  .rc-btn{all:unset;box-sizing:border-box;cursor:pointer;background:#0B1220;color:#fff;border-radius:14px;height:50px;display:flex;align-items:center;justify-content:center;gap:8px;font-weight:700;font-size:15px;margin-top:12px;width:100%}
  .rc-card[data-th=ink] .rc-btn,.rc-card[data-th=blue] .rc-btn{background:#fff;color:#0B1220}
  .rc-btn.o{background:transparent;color:var(--fg);border:1.5px solid var(--line)}.rc-card[data-th=ink] .rc-btn.o,.rc-card[data-th=blue] .rc-btn.o{background:transparent;color:#fff}
  .rc-seg{display:flex;gap:4px;background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:3px;margin-top:14px}
  .rc-seg button{all:unset;cursor:pointer;flex:1;text-align:center;padding:9px 6px;border-radius:9px;font-size:12.5px;font-weight:600;color:var(--mute)}.rc-seg .on{background:var(--fg);color:var(--bg)}
  .rc-step{display:flex;gap:12px;align-items:flex-start;background:var(--soft);border:1px solid var(--line);border-radius:16px;padding:14px;margin-top:20px}
  .rc-step i{width:34px;height:34px;border-radius:10px;background:var(--chip);color:var(--chipfg);display:grid;place-items:center;flex:none}.rc-step b{display:block;font-size:15px;margin-bottom:2px}.rc-step span{font-size:13.5px;line-height:1.4;color:var(--mute);font-weight:500}
  /* pictures */
  .rc-pic{position:relative;overflow:hidden;background:linear-gradient(165deg,#DCE6F7,#9DB8E6)}.rc-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .rc-hero{position:absolute;inset:0 0 auto 0;height:72%;z-index:1;overflow:hidden;background:linear-gradient(165deg,#5A8DE8,#1566E0)}
  .rc-hero .blur{position:absolute;inset:-20%;background-size:cover;background-position:center;filter:blur(40px) saturate(1.3);transform:scale(1.2)}
  .rc-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,18,32,.42),rgba(11,18,32,.05) 38%,rgba(255,255,255,0) 66%,#fff 100%)}
  .rc-art{position:relative;z-index:3;flex:none;width:228px;max-width:62%;aspect-ratio:4/5;border-radius:22px;align-self:center;overflow:hidden;box-shadow:0 24px 50px rgba(11,18,32,.35);animation:rcpop 1s cubic-bezier(.2,1.1,.3,1) .2s both}
  @keyframes rcpop{from{opacity:0;transform:translateY(40px) scale(.9)}}
  .rc-sheet{flex:none;position:relative;z-index:3;background:#fff;color:#0B1220;border-radius:26px 26px 0 0;margin:auto -24px 0;padding:22px 24px 18px;box-shadow:0 -20px 40px rgba(11,18,32,.08)}
  .rc-strip{display:flex;gap:10px;margin:0 -24px 22px;padding-left:24px;width:max-content;animation:rcmarq 24s linear infinite alternate}.rc-strip .rc-pic{width:112px;aspect-ratio:3/4;border-radius:16px;flex:none}
  @keyframes rcmarq{to{transform:translateX(-170px)}}
  .rc-collage{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:4px}.rc-collage .rc-pic{aspect-ratio:3/4;border-radius:14px;animation:rcpop .7s both}.rc-collage .rc-pic:nth-child(2){animation-delay:.12s}.rc-collage .rc-pic:nth-child(3){animation-delay:.24s}
  .rc-poster{background:#fff;color:#0B1220;border-radius:22px;padding:18px;box-shadow:0 20px 44px rgba(11,18,32,.2);animation:rcpop .9s cubic-bezier(.2,1,.3,1) .1s both;--soft:#F3F5F9;--line:#E3E7EF;--mute:#5B6578;--fg:#0B1220;--bg:#fff}
  .rc-poster .rc-kp div{background:var(--soft);box-shadow:none}.rc-poster .rc-brand{margin-bottom:12px}
  .rc-in{animation:rcrise .75s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--d,0)*110ms + .1s)}@keyframes rcrise{from{opacity:0;transform:translateY(18px)}}
  /* progress, zones, loading */
  .rc-pg{position:absolute;z-index:20;left:14px;right:14px;top:calc(12px + env(safe-area-inset-top,0px));display:flex;gap:4px}
  .rc-pg u{flex:1;height:3px;border-radius:3px;background:rgba(128,138,160,.35);overflow:hidden}.rc-pg u i{display:block;height:100%;width:0;background:#0B1220}.rc-pg u.d i{width:100%}
  .rc-stage[data-dark="1"] .rc-pg u{background:rgba(255,255,255,.3)}.rc-stage[data-dark="1"] .rc-pg u i{background:#fff}
  .rc-pg u.c i{animation:rcfill var(--dur,6s) linear forwards}.rc-stage.paused .rc-pg u.c i{animation-play-state:paused}@keyframes rcfill{to{width:100%}}
  .rc-zone{position:absolute;top:96px;bottom:80px;z-index:10}.rc-zone.l{left:0;width:30%}.rc-zone.r{right:0;width:70%}
  .rc-load{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#fff;font-size:14px;font-weight:600;background:#0B1220;z-index:30}
  .rc-spin{width:30px;height:30px;border-radius:50%;border:3px solid rgba(255,255,255,.2);border-top-color:#fff;animation:rcspin .8s linear infinite}@keyframes rcspin{to{transform:rotate(360deg)}}
  .rc-toast{position:absolute;z-index:40;left:50%;bottom:92px;transform:translateX(-50%);background:#0B1220;color:#fff;font-weight:600;font-size:13px;border-radius:12px;padding:10px 16px;opacity:0;transition:opacity .25s;pointer-events:none;max-width:86%;text-align:center}.rc-toast.on{opacity:1;box-shadow:0 6px 20px rgba(0,0,0,.3)}
  /* Home banner */
  .rc-bn{position:relative;overflow:hidden;margin:0 0 12px;border-radius:18px;padding:16px 16px 16px 18px;background:#0B1220;color:#fff;display:flex;align-items:center;gap:14px;cursor:pointer;box-shadow:0 6px 20px rgba(11,18,32,.18)}
  .rc-bn::before{content:"";position:absolute;inset:0;background:radial-gradient(70% 120% at 100% 0%,rgba(24,119,242,.6),transparent 70%)}
  .rc-bn>*{position:relative}.rc-bn .tx{flex:1;min-width:0}.rc-bn small{display:block;font-size:11px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#9AA6BD}
  .rc-bn b{display:block;font-size:18px;font-weight:700;letter-spacing:-.02em;margin:3px 0 2px}.rc-bn span{font-size:12.5px;color:#BBD7FF;font-weight:500}
  .rc-bn .go{flex:none;display:inline-flex;align-items:center;gap:6px;background:#fff;color:#0B1220;border:0;border-radius:99px;padding:9px 14px;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit}.rc-bn .go svg{width:14px;height:14px;fill:currentColor;stroke:none}
  .rc-bn .x{position:absolute;top:6px;right:8px;width:24px;height:24px;border:0;background:transparent;color:#9AA6BD;cursor:pointer;display:grid;place-items:center;padding:0}.rc-bn .x svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round}
  @media (prefers-reduced-motion:reduce){.rc-in,.rc-fun .tr i,.rc-rk .b i,.rc-art,.rc-collage .rc-pic,.rc-cal i,.rc-strip,.rc-poster{animation:none!important;opacity:1}.rc-chart .ln{animation:none;stroke-dashoffset:0}.rc-chart .ar,.rc-chart .dot{animation:none;opacity:1}.rc-donut .fg{animation:none;stroke-dashoffset:0}.rc-pg u.c i{animation:none;width:100%}}`;
  const addCss = () => { if (document.getElementById("rcCss")) return; const st = document.createElement("style"); st.id = "rcCss"; st.textContent = css + ".rc-shared #rcX{display:none}"; document.head.appendChild(st); };
  const ic = (d, s) => `<svg width="${s || 16}" height="${s || 16}" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const ICON = {
    x: "M6 6l12 12M18 6L6 18",
    check: "M5 12l5 5L20 7",
    phone: "M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
    pause: "M6 5h4v14H6zM14 5h4v14h-4z",
    music: "M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z",
    link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
    share: "M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 002 2h10a2 2 0 002-2v-5",
  };
  const LOGO = "/images/brands/revora-logo-32.png";
  const brand = (x) => `<div class="rc-brand"><img src="${LOGO}" alt=""><b>Revora</b><span>${esc(x || "Recap")}</span></div>`;
  const kfmt = (v) => (v >= 1e6 ? "₦" + +(v / 1e6).toFixed(1) + "m" : v >= 1000 ? "₦" + Math.round(v / 1000) + "k" : "₦" + Math.round(v));
  const nice = (m) => { if (m <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(m))), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
  const scale3 = (m) => nice(m / 3) * 3; // top of a chart with 3 even steps, e.g. 56,641 -> 60,000
  const isBuyerOnly = () => !!window.myProfile?.media_buyer_id && !(typeof bvIsAdminRole === "function" && bvIsAdminRole());

  // ── periods
  function monthPeriod() {
    const t = day(0), y = +t.slice(0, 4), m = +t.slice(5, 7);
    const from = new Date(Date.UTC(y, m - 2, 1)), to = new Date(Date.UTC(y, m - 1, 0));
    return { kind: "month", from: iso(from), to: iso(to), n: to.getUTCDate(), name: MONTHS[from.getUTCMonth()], year: from.getUTCFullYear(), key: "m" + iso(from).slice(0, 7), next: MONTHS[(from.getUTCMonth() + 1) % 12] };
  }
  // The year: Dec 1 to Dec 31 it is this year so far, in January it is the year that just ended. Days before the first spend or order are cut off in loadData.
  function yearPeriod() {
    const t = day(0), m = +t.slice(5, 7), y = m === 12 ? +t.slice(0, 4) : +t.slice(0, 4) - 1;
    const from = y + "-01-01", to = m === 12 ? day(-1) : y + "-12-31", n = Math.round((new Date(to + "T00:00:00Z") - new Date(from + "T00:00:00Z")) / 864e5) + 1;
    return { kind: "year", from, to, n, name: String(y), year: y, key: "y" + y, next: String(y + 1) };
  }
  const perLabel = (P) => (P.kind === "month" ? P.name + " " + P.year : P.kind === "year" ? String(P.year) : "Last 7 days");
  const perMine = (P) => (P.kind === "month" ? "my month in ads" : P.kind === "year" ? "my year in ads" : "my week in ads");
  function weekPeriod() { const to = day(-1), from = day(-7); return { kind: "week", from, to, n: 7, name: "Last 7 days", year: "", key: "w" + from, next: "next week" }; }
  const dates = (P) => { const out = []; const d = new Date(P.from + "T00:00:00Z"); for (let i = 0; i < P.n; i++) { out.push(iso(d)); d.setUTCDate(d.getUTCDate() + 1); } return out; };

  // ── data
  const cache = {};
  async function loadData(P) {
    if (cache[P.key] && Date.now() - cache[P.key].at < 600000) return cache[P.key].d;
    const r = await supabaseClient.rpc("rv_report", { p_from: P.from, p_to: P.to });
    if (r.error) throw new Error(r.error.message);
    const R = r.data || {};
    const byDay = Object.fromEntries((R.days || []).map((x) => [String(x.day).slice(0, 10), x]));
    let days = dates(P).map((d) => ({ d, spend: num(byDay[d]?.spend), placed: num(byDay[d]?.placed), delivered: num(byDay[d]?.delivered) }));
    if (P.kind === "year") { const i = days.findIndex((x) => x.spend > 0 || x.placed > 0); if (i > 0) days = days.slice(i); P.start = days[0] ? days[0].d : P.from; P.n = days.length || P.n; }
    // "Best" is picked from campaigns, which come straight from Meta's own numbers (they match Ads Manager). The ad list only covers ads Revora tracks, so it can miss purchases.
    const nice = (v) => String(v || "").replace(/-\d{8,}.*$/, "").replace(/[\s|\-]+$/, "").trim();
    const sets = (R.campaigns || []).map((a) => ({ ad_id: a.campaign_id, label: nice(a.label), spend: a.spend, clicks: a.clicks, purchases: a.purchases }));
    const pool0 = sets.length ? sets : (R.ads || []);
    const ads = pool0.filter((a) => num(a.purchases) > 0).sort((a, b) => num(b.purchases) - num(a.purchases) || num(a.spend) / Math.max(1, num(a.purchases)) - num(b.spend) / Math.max(1, num(b.purchases)));
    const top = ads[0] || null;
    // Meta's own page-load count for the whole period, plus the day Revora's own visitor counting began (earlier days were never recorded).
    const X = await supabaseClient.rpc("rv_recap_extra", { p_from: P.from, p_to: P.to }).then((r) => r.data || {}, () => ({}));
    // Meta's own per-ad numbers (video ads included). Only ads fully inside the period are used, because these are lifetime totals per ad.
    const BA = await supabaseClient.rpc("rv_best_ads", { p_from: P.from, p_to: P.to }).then((r) => (Array.isArray(r.data) ? r.data : []), () => []);
    const bestAd = BA.filter((a) => !a.partial && num(a.purchases) > 0)[0] || null;
    const D = { bestAd, X: { lpv: num(X.lpv), clicks: num(X.link_clicks), from: X.visits_from ? String(X.visits_from).slice(0, 10) : "" }, P, T: R.totals || {}, days, states: (R.states || []).filter((s) => num(s.placed) > 0).slice(0, 3), ads: pool0, top, topImg: "", imgs: [], bySet: !!sets.length };
    // Pictures: the top ad's own image first, then other ads' images and product photos. Only pictures that really load are kept,
    // because stored links can be dead (older storage) or expired (Meta image links), and an empty box looks broken.
    const ids0 = [top, ...pool0.slice().sort((x, y) => num(y.spend) - num(x.spend))].filter(Boolean).map((a) => a.ad_id).filter((v, i, arr) => v && arr.indexOf(v) === i).slice(0, 6);
    // for campaigns, use the pictures of the ads inside them
    const kids = D.bySet && ids0.length ? await sbQuery("learn_objects", `select=meta_id,campaign_id&level=eq.ad&campaign_id=in.(${ids0.map(encodeURIComponent).join(",")})&limit=60`).catch(() => []) : [];
    const kidOf = {}; (kids || []).forEach((k) => { (kidOf[k.campaign_id] = kidOf[k.campaign_id] || []).push(k.meta_id); });
    const ids = (D.bySet ? ids0.flatMap((i) => kidOf[i] || []).slice(0, 30) : ids0).concat(bestAd ? [bestAd.ad_id] : []);
    const [cr, pr] = await Promise.all([
      ids.length ? sbQuery("creatives", `select=meta_ad_id,image_url&meta_ad_id=in.(${ids.map(encodeURIComponent).join(",")})&image_url=not.is.null&limit=60`).catch(() => []) : [],
      sbQuery("products", "select=product_image_url,ad_image_url&limit=12").catch(() => []),
    ]);
    const byAd = {}; (cr || []).forEach((r) => { if (!byAd[r.meta_ad_id]) byAd[r.meta_ad_id] = r.image_url; });
    const pool = []; const add = (u) => { if (u && !pool.includes(u)) pool.push(u); };
    const imgOf = (id) => (D.bySet ? (kidOf[id] || []) : [id]).map((k) => byAd[k]).find(Boolean) || "";
    ids0.forEach((i) => add(imgOf(i))); if (bestAd) add(byAd[bestAd.ad_id]); (pr || []).forEach((p) => { add(p.product_image_url); add(p.ad_image_url); });
    const ok = await Promise.all(pool.slice(0, 12).map(preload));
    D.imgs = ok.filter(Boolean).slice(0, 5);
    D.bestImg = bestAd && byAd[bestAd.ad_id] && ok[pool.indexOf(byAd[bestAd.ad_id])] ? byAd[bestAd.ad_id] : "";
    D.topImg = top && imgOf(top.ad_id) && ok[pool.indexOf(imgOf(top.ad_id))] ? imgOf(top.ad_id) : "";
    D.name = String(window.myProfile?.display_name || "").split(" ")[0]; D.own = D.own != null ? D.own : isBuyerOnly();
    cache[P.key] = { at: Date.now(), d: D };
    return D;
  }
  const preload = (u) => new Promise((res) => { if (!u) return res(""); const im = new Image(); let done = false; const fin = (v) => { if (!done) { done = true; res(v); } }; im.referrerPolicy = "no-referrer"; im.onload = () => fin(u); im.onerror = () => fin(""); setTimeout(() => fin(""), 4000); im.src = u; });
  const hasAny = (T) => num(T.spend) > 0 || num(T.placed) > 0 || num(T.real_visits) > 0;

  // ── pieces
  const pic = (url, cls, style) => `<div class="rc-pic ${cls || ""}" ${style ? `style="${style}"` : ""}>${url ? `<img src="${esc(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</div>`;
  function areaChart(days) {
    const W = 330, H = 140, mx = scale3(Math.max(...days.map((x) => x.spend), 1)), x = (i) => (days.length > 1 ? (i / (days.length - 1)) * W : W / 2), y = (v) => H - (v / mx) * H;
    let d = `M${x(0)} ${y(days[0].spend)}`;
    for (let i = 1; i < days.length; i++) { const xm = (x(i - 1) + x(i)) / 2; d += ` C${xm} ${y(days[i - 1].spend)} ${xm} ${y(days[i].spend)} ${x(i)} ${y(days[i].spend)}`; }
    const ticks = [0, mx / 3, (2 * mx) / 3, mx].map((v) => `<line class="gl" x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="tx" text-anchor="end" x="${W}" y="${y(v) - 4}">${v ? kfmt(v) : "0"}</text>`).join("");
    const pk = days.reduce((b, v, i) => (v.spend > days[b].spend ? i : b), 0);
    return `<div class="rc-chart"><svg viewBox="0 0 ${W} ${H + 4}"><defs><linearGradient id="rcag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".28"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs>${ticks}<path class="ar" fill="url(#rcag)" d="${d} L${W} ${H} L0 ${H}Z"/><path class="ln" pathLength="1" d="${d}"/><circle class="dot" cx="${x(pk)}" cy="${y(days[pk].spend)}" r="5"/></svg></div>`;
  }
  const dnum = (s) => +s.slice(8, 10);
  const nice0 = (v) => String(v || "").replace(/-\d{8,}.*$/, "").replace(/\|\|\s*/g, " · ").replace(/[\s|\-·]+$/, "").trim();
  const dlabel = (s) => { const d = new Date(s + "T00:00:00Z"); return MONTHS[d.getUTCMonth()].slice(0, 3) + " " + d.getUTCDate(); };
  function calendar(days, key, hiVal, run) {
    const first = new Date(days[0].d + "T00:00:00Z").getUTCDay(), lead = days.length > 7 ? (first + 6) % 7 : 0; // week starts Monday
    const blanks = Array.from({ length: lead }, () => `<span></span>`).join("");
    return `<div class="rc-cal${run ? " run" : ""}">${blanks}${days.map((v, i) => `<i style="--i:${i}" class="${hiVal != null && v[key] === hiVal ? "hi" : v[key] > 0 ? "a" : ""}">${dnum(v.d)}</i>`).join("")}</div>`;
  }
  function stats(D) {
    const { T, days } = D;
    const active = days.filter((x) => x.spend > 0).length;
    let run = 0, longest = 0; days.forEach((x) => { if (x.spend > 0) run = 0; else { run++; longest = Math.max(longest, run); } });
    const maxP = Math.max(...days.map((x) => x.placed), 0), bestDays = days.filter((x) => x.placed === maxP && maxP > 0);
    const waiting = Math.max(0, num(T.placed) - num(T.confirmed) - num(T.cancelled));
    return { active, longest, maxP, bestDays, waiting };
  }
  function styleOf(active, n) {
    const r = active / n;
    if (r >= 0.8) return { name: "The Non-Stop Runner", line: "Your ads almost never rested." };
    if (r >= 0.55) return { name: "The Steady Runner", line: "You kept your ads running most days." };
    if (r >= 0.3) return { name: "The Sprinter", line: "You run in bursts, then rest." };
    return { name: "The Careful Tester", line: "You spend in small, careful steps." };
  }

  // ── cards (each returns null when it has nothing worth saying)
  function buildCards(D) {
    const { T, P } = D, ST = stats(D), c = [], n = P.n, vis = num(T.real_visits) + num(T.bot_visits);
    const when = perLabel(P);
    const tail = P.kind === "month" ? `the month` : P.kind === "year" ? `the year` : `the week`;
    const strip = D.imgs.length ? `<div class="rc-strip rc-in">${D.imgs.concat(D.imgs).slice(0, 6).map((u) => pic(u)).join("")}</div>` : "";
    c.push({ th: "ink", dur: 6, key: "intro", h: () => `${strip}<div class="rc-eye rc-in">${esc(when)}</div><div class="rc-h rc-in" style="--d:1;font-size:44px">${esc(D.name || "Your")}${D.name ? "," : ""}<br>${P.kind === "month" ? "this was your month." : P.kind === "year" ? "this was your year." : "this was your week."}</div><div class="rc-t rc-in" style="--d:2">${P.kind === "year" && P.start > P.from ? `Since ${MONTHS[+P.start.slice(5, 7) - 1]}: ` : ""}${num(T.spend) > 0 ? (P.kind === "year" ? "ad spend, orders" : "Ad spend, orders") : (P.kind === "year" ? "your orders" : "Your orders")} and ${D.top ? "the campaign that carried you." : "how it all went."}</div>` });
    if (num(T.spend) > 0 && !D.hide) c.push({ th: "light", dur: 7, key: "spend", h: () => `<div class="rc-eye rc-in">Ad spend</div><div class="rc-n m rc-in" style="--d:1" data-count="${Math.round(num(T.spend))}" data-pre="₦">₦0</div><div class="rc-t rc-in" style="--d:2">Your ads ran on <b>${ST.active} of ${n} days</b>.</div>${areaChart(D.days)}<div class="rc-legend"><span>${dlabel(P.start || P.from)}</span><span>Peak ${fN(Math.max(...D.days.map((x) => x.spend)))}</span><span>${dlabel(P.to)}</span></div>` });
    const part = D.X.from && D.X.from > P.from, partDays = part ? Math.max(0, Math.round((new Date(P.to + "T00:00:00Z") - new Date(D.X.from + "T00:00:00Z")) / 864e5) + 1) : 0;
    if (part && D.X.lpv >= 20) c.push({ th: "mist", dur: 7, key: "visitors", h: () => `<div class="rc-eye rc-in">People your ads sent to your pages</div><div class="rc-n m rc-in" style="--d:1"><span data-count="${D.X.lpv}">0</span></div><div class="rc-t rc-in" style="--d:2">Meta counted <b>${D.X.lpv.toLocaleString("en-NG")} page loads</b> from your ads in ${tail}.</div>${vis > 0 ? `<div class="rc-kp rc-in" style="--d:3"><div><b>${num(T.real_visits).toLocaleString("en-NG")}</b><span>real people Revora checked, since ${esc(dlabel(D.X.from))}</span></div><div><b>${D.X.clicks.toLocaleString("en-NG")}</b><span>link clicks (Meta)</span></div></div><div class="rc-t rc-in" style="--d:4;font-size:13px;opacity:.7">Revora started counting real visitors on ${esc(dlabel(D.X.from))}, so that number covers ${partDays} day${partDays === 1 ? "" : "s"}.${num(T.bot_visits) > 0 ? ` We kept ${num(T.bot_visits).toLocaleString("en-NG")} bots out.` : ""}</div>` : ""}` });
    else if (vis >= 20) { const circ = 2 * Math.PI * 50, own = D.own != null ? D.own : isBuyerOnly(); c.push({ th: "mist", dur: 7, key: "visitors", h: () => `<div class="rc-eye rc-in">Real visitors to your pages</div><div class="rc-split"><div class="rc-donut rc-in" style="--d:1"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="50"/><circle class="fg" cx="60" cy="60" r="50" style="--a:${(circ * (num(T.real_visits) / vis)).toFixed(1)}"/></svg><div class="mid"><div><b data-count="${num(T.real_visits)}">0</b><span>real people</span></div></div></div><div class="rc-lg rc-in" style="--d:2"><div><b>${num(T.real_visits).toLocaleString("en-NG")}</b><span class="rc-dotk"></span>Real</div><div><b>${num(T.bot_visits).toLocaleString("en-NG")}</b><span class="rc-dotk g"></span>Bots removed</div></div></div><div class="rc-t rc-in" style="--d:3">These are people who opened ${own ? "your sales and order pages from your ads" : "your sales and order pages"}.${num(T.bot_visits) > 0 ? ` We kept <b>${num(T.bot_visits).toLocaleString("en-NG")} bots</b> out.` : ""}</div>${num(T.impressions) > 0 ? `<div class="rc-kp rc-in" style="--d:4"><div><b>${num(T.impressions).toLocaleString("en-NG")}</b><span>times your ads were shown (Meta)</span></div><div><b>${num(T.clicks).toLocaleString("en-NG")}</b><span>clicks on your ads (Meta)</span></div></div>` : ""}` }); }
    if (num(T.placed) > 0) c.push({ th: "blue", dur: 7, key: "orders", h: () => `<div class="rc-eye rc-in">Orders</div><div class="rc-n rc-in" style="--d:1" data-count="${num(T.placed)}">0</div><div class="rc-t rc-in" style="--d:2">${num(T.placed) === 1 ? "person ordered" : "people ordered"}. ${num(T.confirmed) > 0 ? `Your team confirmed <b>${num(T.confirmed)}</b>.` : "None were confirmed yet."}</div><div class="rc-fun rc-in" style="--d:3">${[["Placed", num(T.placed)], ["Confirmed", num(T.confirmed)], ["Delivered", num(T.delivered)]].map((r, i) => `<div class="r"><span>${r[0]}</span><div class="tr"><i style="--i:${i};width:${Math.max(r[1] > 0 ? 3 : 0, pct(r[1], T.placed))}%"></i></div><b>${r[1]}</b></div>`).join("")}</div>` });
    if (num(T.delivered) >= 3) c.push({ th: "mist", dur: 6.5, key: "delivered", h: () => `<div class="rc-eye rc-in">Delivered</div><div class="rc-n rc-in" style="--d:1" data-count="${num(T.delivered)}">0</div><div class="rc-t rc-in" style="--d:2">orders reached the customer${num(T.delivered_value) > 0 && !D.hide ? `, worth <b>${fN(T.delivered_value)}</b>` : ""}.</div>${num(T.spend) > 0 && !D.hide ? `<div class="rc-kp rc-in" style="--d:3"><div><b>${fN(num(T.spend) / num(T.delivered))}</b><span>real cost per delivered order</span></div><div><b>${pct(T.delivered, T.placed)}%</b><span>of orders delivered</span></div></div>` : ""}` });
    if (D.top) {
      const cpp = num(D.top.spend) > 0 ? num(D.top.spend) / num(D.top.purchases) : null, nm = esc(D.top.label || "Campaign …" + String(D.top.ad_id).slice(-6)), sub = D.top.campaign ? `<div class="rc-t rc-in" style="--d:3;margin-top:6px;font-size:14px;opacity:.7;overflow-wrap:anywhere">${esc(D.top.campaign)}</div>` : "";
      const kp = (d) => `<div class="rc-kp rc-in" style="--d:${d};margin-top:14px"><div><b>${num(D.top.purchases)}</b><span>Meta purchases</span></div>${D.hide ? "" : `<div><b>${cpp == null ? "—" : fN(cpp)}</b><span>per purchase</span></div>`}</div>`;
      if (D.topImg) c.push({ th: "light", dur: 7.5, key: "ad", img: 1, h: () => `<div class="rc-hero"><div class="rc-blur blur" style="background-image:url('${esc(D.topImg)}')"></div></div><div class="rc-eye rc-in" style="position:relative;z-index:3;align-self:flex-start;color:#fff;background:rgba(11,18,32,.4);backdrop-filter:blur(8px);border-radius:99px;padding:6px 12px;margin:2px 0 16px">Best campaign of ${tail}</div><div class="rc-art">${pic(D.topImg, "", "width:100%;height:100%")}</div><div class="rc-sheet"><div class="rc-n s rc-in" style="--d:3;font-size:28px;letter-spacing:-.035em;overflow-wrap:anywhere">${nm}</div>${sub}${kp(4)}</div>` });
      else c.push({ th: "blue", dur: 7, key: "ad", h: () => `<div class="rc-eye rc-in" style="color:rgba(255,255,255,.8)">Best campaign of ${tail}</div><div class="rc-h rc-in" style="--d:1;font-size:34px">${nm}</div>${sub}<div class="rc-t rc-in" style="--d:2">brought you the most purchases on Meta.</div>${kp(3)}` });
    }
    if (D.bestAd) {
      const b = D.bestAd, bn = esc(nice0(b.label) || "Your best ad"), cpp = num(b.spend) > 0 ? num(b.spend) / num(b.purchases) : null;
      const meta = `${b.is_video ? "Video ad" : "Image ad"} · made ${esc(dlabel(String(b.created).slice(0, 10)))}`;
      const kp = (d) => `<div class="rc-kp rc-in" style="--d:${d};margin-top:14px"><div><b>${num(b.purchases)}</b><span>Meta purchases</span></div>${D.hide ? "" : `<div><b>${cpp == null ? "—" : fN(cpp)}</b><span>per purchase</span></div>`}</div>`;
      if (D.bestImg) c.push({ th: "light", dur: 7, key: "bestad", img: 1, h: () => `<div class="rc-hero"><div class="rc-blur blur" style="background-image:url('${esc(D.bestImg)}')"></div></div><div class="rc-eye rc-in" style="position:relative;z-index:3;align-self:flex-start;color:#fff;background:rgba(11,18,32,.4);backdrop-filter:blur(8px);border-radius:99px;padding:6px 12px;margin:2px 0 16px">Best ad of ${tail}</div><div class="rc-art">${pic(D.bestImg, "", "width:100%;height:100%")}</div><div class="rc-sheet"><div class="rc-n s rc-in" style="--d:3;font-size:26px;letter-spacing:-.035em;overflow-wrap:anywhere">${bn}</div><div class="rc-t rc-in" style="--d:3;margin-top:6px;font-size:14px;opacity:.7">${meta}</div>${kp(4)}</div>` });
      else c.push({ th: "ink", dur: 7, key: "bestad", h: () => `<div class="rc-eye rc-in">Best ad of ${tail}</div><div class="rc-h rc-in" style="--d:1;font-size:32px;overflow-wrap:anywhere">${bn}</div><div class="rc-t rc-in" style="--d:2">${meta}. It brought you the most purchases on Meta.</div>${kp(3)}` });
    }
    if (D.states.length && num(T.placed) >= 2) { const mx = num(D.states[0].placed); c.push({ th: "light", dur: 6.5, key: "state", h: () => `<div class="rc-eye rc-in">Best state</div><div class="rc-n m rc-in" style="--d:1;overflow-wrap:anywhere">${esc(D.states[0].state)}</div><div class="rc-t rc-in" style="--d:2"><b>${mx} of ${num(T.placed)}</b> orders came from there.</div><div class="rc-rank">${D.states.map((s, i) => `<div class="rc-rk"><em>${i + 1}</em><div class="b"><i style="--i:${i};width:${Math.max(8, pct(s.placed, mx))}%"></i><span>${esc(s.state)}</span></div><b class="v">${num(s.placed)}</b></div>`).join("")}</div>` }); }
    if (ST.maxP >= 2 && n >= 7) { const names = ST.bestDays.slice(0, 3).map((x) => dlabel(x.d)), sh = pct(ST.bestDays.slice(0, 3).reduce((t, x) => t + x.placed, 0), T.placed); c.push({ th: "ink", dur: 6.5, key: "busy", h: () => `<div class="rc-eye rc-in">Busiest ${ST.bestDays.length > 1 ? "days" : "day"}</div><div class="rc-h rc-in" style="--d:1">${esc(names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0])}</div><div class="rc-t rc-in" style="--d:2"><b>${ST.maxP} orders${ST.bestDays.length > 1 ? " each" : ""}</b>. That is ${sh}% of all your orders, in ${ST.bestDays.length > 1 ? ST.bestDays.length + " days" : "one day"}.</div>${n <= 31 ? calendar(D.days, "placed", ST.maxP) : ""}<div class="rc-chip rc-in" style="--d:4">${ic(ICON.check, 15)} Repeat what you ran on ${ST.bestDays.length > 1 ? "those days" : "that day"}</div>` }); }
    if (num(T.spend) > 0 && n >= 7 && n <= 31) { const st = styleOf(ST.active, n); c.push({ th: "mist", dur: 6.5, key: "style", h: () => `<div class="rc-eye rc-in">Your style</div><div class="rc-h rc-in" style="--d:1">${st.name}</div><div class="rc-t rc-in" style="--d:2">${st.line} Your ads ran on <b>${ST.active} of ${n} days</b>. Every blue day is a day you spent.</div>${calendar(D.days, "spend", null, 1)}<div class="rc-chip rc-in" style="--d:4">${ST.longest >= 2 ? `Longest pause: ${ST.longest} days` : "No pause longer than a day"}</div>` }); }
    // one thing to do next, the first rule that fires
    const goal = D.shared ? null : (() => {
      if (num(T.placed) >= 5 && ST.waiting / num(T.placed) >= 0.3) return { t: "Confirm orders faster.", s: `<b>${ST.waiting} of your ${num(T.placed)} orders</b> were never confirmed. That is ${pct(ST.waiting, T.placed)}%.`, st: ["Call every new order within an hour", "Orders confirmed in the first hour are the ones most likely to be delivered."], go: "orders", cta: "Open Orders", ico: ICON.phone };
      if (vis >= 50 && num(T.bot_visits) / vis >= 0.25) return { t: "Check your traffic.", s: `<b>${pct(T.bot_visits, vis)}% of visits</b> to your pages were bots.`, st: ["See where the fake visits come from", "Bots are hidden from your numbers, but they can still use up your ad budget."], go: "journeys", cta: "Open visitor journeys", ico: ICON.shield };
      const waste = D.ads.filter((a) => num(a.spend) >= 5000 && num(a.purchases) === 0).sort((a, b) => num(b.spend) - num(a.spend))[0];
      if (waste) return { t: "Look at one campaign.", s: `<b>${esc(waste.label || "A campaign")}</b> spent ${fN(waste.spend)} and Meta shows no purchase.`, st: ["Check it before you spend more", "Pause it or change the picture and the first line."], go: "campaigns", cta: "Open Campaigns", ico: ICON.pause };
      if (D.top) return { t: "Do more of what works.", s: `<b>${esc(D.top.label || "Your best campaign")}</b> brought the most purchases.`, st: ["Give your best campaign a little more budget", "Raise it in small steps and watch the cost per purchase."], go: "campaigns", cta: "Open Campaigns", ico: ICON.check };
      return null;
    })();
    if (goal) c.push({ th: "light", dur: 7, key: "goal", h: () => `<div class="rc-eye rc-in">One thing for ${esc(P.next)}</div><div class="rc-h rc-in" style="--d:1">${esc(goal.t)}</div><div class="rc-t rc-in" style="--d:2">${goal.s}</div><div class="rc-step rc-in" style="--d:3"><i>${ic(goal.ico, 16)}</i><div><b>${esc(goal.st[0])}</b><span>${esc(goal.st[1])}</span></div></div><button class="rc-btn rc-in" style="--d:4" data-go="${goal.go}">${esc(goal.cta)}</button>` });
    c.push({ th: "mist", dur: 90, last: 1, key: "share", h: () => (D.shared ? sharedEnd(D) : posterHtml(D)) });
    return c;
  }

  // tiles shared by the on-screen poster and the picture we share
  function tiles(D, hide) {
    const { T } = D, t = [];
    if (!hide && num(T.spend) > 0) t.push([fN(T.spend), "Ad spend"]);
    if (num(T.placed) > 0) t.push([String(num(T.placed)), "Orders"]);
    if (num(T.delivered) >= 3) t.push([String(num(T.delivered)), "Delivered"]); else if (num(T.confirmed) > 0) t.push([String(num(T.confirmed)), "Confirmed"]);
    if (D.X && D.X.from && D.X.from > D.P.from && D.X.lpv > 0) t.push([D.X.lpv.toLocaleString("en-NG"), "Page visits (Meta)"]);
    else if (num(T.real_visits) > 0) t.push([num(T.real_visits).toLocaleString("en-NG"), "Real visitors"]);
    if (D.states[0] && num(T.placed) >= 2) t.push([String(D.states[0].state), "Top state"]);
    return t.slice(0, 4);
  }
  let hideCash = true, statusDark = false;
  function posterHtml(D) {
    const P = D.P, ims = D.imgs.slice(0, 3), tl = tiles(D, hideCash);
    return `<div class="rc-poster">${brand(P.kind === "month" ? "Recap · " + P.name : P.kind === "year" ? "Recap · " + P.year : "Recap · Last 7 days")}${ims.length ? `<div class="rc-collage">${ims.map((u) => pic(u)).join("")}</div>` : ""}<div class="rc-kp rc-in" style="--d:2">${tl.map((x) => `<div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join("")}</div></div><div class="rc-seg rc-in" style="--d:3"><button data-cash="show" class="${hideCash ? "" : "on"}">Show cash</button><button data-cash="hide" class="${hideCash ? "on" : ""}">Hide cash</button></div><div class="rc-seg rc-in" style="--d:3;margin-top:8px"><button data-look="light" class="${statusDark ? "" : "on"}">Light picture</button><button data-look="dark" class="${statusDark ? "on" : ""}">Dark picture</button></div><button class="rc-btn rc-in" style="--d:4" id="rcLink">${ic(ICON.link, 17)} Share link</button><button class="rc-btn o rc-in" style="--d:5" id="rcShare">${ic(ICON.share, 17)} Share to Status</button><button class="rc-btn o rc-in" style="--d:6" id="rcAgain">Play again</button><div class="rc-t rc-in" style="--d:6;font-size:12px;text-align:center;opacity:.65;margin-top:8px">The link plays your whole recap and works for 30 days. ${hideCash ? "Cash is hidden." : "Cash is shown."}</div>`;
  }
  const loadImg = (u) => new Promise((res) => { if (!u) return res(null); const im = new Image(); im.crossOrigin = "anonymous"; im.referrerPolicy = "no-referrer"; im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
  // The picture for WhatsApp / Instagram Status: 9:16, light or dark, with the real share link printed on it (a Status can't carry a tappable link).
  // Key numbers sit in the middle so the top and bottom bars of the Status screen never cover them.
  async function statusBlob(D, hide, dark, url) {
    const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    const F = "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif", P = D.P, T = D.T;
    const C = dark ? { bg: "#0E1016", ink: "#FFFFFF", mut: "#A9B2C6", glass: "rgba(255,255,255,.07)", line: "rgba(255,255,255,.12)", acc: "#7DB4FF", chip: "rgba(125,180,255,.14)", barTx: "#0E1016" }
      : { bg: "#FFFFFF", ink: "#0B1220", mut: "#6B7385", glass: "rgba(255,255,255,.72)", line: "rgba(11,18,32,.08)", acc: "#1877F2", chip: "rgba(24,119,242,.14)", barTx: "#FFFFFF" };
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
    const wash = (cx, cy, rx, ry, hex, a) => { g.save(); g.translate(cx, cy); g.scale(rx / ry, 1); const gr = g.createRadialGradient(0, 0, 0, 0, 0, ry); gr.addColorStop(0, rgba(hex, a)); gr.addColorStop(0.7, rgba(hex, 0)); g.fillStyle = gr; g.fillRect(-ry * 3, -ry * 3, ry * 6, ry * 6); g.restore(); };
    const text = (s, x, y, size, wt, col, align, maxW) => { let sz = size; g.font = `${wt} ${sz}px ${F}`; if (maxW) while (sz > 18 && g.measureText(s).width > maxW) { sz -= 2; g.font = `${wt} ${sz}px ${F}`; } g.fillStyle = col; g.textAlign = align || "left"; g.textBaseline = "top"; g.fillText(s, x, y); return g.measureText(s).width; };
    const ell = (s, size, wt, maxW) => { g.font = `${wt} ${size}px ${F}`; let t = String(s); if (g.measureText(t).width <= maxW) return t; while (t.length > 1 && g.measureText(t + "…").width > maxW) t = t.slice(0, -1); return t.trim() + "…"; };
    const short = (l) => nice0(l).split(/\s*[|·]\s*/).slice(0, 2).join(" · ");
    try { g.letterSpacing = "0px"; } catch (e) {}
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    if (dark) { wash(86, 115, 800, 700, "#F6A27A", 0.4); wash(1080, 230, 860, 700, "#5AA2FF", 0.4); wash(540, 2016, 900, 600, "#8E6CFF", 0.33); }
    else { wash(0, 0, 900, 760, "#FFB8A0", 1); wash(777, -77, 960, 640, "#FFD76A", 1); wash(1166, 576, 680, 900, "#8CC2FF", 1); wash(1080, 1920, 800, 600, "#FFC38A", 1); wash(0, 1920, 700, 600, "#FFE1D1", 1); }
    // brand
    const logo = await loadImg(location.origin + "/images/brands/revora-logo-192.png");
    if (logo) { g.save(); rr(80, 180, 64, 64, 16); g.clip(); g.drawImage(logo, 80, 180, 64, 64); g.restore(); }
    text("Revora", 160, 184, 50, 700, C.ink); text("Recap", 1000, 192, 34, 600, C.mut, "right");
    // who + period
    const first = String(D.name || "").trim(), per = P.kind === "month" ? P.name : P.kind === "year" ? String(P.year) : "Last 7 days";
    if (first) text(first + "’s", 80, 290, 44, 600, C.mut, "left", 920);
    text(per, 76, 330, 164, 700, C.ink, "left", 930);
    // hero number: orders, else Meta page loads, else Meta purchases
    const placed = num(T.placed), lpv = num(D.X && D.X.lpv);
    const hero = placed > 0 ? { n: placed, l: placed === 1 ? "order" : "orders", s: num(T.confirmed) > 0 ? num(T.confirmed) + " confirmed" : "" }
      : lpv >= 20 ? { n: lpv, l: "page visits", s: "from your ads (Meta)" } : D.top && num(D.top.purchases) > 0 ? { n: num(D.top.purchases), l: "purchases", s: "on Meta" } : null;
    const pickUrl = D.bestImg || D.topImg || (D.imgs && D.imgs[0]) || "", pim = await loadImg(pickUrl);
    if (hero) {
      const ns = hero.n.toLocaleString("en-NG"); let fs = 280; g.font = `800 ${fs}px ${F}`; while (fs > 120 && g.measureText(ns).width > (pim ? 400 : 560)) { fs -= 10; g.font = `800 ${fs}px ${F}`; }
      const nw = text(ns, 80, 560 + (280 - fs) * 0.4, fs, 800, C.ink), tx = 80 + nw + 50, maxT = (pim ? 760 : 1000) - tx;
      text(hero.l, tx, 620, 52, 700, C.ink, "left", maxT); if (hero.s) text(hero.s, tx, 690, 40, 500, C.mut, "left", maxT);
    }
    if (pim) { g.save(); g.shadowColor = "rgba(11,18,32,.28)"; g.shadowBlur = 60; g.shadowOffsetY = 24; g.fillStyle = "#fff"; rr(790, 550, 210, 290, 40); g.fill(); g.restore(); g.save(); rr(790, 550, 210, 290, 40); g.clip(); const s = Math.max(210 / pim.width, 290 / pim.height), w = pim.width * s, h = pim.height * s; g.drawImage(pim, 790 + (210 - w) / 2, 550 + (290 - h) / 2, w, h); g.restore(); }
    // two boxes: best ad + best campaign, or (cash shown) ad spend + cost per purchase
    const boxes = [], cpp = D.top && num(D.top.spend) > 0 && num(D.top.purchases) > 0 ? num(D.top.spend) / num(D.top.purchases) : 0;
    if (!hide && num(T.spend) > 0) {
      boxes.push({ h: "Ad spend", big: fN(T.spend), nm: "on Meta ads", chip: "spent" });
      if (cpp) boxes.push({ h: "Best campaign", big: fN(cpp), nm: short(D.top.label) || "Your best campaign", chip: "per purchase" });
    } else {
      if (D.bestAd && num(D.bestAd.purchases) > 0) boxes.push({ h: "Best ad", big: String(num(D.bestAd.purchases)), nm: (D.bestAd.is_video ? "Video · " : "Image · ") + short(D.bestAd.label), chip: "purchases" });
      if (D.top && num(D.top.purchases) > 0) boxes.push({ h: "Best campaign", big: String(num(D.top.purchases)), nm: short(D.top.label) || "Your best campaign", chip: "purchases" });
    }
    let y = 900;
    if (boxes.length) {
      const bw = boxes.length === 1 ? 920 : 446, bh = 352;
      boxes.forEach((b, i) => {
        const bx = 80 + i * (bw + 28);
        g.fillStyle = C.glass; rr(bx, y, bw, bh, 44); g.fill(); g.lineWidth = 2; g.strokeStyle = C.line; rr(bx + 1, y + 1, bw - 2, bh - 2, 44); g.stroke();
        text(b.h, bx + 40, y + 36, 34, 600, C.mut, "left", bw - 80); text(b.big, bx + 36, y + 80, 120, 800, C.ink, "left", bw - 76);
        text(ell(b.nm, 30, 600, bw - 80), bx + 40, y + 220, 30, 600, C.ink, "left", bw - 80);
        g.font = `600 28px ${F}`; const cw = g.measureText(b.chip).width + 32; g.fillStyle = C.chip; rr(bx + 40, y + 276, cw, 46, 23); g.fill(); text(b.chip, bx + 56, y + 284, 28, 600, C.acc);
      });
      y += bh + 40;
    }
    // top states
    const st = (D.states || []).slice(0, 3);
    if (st.length && placed >= 2) {
      text("Top states", 80, y, 34, 600, C.mut); y += 60; const mx = Math.max(...st.map((s) => num(s.placed)), 1);
      st.forEach((s, i) => {
        text(String(i + 1), 80, y + 4, 36, 700, C.mut);
        g.fillStyle = C.glass; rr(144, y, 776, 54, 27); g.fill(); g.lineWidth = 2; g.strokeStyle = C.line; rr(145, y + 1, 774, 52, 26); g.stroke();
        const fw = Math.max(54, (776 * num(s.placed)) / mx), gr = g.createLinearGradient(144, 0, 144 + fw, 0); gr.addColorStop(0, C.acc); gr.addColorStop(1, dark ? "#B5D3FF" : "#6AA9F6"); g.fillStyle = gr; rr(144, y, fw, 54, 27); g.fill();
        text(ell(s.state, 30, 700, fw - 44), 166, y + 11, 30, 700, C.barTx); text(String(num(s.placed)), 1000, y + 2, 36, 700, C.ink, "right"); y += 68;
      });
    }
    // footer: brand and the real link, stacked so a long link can never run into the brand line
    const fy = Math.max(y + 40, 1584), shown = String(url || "").replace(/^https?:\/\//, "");
    text("Made with Revora", 80, fy, 32, 600, C.mut); if (shown) text(shown, 80, fy + 52, 42, 700, C.ink, "left", 920);
    return new Promise((res, rej) => { try { cv.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"); } catch (e) { rej(e); } });
  }

  // ── music: a calm original piano-and-pad loop made in the browser (no licence needed)
  let ac = null, master = null, mt = null, bar = 0, nextT = 0, musicOn = false;
  const CH = [[261.63, 329.63, 392, 493.88], [220, 261.63, 329.63, 392], [174.61, 261.63, 329.63, 440], [196, 246.94, 293.66, 392]], BT = 0.62;
  function pluck(f, t, gn) { [[1, 1], [2, 0.32], [3, 0.1]].forEach(([m, a]) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = "sine"; o.frequency.value = f * m; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(gn * a, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0006, t + 1.6); o.connect(v); v.connect(master); o.start(t); o.stop(t + 1.7); }); }
  function pad(fs, t, d) { fs.forEach((f) => { const o = ac.createOscillator(), v = ac.createGain(), fl = ac.createBiquadFilter(); o.type = "triangle"; o.frequency.value = f / 2; fl.type = "lowpass"; fl.frequency.value = 900; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(0.05, t + 0.8); v.gain.linearRampToValueAtTime(0, t + d); o.connect(fl); fl.connect(v); v.connect(master); o.start(t); o.stop(t + d + 0.1); }); }
  function sched() { while (nextT < ac.currentTime + 0.8) { const ch = CH[bar % 4], t = nextT; pad(ch, t, BT * 8 + 0.4); [0, 1, 2, 3, 2, 1, 3, 2].forEach((k, i) => pluck(ch[k] * (i % 4 === 0 ? 1 : 2), t + i * BT, i % 4 === 0 ? 0.09 : 0.05)); nextT += BT * 8; bar++; } }
  function musicStart() { try { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); master.gain.value = 0.55; const cm = ac.createDynamicsCompressor(); master.connect(cm); cm.connect(ac.destination); } ac.resume(); musicOn = true; nextT = ac.currentTime + 0.1; bar = 0; clearInterval(mt); mt = setInterval(sched, 200); } catch (e) { musicOn = false; } LS.set("rc_music", musicOn ? "1" : "0"); syncMusic(); }
  function musicStop(save) { musicOn = false; clearInterval(mt); try { if (ac) ac.suspend(); } catch (e) {} if (save !== false) LS.set("rc_music", "0"); syncMusic(); }
  function syncMusic() { const b = document.getElementById("rcMusic"); if (b) { b.setAttribute("aria-pressed", musicOn ? "true" : "false"); b.style.opacity = musicOn ? "1" : ".6"; b.title = musicOn ? "Music on" : "Music off"; } }

  // ── player
  let S = null; // { cards, cur, timer, paused, D }
  function close() {
    if (!S || S.shared) return;
    clearTimeout(S.timer); document.removeEventListener("keydown", onKey); musicStop(false);
    const ov = document.getElementById("rcOv"); if (ov) ov.remove();
    document.documentElement.style.overflow = S.prevOverflow || ""; S = null;
  }
  function onKey(e) { if (!S) return; if (e.key === "Escape") close(); else if (e.key === "ArrowRight") show(S.cur + 1); else if (e.key === "ArrowLeft") show(S.cur - 1); }
  function toast(t) { const e = document.getElementById("rcToast"); if (!e) return; e.textContent = t; e.classList.add("on"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("on"), 2200); }
  function count(el) { const to = +el.dataset.count, pre = el.dataset.pre || "", t0 = performance.now(), D = 1300, fin = () => (el.textContent = pre + Math.round(to).toLocaleString("en-NG")); if (matchMedia("(prefers-reduced-motion:reduce)").matches) return fin(); (function f(t) { const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3); el.textContent = pre + Math.round(to * e).toLocaleString("en-NG"); if (p < 1 && document.body.contains(el)) requestAnimationFrame(f); else fin(); })(t0); }
  function show(i) {
    if (!S) return; if (i >= S.cards.length) return; if (i < 0) i = 0;
    S.cur = i; const c = S.cards[i], stage = document.getElementById("rcStage"), host = document.getElementById("rcCard"), th = c.th;
    host.innerHTML = `<div class="rc-card" data-th="${th}"><div class="rc-glow"></div><div class="rc-head">${brand()}<div class="rc-ctl"><button type="button" id="rcMusic" aria-label="Music" aria-pressed="${musicOn}">${ic(ICON.music, 16)}</button><button type="button" id="rcX" aria-label="Close">${ic(ICON.x, 16)}</button></div></div><div class="rc-body" ${c.img ? 'style="padding-top:92px;justify-content:flex-start;overflow:hidden"' : ""}>${c.h()}</div><div class="rc-foot"><span>${i + 1} of ${S.cards.length}</span><span>Made with Revora</span></div></div>`;
    if (c.img) { const h = host.querySelector(".rc-head"); h.style.cssText += ";position:absolute;left:0;right:0;top:0"; h.querySelector(".rc-brand").style.color = "#fff"; h.querySelector(".rc-brand span").style.color = "rgba(255,255,255,.8)"; h.querySelectorAll("button").forEach((b) => (b.style.cssText += ";background:rgba(11,18,32,.35);color:#fff")); }
    stage.dataset.dark = th === "ink" || th === "blue" || c.img ? "1" : "0";
    host.querySelectorAll("[data-count]").forEach(count);
    const pg = document.getElementById("rcPg"); pg.style.setProperty("--dur", c.dur + "s");
    pg.innerHTML = S.cards.map((_, k) => `<u class="${k < i ? "d" : k === i ? (c.last ? "d" : "c") : ""}"><i></i></u>`).join("");
    clearTimeout(S.timer); S.timer = c.last ? null : setTimeout(() => { if (!S.paused) show(S.cur + 1); }, c.dur * 1000);
    S.started = performance.now(); S.dur = c.dur * 1000;
    syncMusic();
    document.getElementById("rcX").onclick = (e) => { e.stopPropagation(); close(); };
    document.getElementById("rcMusic").onclick = (e) => { e.stopPropagation(); musicOn ? musicStop() : musicStart(); };
    host.querySelectorAll("[data-go]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const t = b.dataset.go; close(); bvGoToTab(t); }));
    host.querySelectorAll("[data-href]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); location.href = b.dataset.href; }));
    const again = document.getElementById("rcAgain"); if (again) again.onclick = (e) => { e.stopPropagation(); show(0); };
    bindShare(host);
  }
  // A frozen copy of what the player holds, for the public link. With cash hidden, no money amounts leave the browser.
  function snapshot(D, hide) {
    const keep = (a) => (a ? { ad_id: a.ad_id, label: a.label, purchases: a.purchases, spend: hide ? 0 : a.spend, created: a.created, is_video: a.is_video } : null);
    const T = Object.assign({}, D.T);
    if (hide) { T.spend = num(T.spend) > 0 ? 1 : 0; T.placed_value = 0; T.delivered_value = 0; }
    return { v: 1, hide: !!hide, name: D.name || "", own: D.own, P: D.P, T, days: D.days.map((d) => ({ d: d.d, spend: hide ? (d.spend > 0 ? 1 : 0) : d.spend, placed: d.placed, delivered: d.delivered })), states: D.states, top: keep(D.top), topImg: D.topImg || "", bestAd: keep(D.bestAd), bestImg: D.bestImg || "", imgs: D.imgs || [], X: D.X, bySet: D.bySet };
  }
  // One link per recap and cash setting, so tapping Share link and Share to Status gives the same link (and uses one of the 20 daily links).
  async function linkFor(D) {
    const k = hideCash ? "h" : "s"; S.links = S.links || {};
    if (!S.links[k]) {
      const r = await supabaseClient.rpc("rv_recap_share_create", { p_snapshot: snapshot(D, hideCash), p_hide: hideCash });
      if (r.error || !r.data) throw new Error(r.error ? r.error.message : "no link");
      S.links[k] = location.origin + "/r/" + r.data;
    }
    return S.links[k];
  }
  function bindShare(host) {
    // the switches re-draw the card, so they are re-bound here every time
    host.querySelectorAll("[data-cash]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); hideCash = b.dataset.cash === "hide"; host.querySelector(".rc-body").innerHTML = posterHtml(S.D); bindShare(host); }));
    host.querySelectorAll("[data-look]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); statusDark = b.dataset.look === "dark"; host.querySelector(".rc-body").innerHTML = posterHtml(S.D); bindShare(host); }));
    const lk = host.querySelector("#rcLink"); if (lk) lk.onclick = async (e) => {
      e.stopPropagation(); const D = S && S.D; if (!D) return;
      const label = ic(ICON.link, 17) + " Share link"; lk.textContent = "Making your link…";
      try {
        const url = await linkFor(D); lk.innerHTML = label;
        try { if (navigator.share) { await navigator.share({ title: "My Revora recap", url }); return; } } catch (er) { if (er && er.name === "AbortError") return; }
        try { await navigator.clipboard.writeText(url); toast("Link copied. It works for 30 days."); } catch (er) { window.prompt("Copy your link", url); }
      } catch (er) { console.error("recap link", er); lk.innerHTML = label; toast("Could not make the link. Try again."); }
    };
    const sh = host.querySelector("#rcShare"); if (sh) sh.onclick = async (e) => {
      e.stopPropagation(); const D = S && S.D; if (!D) return;
      const label = ic(ICON.share, 17) + " Share to Status"; sh.textContent = "Preparing your picture…";
      let url = "", blob = null;
      try { url = await linkFor(D); } catch (er) { console.error("recap link", er); }
      if (!url) { sh.innerHTML = label; return toast("Could not make the link. Try again."); }
      try { blob = await statusBlob(D, hideCash, statusDark, url); } catch (er) { console.error("recap picture", er); }
      sh.innerHTML = label;
      if (!blob) return toast("Could not make the picture. Try again.");
      const file = new File([blob], "revora-recap.png", { type: "image/png" });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: url, title: "My Revora recap" }); return; } } catch (er) { if (er && er.name === "AbortError") return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "revora-recap.png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      try { await navigator.clipboard.writeText(url); toast("Picture saved and link copied. Post the picture, paste the link."); } catch (er) { toast("Picture saved to your device."); }
    };
  }
  function pauseNow() { if (!S || S.paused) return; S.paused = true; clearTimeout(S.timer); document.getElementById("rcStage").classList.add("paused"); S.left = Math.max(600, S.dur - (performance.now() - S.started)); }
  function resumeNow() { if (!S || !S.paused) return; S.paused = false; document.getElementById("rcStage").classList.remove("paused"); const c = S.cards[S.cur]; if (c && !c.last) { S.started = performance.now() - (S.dur - S.left); S.timer = setTimeout(() => show(S.cur + 1), S.left); } }

  // Last card of a shared recap: an invitation, not the share tools.
  const sharedEnd = (D) => `<div class="rc-eye rc-in">Made with Revora</div><div class="rc-h rc-in" style="--d:1">Your ads, orders and deliveries in one place.</div><div class="rc-t rc-in" style="--d:2">Revora shows sellers what their ad money really did, with real visitors and real orders.</div><button class="rc-btn rc-in" style="--d:3" data-href="/start">See your own recap</button><button class="rc-btn o rc-in" style="--d:4" id="rcAgain">Play again</button>`;
  function playShared(snap, opts) {
    const D = Object.assign({}, snap, { shared: true, hide: !!snap.hide, ads: [], imgs: snap.imgs || [], days: snap.days || [], states: snap.states || [], X: snap.X || { lpv: 0, clicks: 0, from: "" } });
    mount(D.P, true);
    S.D = D; S.cards = buildCards(D); const ld = document.getElementById("rcLoad"); if (ld) ld.remove();
    if (opts && opts.music) musicStart();
    show(0);
  }
  window.rcPlayShared = playShared;

  function mount(P, shared) {
    addCss(); if (S) close();
    const ov = document.createElement("div"); ov.id = "rcOv"; ov.className = "rc-ov" + (shared ? " rc-shared" : ""); ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Revora recap");
    ov.innerHTML = `<div class="rc-stage" id="rcStage"><div class="rc-pg" id="rcPg"></div><div id="rcCard"></div><div class="rc-zone l" id="rcZl"></div><div class="rc-zone r" id="rcZr"></div><div class="rc-toast" id="rcToast"></div><div class="rc-load" id="rcLoad"><div class="rc-spin"></div>Getting your ${P.kind === "month" ? esc(P.name) : "week"} ready</div></div>`;
    document.body.appendChild(ov);
    S = { shared: !!shared, cards: [], cur: 0, timer: null, paused: false, D: null, prevOverflow: document.documentElement.style.overflow }; document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    const stage = document.getElementById("rcStage");
    ov.addEventListener("pointerdown", (e) => { if (e.target === ov) return close(); });
    stage.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; pauseNow(); });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => stage.addEventListener(ev, resumeNow));
    document.getElementById("rcZl").onclick = () => show(S.cur - 1); document.getElementById("rcZr").onclick = () => show(S.cur + 1);
    const failed = (msg) => { const l = document.getElementById("rcLoad"); if (l) l.innerHTML = `<div style="text-align:center;padding:0 28px;line-height:1.5">${esc(msg)}</div><button class="rc-btn" style="width:auto;padding:0 22px;background:#fff;color:#0B1220" id="rcClose2">Close</button>`; const b = document.getElementById("rcClose2"); if (b) b.onclick = close; };
    return failed;
  }
  async function open(kind) {
    const P = kind === "week" ? weekPeriod() : kind === "year" ? yearPeriod() : monthPeriod();
    const failed = mount(P, false);
    try {
      const D = await loadData(P); if (!S) return;
      if (!hasAny(D.T)) return failed(`There are no numbers for ${P.kind === "month" ? P.name : P.kind === "year" ? "the year" : "the last 7 days"} yet. Your recap appears once ads, pages or orders have data.`);
      S.D = D; S.cards = buildCards(D); document.getElementById("rcLoad").remove();
      if (LS.get("rc_music") === "1") musicStart();
      show(0);
    } catch (e) { console.error("recap", e); if (S) failed("Could not load your recap. Check your connection and try again."); }
  }
  window.openRecap = open;
  window.rcClose = close;

  // ── Home banner: the first 10 days of a month it offers last month, on Mondays and Tuesdays it offers last week. Dismissed per period.
  async function homeBanner(root) {
    try {
      if (!root) return; const old = root.querySelector(".rc-bn"); const greet = root.querySelector(".hx-greet"); if (!greet || (window.myProfile && window.myProfile.role === "delivery_agent")) return;
      const t = day(0), dom = +t.slice(8, 10), dow = new Date(t + "T00:00:00Z").getUTCDay();
      const mo = +t.slice(5, 7), P = (mo === 12 && dom >= 20) || (mo === 1 && dom <= 15) ? yearPeriod() : dom <= 10 ? monthPeriod() : dow === 1 || dow === 2 ? weekPeriod() : null;
      if (!P) { if (old) old.remove(); return; }
      if (LS.get("rc_dismiss_" + P.key) === "1") { if (old) old.remove(); return; }
      if (old) return;
      const D = await loadData(P); if (!hasAny(D.T) || !root.contains(greet) || root.querySelector(".rc-bn")) return;
      addCss(); const n = buildCards(D).length;
      const el = document.createElement("div"); el.className = "rc-bn"; el.setAttribute("role", "button"); el.tabIndex = 0;
      el.innerHTML = `<div class="tx"><small>Recap</small><b>${P.kind === "month" ? "Your " + esc(P.name) + " recap is ready" : P.kind === "year" ? "Your " + esc(P.name) + " recap is ready" : "Your week in ads is ready"}</b><span>${n} cards, about ${Math.round(n * 4)} seconds</span></div><button type="button" class="go"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>Play</button><button type="button" class="x" aria-label="Dismiss"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
      el.onclick = () => open(P.kind);
      el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(P.kind); } };
      el.querySelector(".x").onclick = (e) => { e.stopPropagation(); LS.set("rc_dismiss_" + P.key, "1"); el.remove(); };
      greet.insertAdjacentElement("afterend", el);
    } catch (e) { /* the banner is a nice extra; Home must never break because of it */ }
  }
  window.rcHomeBanner = homeBanner;
  // A notification opened the app: "?open=recap:month|year" left a request in bvPendingRecap. Wait for the profile, then play it.
  (function () { let tries = 0; const iv = setInterval(() => { tries++; const k = window.bvPendingRecap; if (!k) { if (tries > 240) clearInterval(iv); return; } if (!window.myProfile || typeof supabaseClient === "undefined") return; clearInterval(iv); window.bvPendingRecap = null; open(k); }, 500); })();
})();
