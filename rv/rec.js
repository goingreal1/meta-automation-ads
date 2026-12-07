/* Revora session recorder. Works on pages built in Revora and on any other website:
     <script async src="https://revoracrm.online/rv/rec.js" data-project="rp_xxxxxxxxxxxxxx"></script>
   It records how the page is used (scrolling, taps, mouse, page changes) as a replay, never what is typed: every input is masked.
   Add class "rv-norec" (or data-rv-norec) to any element you never want recorded. Visitors who send "Do Not Track" are not recorded. */
(function (g) {
  "use strict";
  if (g.__rvRec) return; g.__rvRec = true;
  var SUPA = "https://oicqtpjjwmgsiluvkmpu.supabase.co";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pY3F0cGpqd21nc2lsdXZrbXB1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ5NDQyOTUsImV4cCI6MjExMDUyMDI5NX0.2Psx3_IHVSTL0wY0G6Y8M7IjNCtQi2RDKM0GG4WtMto";
  var THIS = document.currentScript, BASE = "https://revoracrm.online";
  try { if (THIS && THIS.src) BASE = THIS.src.replace(/\/rv\/rec\.js.*$/, ""); } catch (e) {}
  var PROJECT = (THIS && THIS.getAttribute("data-project")) || g.RV_PROJECT || "";
  if (navigator.doNotTrack === "1" || g.doNotTrack === "1") return;

  var STORE = null; try { STORE = g.sessionStorage; } catch (e) {}
  function sget(k) { try { return STORE && STORE.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { STORE && STORE.setItem(k, v); } catch (e) {} }
  function uuid() { if (g.crypto && crypto.randomUUID) return crypto.randomUUID(); return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); }); }
  function cookie(n) { var m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; }
  var params = new URLSearchParams(g.location.search);
  ["fbclid", "ad_id", "mas", "mcm", "mpl", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) { var v = params.get(k); if (v) sset("rv_" + k, v); });
  function attr(k) { return params.get(k) || sget("rv_" + k) || ""; }
  var VID = null;
  function visitorId() { if (VID) return VID; try { VID = g.localStorage.getItem("rv_vid"); if (!VID) { VID = uuid(); g.localStorage.setItem("rv_vid", VID); } } catch (e) { VID = VID || uuid(); } return VID; }

  // Which visit is this? On pages built in Revora the page's own tracker already counts the visit; on any other site this script does it.
  var revoraSite = g.RV_REC && g.RV_REC.site ? g.RV_REC : null;
  var KEY = (g.RVSessionKey && g.RVSessionKey()) || sget("rv_sk");
  if (!KEY) { KEY = uuid(); sset("rv_sk", KEY); }
  if (!revoraSite && !PROJECT) return;

  var S = { dur: 0, scroll: 0, clicks: 0, cta: 0, form: false };
  function scrollPct() { var d = document.documentElement, h = Math.max(d.scrollHeight, document.body ? document.body.scrollHeight : 0) - g.innerHeight; return h > 0 ? Math.min(100, Math.round((g.scrollY || d.scrollTop || 0) / h * 100)) : 100; }
  function post(body, keepalive) {
    return fetch(SUPA + "/functions/v1/ads-manager", { method: "POST", keepalive: !!keepalive, headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON }, body: JSON.stringify(body) });
  }
  function rpc(p, keepalive) {
    return fetch(SUPA + "/rest/v1/rpc/rv_session", { method: "POST", keepalive: !!keepalive, headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON }, body: JSON.stringify({ p: p }) }).catch(function () {});
  }
  function pingPayload() {
    var ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; if (ref === g.location.hostname) ref = ""; } catch (e) {}
    var ua = navigator.userAgent || "", dev = /ipad|tablet/i.test(ua) ? "tablet" : /mobi|android|iphone/i.test(ua) ? "mobile" : "desktop";
    return { project: PROJECT, host: g.location.hostname, key: KEY, vid: visitorId(), page: (g.location.pathname || "/").slice(0, 80), fbclid: attr("fbclid"), fbc: cookie("_fbc"), fbp: cookie("_fbp"),
      ad: attr("ad_id"), adset: attr("mas"), camp: attr("mcm"), pl: attr("mpl"), us: attr("utm_source"), um: attr("utm_medium"), uc: attr("utm_campaign"), ut: attr("utm_content"), uterm: attr("utm_term"),
      ref: ref, path: g.location.pathname, dev: dev, vp: g.innerWidth + "x" + g.innerHeight, dur: S.dur, scroll: S.scroll, clicks: S.clicks, cta: S.cta, form: S.form };
  }
  // Project mode (any other website): count the visit here.
  if (!revoraSite) {
    S.scroll = scrollPct();
    g.addEventListener("scroll", function () { var v = scrollPct(); if (v > S.scroll) S.scroll = v; }, { passive: true });
    document.addEventListener("click", function (e) {
      S.clicks++;
      var t = e.target && e.target.closest ? e.target.closest("a,button,[role=button],input[type=submit]") : null;
      if (t && /order|buy|shop|get |checkout|whatsapp|submit|add to|pay|start|call|claim|yes/i.test((t.innerText || t.value || "") + " " + (t.getAttribute("href") || ""))) S.cta++;
    }, true);
    document.addEventListener("focusin", function (e) { if (e.target && /^(input|select|textarea)$/i.test(e.target.tagName)) S.form = true; }, true);
    setInterval(function () { if (document.visibilityState === "visible") S.dur++; }, 1000);
    var ping = function (k) { rpc(pingPayload(), k); };
    setInterval(function () { if (document.visibilityState === "visible") ping(false); }, 15000);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") ping(true); });
    g.addEventListener("pagehide", function () { ping(true); });
    ping(false);
  }


  // ── Page behaviour: which blocks were seen and for how long, what was tapped, how a video was watched, and how fast the first screen showed.
  // It never reads what is typed. Sent to rv_session_extra, separate from the visit counter above.
  var X = { blocks: [], taps: {}, video: null, lcp: 0, dirty: false, tick: 0 }, XEL = [], XVIS = {};
  function xnorm(t) { return String(t || "").replace(/\s+/g, " ").trim().slice(0, 40); }
  function xName(el, i) {
    var n = el.getAttribute && (el.getAttribute("data-rv-name") || el.getAttribute("aria-label")); if (n) return xnorm(n);
    var h = el.querySelector && el.querySelector("h1,h2,h3"); if (h && xnorm(h.textContent)) return xnorm(h.textContent);
    if (el.id) return xnorm(el.id.replace(/[-_]+/g, " "));
    var tag = (el.tagName || "").toLowerCase(); return tag === "header" ? "Header" : tag === "footer" ? "Footer" : "Section " + (i + 1);
  }
  function xFind() {
    var all = [].slice.call(document.querySelectorAll("body section, body header, body footer, body [data-rv-name]"));
    var keep = all.filter(function (el) {
      for (var p = el.parentElement; p; p = p.parentElement) if (all.indexOf(p) > -1) return false;
      return el.getBoundingClientRect().height > 60;
    });
    if (keep.length < 2 && document.body) keep = [].slice.call(document.body.children).filter(function (e) { return !/^(script|style|link|noscript|iframe)$/i.test(e.tagName) && e.getBoundingClientRect().height > 120 && !(e.id && /^rv/i.test(e.id) && e.getBoundingClientRect().height < 200); });
    return keep.slice(0, 30);
  }
  function xInit() {
    if (X.blocks.length) return;
    var list = xFind(); if (list.length < 1) return;
    list.forEach(function (el, i) { X.blocks.push({ i: i, n: xName(el, i), s: 0, v: 0 }); XEL.push(el); });
    X.dirty = true;
    if (!("IntersectionObserver" in g)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var i = XEL.indexOf(e.target); if (i < 0) return;
        var big = e.boundingClientRect.height > g.innerHeight * 1.2;
        XVIS[i] = e.intersectionRatio >= (big ? 0.25 : 0.5) || e.intersectionRect.height >= g.innerHeight * 0.4;
        if (XVIS[i] && !X.blocks[i].v) { X.blocks[i].v = 1; X.dirty = true; }
      });
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    XEL.forEach(function (el) { io.observe(el); });
    setInterval(function () { if (document.visibilityState !== "visible") return; for (var k in XVIS) if (XVIS[k]) { X.blocks[k].s++; X.dirty = true; } }, 1000);
  }
  setTimeout(xInit, 1500); setTimeout(xInit, 4500);
  function xTapLabel(t) {
    if (!t) return ""; var tag = t.tagName.toLowerCase(), href = t.getAttribute("href") || "";
    if (/wa\.me|whatsapp/i.test(href)) return "WhatsApp button"; if (/^tel:/i.test(href)) return "Call button";
    var txt = xnorm(t.innerText || t.value || t.getAttribute("aria-label") || t.getAttribute("alt") || "");
    if (tag === "img") return txt ? "Picture: " + txt : "Picture"; if (tag === "video") return "Video";
    return txt || (tag === "a" ? "Link" : "Button");
  }
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("a,button,[role=button],input[type=submit],img,video,summary,label") : null, l = xTapLabel(t);
    if (!l) return; if (!(l in X.taps) && Object.keys(X.taps).length >= 40) return;
    X.taps[l] = (X.taps[l] || 0) + 1; X.dirty = true;
  }, true);
  var XV = {}; function xVid() { return X.video || (X.video = { plays: 0, watched: 0, max: 0, len: 0, ended: 0 }); }
  document.addEventListener("play", function (e) { var v = e.target; if (!v || v.tagName !== "VIDEO") return; var d = xVid(); d.plays++; d.len = Math.max(d.len, Math.round(v.duration || 0)); X.dirty = true; }, true);
  document.addEventListener("timeupdate", function (e) {
    var v = e.target; if (!v || v.tagName !== "VIDEO" || v.paused) return;
    var d = xVid(), id = v.currentSrc || "v", last = XV[id] || 0, cur = v.currentTime || 0;
    if (cur > last && cur - last < 2) d.watched += cur - last; XV[id] = cur; d.max = Math.max(d.max, Math.round(cur)); X.dirty = true;
  }, true);
  document.addEventListener("ended", function (e) { if (e.target && e.target.tagName === "VIDEO") { xVid().ended++; X.dirty = true; } }, true);
  try { new PerformanceObserver(function (l) { var es = l.getEntries(); if (es.length) { X.lcp = Math.round(es[es.length - 1].startTime); X.dirty = true; } }).observe({ type: "largest-contentful-paint", buffered: true }); } catch (e) {}
  function xSend(keep) {
    X.tick++; if (!X.dirty && X.tick % 4 !== 0) return; if (!X.blocks.length && !Object.keys(X.taps).length && !X.video && !X.lcp) return; X.dirty = false;
    var vd = X.video, body = { site: revoraSite ? revoraSite.site : "", project: PROJECT, host: g.location.hostname, key: KEY,
      blocks: X.blocks.map(function (b) { return { i: b.i, n: b.n, s: b.s, v: b.v }; }), taps: X.taps,
      video: vd ? { plays: vd.plays, watched: Math.round(vd.watched), max: vd.max, len: vd.len, ended: vd.ended } : null, lcp: X.lcp };
    fetch(SUPA + "/rest/v1/rpc/rv_session_extra", { method: "POST", keepalive: !!keep, headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON }, body: JSON.stringify({ p: body }) }).catch(function () {});
  }
  setInterval(function () { if (document.visibilityState === "visible") xSend(false); }, 15000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") xSend(true); });
  g.addEventListener("pagehide", function () { xSend(true); });

  // The replay itself.
  var GEO = null;
  try { fetch(BASE + "/api/geo").then(function (r) { return r.json(); }).then(function (j) { GEO = j; }).catch(function () {}); } catch (e) {}
  // Chunk numbers and the start time belong to ONE visit: a new visit in the same tab starts again from 0.
  var storedKey = sget("rv_rec_key");
  if (storedKey !== KEY) { sset("rv_rec_key", KEY); sset("rv_rec_seq", "0"); sset("rv_rec_t0", String(Date.now())); }
  var buf = [], seq = parseInt(sget("rv_rec_seq") || "0", 10) || 0, stopped = false, t0 = parseInt(sget("rv_rec_t0") || "0", 10) || Date.now(), bytes = 0, stopFn = null;
  if (!sget("rv_rec_t0")) sset("rv_rec_t0", String(t0));
  function nextSeq() { var n = seq++; sset("rv_rec_seq", String(seq)); return n; }
  // One chunk is sent at a time. If the server says the visit is not registered yet (202 waiting), the SAME chunk is tried again shortly:
  // the first chunk holds the picture of the page, and without it the replay is blank.
  var pending = null, tries = 0, fastUntil = 0, lastFlush = 0;
  function send(final) {
    if (final && buf.length) { // leaving the page: send what is left right now, whatever is still in flight
      var ev = buf; buf = [];
      post({ action: "rec_ingest", site: revoraSite ? revoraSite.site : "", project: PROJECT, key: KEY, seq: nextSeq(), host: g.location.hostname, events: ev, final: true, geo: GEO }, true).catch(function () {});
      return;
    }
    if (pending || !buf.length) return;
    pending = { seq: nextSeq(), events: buf }; buf = []; tries = 0; attempt(!!final);
  }
  function attempt(final) {
    var body = { action: "rec_ingest", site: revoraSite ? revoraSite.site : "", project: PROJECT, key: KEY, seq: pending.seq, host: g.location.hostname, events: pending.events, final: final, geo: GEO };
    post(body, final).then(function (r) {
      if (r.status === 202 || r.status >= 500) { if (++tries < 8) return setTimeout(function () { attempt(final); }, 1500 * tries); pending = null; return; }
      if (r.status >= 400) { pending = null; stopRec(); return; }
      // The server says when someone is watching this visit live: then send small batches every second (otherwise every 4 seconds).
      try { r.clone().json().then(function (j) { if (j && j.watch) fastUntil = Date.now() + 30000; }).catch(function () {}); } catch (e) {}
      pending = null; if (buf.length) send(false);
    }).catch(function () { if (++tries < 4) setTimeout(function () { attempt(final); }, 2000 * tries); else pending = null; });
  }
  function flush(final) { send(final); }
  function stopRec() { stopped = true; try { stopFn && stopFn(); } catch (e) {} }
  function start() {
    if (!g.rrweb || !g.rrweb.record) return;
    stopFn = g.rrweb.record({
      emit: function (ev) {
        if (stopped) return;
        buf.push(ev); bytes += 200;
        if (Date.now() - t0 > 15 * 60 * 1000) { flush(true); stopRec(); return; }
        if (buf.length >= 300) flush(false);
      },
      maskAllInputs: true, maskInputOptions: { password: true },
      blockClass: "rv-norec", blockSelector: "[data-rv-norec],.rv-norec",
      recordCanvas: false, collectFonts: false, inlineImages: false, inlineStylesheet: true,
      sampling: { scroll: 150, mousemove: 60, input: "last" },
      checkoutEveryNms: 120000
    });
    setInterval(function () { if (stopped) return; var now = Date.now(); if (now < fastUntil || now - lastFlush >= 4000) { lastFlush = now; flush(false); } }, 1000);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flush(true); });
    g.addEventListener("pagehide", function () { flush(true); });
  }
  var s = document.createElement("script"); s.src = BASE + "/rv/rrweb-record.min.js"; s.async = true; s.onload = start; document.head.appendChild(s);
  g.RVRec = { stop: stopRec, session: function () { return KEY; } };
})(window);
