// Multi-platform builder, part 6: the window itself (header, steps on the left, form in the middle, summary or phone on the right, Back/Continue)
// and the listeners for everything the steps draw. Opened with MPB.open(); the "Where do you want to launch?" screen offers it.
(function () {
  const M = window.MPB, esc = M.esc;
  const ov = () => document.getElementById("mpbOverlay"), $ = (s) => ov() && ov().querySelector(s);

  M.open = async function () {
    ov()?.remove(); document.getElementById("bvObjectiveGateOverlay")?.remove();
    M.D = M.fresh(); M.loadDraft();
    const el = document.createElement("div"); el.id = "mpbOverlay"; el.className = "bv-overlay ttb-ov";
    el.innerHTML = `<div class="ttb-win"><div class="ttb-load">Loading your accounts…</div></div>`;
    document.body.appendChild(el); bind(el);
    M.products = null; M.loadProducts().then(() => { if (ov() && !M.D.done) { if (M.D.productId) M.setProduct(M.D.productId); if (M.D.step === 1) redrawMain(); } });
    try { await M.load(); } catch (_) { /* no accounts: step 1 says so */ }
    if (ov()) M.draw();
  };
  M.close = function () { for (const v of M.D.vids) if (v.file && v.fileUrl) URL.revokeObjectURL(v.fileUrl); ov()?.remove(); };

  const header = () => `<header class="ttb-h"><div class="ttb-ht"><span class="ttb-badge" style="background:#2563eb">+</span><h2>New campaign</h2></div><div class="ttb-acct">${M.picked().map((k) => M.logo(k, 20)).join(" ")}</div><button type="button" class="ttb-x" data-act="close" aria-label="Close">✕</button></header>`;
  const rail = () => `<div class="ttb-rail"><nav class="ttb-steps">${M.STEPS.map((s, i) => `<button type="button" class="ttb-step${i === M.D.step ? " on" : ""}${i < M.D.step ? " done" : ""}" ${i <= M.D.seen ? `data-go="${i}"` : "disabled"}><i>${i < M.D.step ? "✓" : i + 1}</i><span><b>${s[0]}</b><small>${s[1]}</small></span></button>`).join("")}</nav>
    ${M.picked().length ? `<div class="ttb-tree"><small>Launching on</small>${M.picked().map((k) => `<div class="ttb-tr"><span class="ttb-trn" style="display:flex;gap:8px;align-items:center">${M.logo(k, 20)} ${esc(M.P[k].name)}</span></div>`).join("")}</div>` : ""}</div>`;
  const foot = () => {
    const D = M.D, last = D.step === M.STEPS.length - 1;
    const left = D.error && !D.busy ? `<span class="ttb-err">${esc(D.error)}</span>` : `<span class="ttb-saved">${D.savedAt ? "Draft saved" : ""}</span>`;
    return `<footer class="ttb-ft">${left}<span class="sp"></span>${D.step ? `<button type="button" class="ttb-btn" data-act="back"${D.busy ? " disabled" : ""}>Back</button>` : ""}<button type="button" class="ttb-btn pri" data-act="next"${D.busy ? " disabled" : ""}>${D.busy ? "Launching…" : last ? M.launchWord() : "Continue"}</button></footer>`;
  };
  M.footHtml = foot;
  M.draw = function () {
    const w = $(".ttb-win"); if (!w) return;
    if (M.D.done) { w.innerHTML = header() + `<div class="ttb-body" style="display:flex;justify-content:center;overflow:auto;padding:40px 20px">${M.doneHtml()}</div>`; return; }
    w.innerHTML = header() + `<div class="ttb-body">${rail()}<main class="ttb-main" id="mpbMain">${M.steps[M.D.step].html()}</main><aside class="ttb-side" id="mpbSide">${M.sideHtml()}</aside></div>` + foot();
    if (M.afterDraw) M.afterDraw();
  };
  const redrawMain = () => { const m = $("#mpbMain"); if (m) { const y = m.scrollTop; m.innerHTML = M.steps[M.D.step].html(); m.scrollTop = y; } M.drawSide(); if (M.afterDraw) M.afterDraw(); };
  M.redraw = redrawMain;
  let saveT = null;
  const touch = () => { if (M.D.error) { M.D.error = ""; const f = $(".ttb-ft"); if (f) f.outerHTML = foot(); } M.drawSide(); if (M.live) M.live(); clearTimeout(saveT); saveT = setTimeout(() => { M.saveDraft(); const s = $(".ttb-saved"); if (s) s.textContent = "Draft saved"; }, 500); };
  M.go = function (i) { const D = M.D; D.step = Math.max(0, Math.min(M.STEPS.length - 1, i)); D.seen = Math.max(D.seen, D.step); D.error = ""; M.draw(); M.saveDraft(); };
  M.next = function () {
    const D = M.D, p = M.steps[D.step].problem();
    if (p) { D.error = p; const f = $(".ttb-ft"); if (f) f.outerHTML = foot(); return; }
    if (D.step < M.STEPS.length - 1) return M.go(D.step + 1);
    for (let i = 0; i < M.STEPS.length - 1; i++) { const q = M.steps[i].problem(); if (q) { M.go(i); D.error = q; M.draw(); return; } }
    M.launch();
  };
  M.afterPick = function (key) {
    const D = M.D;
    if (key.startsWith("acct.")) M.fix(key.slice(5));
    if (key === "productId") M.setProduct(D.productId);
    D.error = ""; redrawMain(); M.saveDraft(); const f = $(".ttb-ft"); if (f) f.outerHTML = foot(); const h = $(".ttb-h"); if (h) h.outerHTML = header();
  };
  function bind(el) {
    el.addEventListener("click", (e) => {
      const t = e.target, tick = t.closest("[data-tick]");
      if (tick && !t.closest("select")) { const k = tick.dataset.tick; M.D.plats[k] = !M.D.plats[k]; M.D.error = ""; M.draw(); M.saveDraft(); return; }
      const pick = t.closest("button[data-pick]"); if (pick) { M.put(pick.dataset.pick, pick.dataset.v); M.afterPick(pick.dataset.pick); return; }
      const go = t.closest("[data-go]"); if (go) return M.go(Number(go.dataset.go));
      const fn = t.closest("[data-fn]"); if (fn && M.fn[fn.dataset.fn]) { M.fn[fn.dataset.fn](fn.dataset); M.D.error = ""; redrawMain(); touch(); return; }
      const rm = t.closest("[data-rmv]"); if (rm) { M.removeVid(rm.dataset.rmv); redrawMain(); touch(); return; }
      const act = t.closest("[data-act]"); if (!act) return;
      const a = act.dataset.act;
      if (a === "close") return M.close();
      if (a === "back") return M.go(M.D.step - 1);
      if (a === "next") return M.next();
      if (a === "library") return M.openLibrary();
      if (a === "even") { M.splitEven(); redrawMain(); touch(); return; }
      if (a === "retry") return M.retry();
      if (a === "meta" || a === "snapb") { M.close(); return bvOpenObjectiveGateModal([a === "meta" ? "meta" : "snapchat"]); }
      if (a === "tt") { M.close(); return window.TTB && window.TTB.open(); }
    });
    el.addEventListener("input", (e) => { const k = e.target.dataset && e.target.dataset.set; if (!k) return; M.put(k, e.target.value); document.querySelectorAll('#mpbOverlay [data-cnt="' + k + '"]').forEach((c) => { c.textContent = e.target.value.length + " / " + c.dataset.max; }); touch(); });
    el.addEventListener("change", (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.set && /\.name$/.test(t.dataset.set)) { setTimeout(redrawMain, 0); return; }
      if (t.matches("select[data-pick]")) { M.put(t.dataset.pick, t.value); return M.afterPick(t.dataset.pick); }
      if (t.id === "mpbFile") { let err = ""; for (const f of t.files || []) err = M.addFile(f) || err; M.D.error = err; redrawMain(); const ft = $(".ttb-ft"); if (ft) ft.outerHTML = foot(); touch(); t.value = ""; }
    });
  }
})();
