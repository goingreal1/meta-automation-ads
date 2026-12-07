// TikTok campaign builder, part 6 of 7: the window itself (header, steps on the left, form in the middle, phone on the right, Back/Continue),
// and the listeners for everything the steps draw. Opened with TTB.open(); the Where-to-launch screen calls it for TikTok.
(function () {
  const T = window.TTB, esc = T.esc;
  const ov = () => document.getElementById("ttbOverlay");
  const $ = (s) => ov() && ov().querySelector(s);

  T.open = async function () {
    ov()?.remove();
    document.getElementById("bvObjectiveGateOverlay")?.remove();
    T.D = T.fresh(); T.loadDraft();
    const el = document.createElement("div");
    el.id = "ttbOverlay"; el.className = "bv-overlay ttb-ov";
    el.innerHTML = `<div class="ttb-win"><div class="ttb-load">Loading your TikTok accounts…</div></div>`;
    document.body.appendChild(el);
    bind(el);
    T.products = null; T.loadProducts().then(() => { if (ov() && !T.D.done) { T.setProduct(T.D.productId); if (T.D.step === 0) redrawMain(); } });
    try { await T.load(); } catch (e) { T.rows = []; }
    if (!ov()) return;
    T.draw();
  };
  T.close = function () { for (const g of T.D.groups) for (const a of g.ads) if (a.file && a.fileUrl) URL.revokeObjectURL(a.fileUrl); ov()?.remove(); };

  const header = () => {
    const r = T.row(), many = T.rows.length > 1;
    const acct = many ? `<select data-pick="acct" aria-label="Ad account">${T.rows.map((x) => `<option value="${esc(x.a.id)}"${x.a.id === T.D.acct ? " selected" : ""}>${esc(x.a.name)} · ${esc(x.a.currency || "")}</option>`).join("")}</select>` : r ? `<span>${esc(r.a.name)} · ${esc(r.a.currency || "")}</span>` : "";
    return `<header class="ttb-h"><div class="ttb-ht"><span class="ttb-badge">${typeof window.bvLogo === "function" ? window.bvLogo("tt", 18) : "♪"}</span><h2>New TikTok campaign</h2></div><div class="ttb-acct">${acct}</div><button type="button" class="ttb-x" data-act="close" aria-label="Close">✕</button></header>`;
  };
  const stepper = () => `<nav class="ttb-steps">${T.STEPS.map((s, i) => `<button type="button" class="ttb-step${i === T.D.step ? " on" : ""}${i < T.D.step ? " done" : ""}" ${i <= T.D.seen ? `data-go="${i}"` : "disabled"}><i>${i < T.D.step ? "✓" : i + 1}</i><span><b>${s[0]}</b><small>${s[1]}</small></span></button>`).join("")}</nav>`;
  const foot = () => {
    const D = T.D, last = D.step === T.STEPS.length - 1;
    const left = D.error && !D.busy ? `<span class="ttb-err">${esc(D.error)}</span>` : `<span class="ttb-saved">${D.savedAt ? "Draft saved" : ""}</span>`;
    return `<footer class="ttb-ft">${left}<span class="sp"></span>${D.step ? `<button type="button" class="ttb-btn" data-act="back"${D.busy ? " disabled" : ""}>Back</button>` : ""}<button type="button" class="ttb-btn pri" data-act="next"${D.busy ? " disabled" : ""}>${D.busy ? "Launching…" : last ? T.launchWord() : "Continue"}</button></footer>`;
  };

  T.draw = function () {
    const w = $(".ttb-win"); if (!w) return;
    if (T.D.done) { w.innerHTML = T.doneHtml(); return; }
    w.innerHTML = header() + `<div class="ttb-body"><div class="ttb-rail">${stepper()}${T.treeHtml()}</div><main class="ttb-main" id="ttbMain">${T.barHtml()}${T.steps[T.D.step].html()}</main><aside class="ttb-side" id="ttbPreview">${T.previewHtml()}</aside></div>` + foot();
  };
  T.drawRail = () => { const r = $(".ttb-rail"); if (r) r.innerHTML = stepper() + T.treeHtml(); };
  const redrawMain = () => { const m = $("#ttbMain"); if (m) { const y = m.scrollTop; m.innerHTML = T.barHtml() + T.steps[T.D.step].html(); m.scrollTop = y; } T.drawPreview(); };
  let saveT = null;
  const touch = () => { if (T.D.error) { T.D.error = ""; const f = $(".ttb-ft"); if (f) f.outerHTML = foot(); } T.drawPreview(); clearTimeout(saveT); saveT = setTimeout(() => { T.saveDraft(); const s = $(".ttb-saved"); if (s) s.textContent = "Draft saved"; }, 500); };

  T.go = function (i) { const D = T.D; D.step = Math.max(0, Math.min(T.STEPS.length - 1, i)); D.seen = Math.max(D.seen, D.step); D.error = ""; T.draw(); T.saveDraft(); };
  T.next = function () {
    const D = T.D, p = T.steps[D.step].problem();
    if (p) { D.error = p; const f = $(".ttb-ft"); if (f) f.outerHTML = foot(); return; }
    if (D.step < T.STEPS.length - 1) return T.go(D.step + 1);
    for (let i = 0; i < 3; i++) { const q = T.steps[i].problem(); if (q) { D.error = q; T.go(i); D.error = q; T.draw(); return; } }
    T.launch();
  };

  function bind(el) {
    el.addEventListener("click", (e) => {
      const t = e.target;
      const pick = t.closest("button[data-pick]");
      if (pick) { T.put(pick.dataset.pick, pick.dataset.v); T.afterPick(pick.dataset.pick); return; }
      const go = t.closest("[data-go]"); if (go) { if (go.dataset.gi !== undefined) { T.D.gi = Number(go.dataset.gi); T.D.ai = Number(go.dataset.ai || 0); } return T.go(Number(go.dataset.go)); }
      const open = t.closest("[data-open]");
      if (open) { const [k, gi, ai] = open.dataset.open.split(":"); T.rail.open(k, +gi, +ai); T.draw(); T.saveDraft(); return; }
      const menu = t.closest("[data-menu]");
      if (menu) { T.D.menu = T.D.menu === menu.dataset.menu ? null : menu.dataset.menu; T.drawRail(); return; }
      const m = t.closest("[data-m]");
      if (m) { const [act, ...rest] = m.dataset.m.split(":"); const r = T.railAct(act, rest.join(":")); if (r === false || r === "stay") return; T.draw(); T.saveDraft(); if (T.D.focusName) { T.D.focusName = false; const f = $("[data-set=gname],[data-set=aname]"); if (f) { f.focus(); f.select(); } } return; }
      if (t.closest("[data-manyx]") || t.id === "ttbMany") { document.getElementById("ttbMany")?.remove(); return; }
      const go2 = t.closest("[data-manygo]");
      if (go2) { const [k, gi, ai] = go2.dataset.manygo.split(":"), n = Math.max(1, Math.min(10, +document.getElementById("ttbManyN").value || 1)); document.getElementById("ttbMany")?.remove(); T.rail.dup(k, +gi, +ai, n); T.draw(); T.saveDraft(); return; }
      if (T.D.menu && !t.closest(".ttb-menu")) { T.D.menu = null; T.drawRail(); }
      const act = t.closest("[data-act]"); if (!act) return;
      if (act.dataset.act === "close") return T.close();
      if (act.dataset.act === "back") return T.go(T.D.step - 1);
      if (act.dataset.act === "next") return T.next();
      if (act.dataset.act === "drop") { T.setFile(null); redrawMain(); touch(); }
      if (act.dataset.act === "library") T.openLibrary();
    });
    el.addEventListener("input", (e) => { const k = e.target.dataset && e.target.dataset.set; if (!k) return; T.put(k, e.target.value); if (k === "startAt") { const b = $("[data-act=next]"); if (b) b.textContent = T.launchWord(); const h = e.target.closest("label")?.querySelector("small"); if (h) h.textContent = e.target.value ? "Scheduled: it spends nothing until this time." : "Leave empty to start as soon as TikTok has reviewed the ads."; } if (k === "text") { const l = e.target.closest("label")?.querySelector("span"); if (l) l.textContent = `Ad text (${e.target.value.length} / 100)`; } touch(); });
    el.addEventListener("change", (e) => {
      const t = e.target;
      if (t.matches("select[data-pick]")) { T.put(t.dataset.pick, t.value); return T.afterPick(t.dataset.pick); }
      if (t.matches("input[data-set=gname],input[data-set=aname]")) return T.drawRail();
      if (t.matches("input[data-chk]")) { T.D[t.dataset.chk] = t.checked; touch(); const b = $("[data-act=next]"); if (b) b.textContent = T.launchWord(); if (T.D.paused) T.D.startAt = ""; redrawMain(); return; }
      if (t.id === "ttbFile") { const err = T.setFile(t.files && t.files[0]); T.D.error = err; redrawMain(); const f = $(".ttb-ft"); if (f) f.outerHTML = foot(); if (!err) touch(); }
    });
  }
  // after a choice: some choices change what else is valid
  T.afterPick = function (key) {
    const D = T.D;
    if (key === "acct") T.fixAccount();
    if (key === "goal") for (const g of D.groups) g.event = D.goal === "leads" ? "form" : "purchase";
    if (key === "productId") T.setProduct(D.productId);
    D.error = ""; redrawMain(); T.saveDraft();
    if (key === "acct") { const h = $(".ttb-h"); if (h) h.outerHTML = header(); }
    const f = $(".ttb-ft"); if (f) f.outerHTML = foot();
  };
  T.footHtml = foot;
})();
