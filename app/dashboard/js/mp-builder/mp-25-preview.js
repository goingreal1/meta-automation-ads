// Multi-platform builder, part 4: the right-hand panel. "Your launch" (each platform, its ad sets and daily budget) on every screen, and on the Ads screen
// a phone showing the ad the way it will look, with a tab for each platform.
(function () {
  const M = window.MPB, esc = M.esc;
  const sum = () => {
    const D = M.D, p = M.picked(); if (!p.length) return "";
    return `<section class="ttb-card" style="margin:0"><h3>Your launch</h3>${p.map((k) => { const t = M.totalBud(k); return `<div class="mp-sum">${M.logo(k, 22)}<span>${esc(M.P[k].name)}<br><small>${D.sets.length} ad set${D.sets.length === 1 ? "" : "s"}${D.vids.length ? " · " + D.vids.length + " ad" + (D.vids.length === 1 ? "" : "s") + " each" : ""}</small></span><b>${t ? esc(M.money(k, t)) : "—"}</b></div>`; }).join("")}</section><p class="ttb-note" style="margin-top:12px">Nothing is created until you press Launch.</p>`;
  };
  const phone = () => {
    const D = M.D, p = M.picked(), k = p.includes(D.tab) ? D.tab : p[0], v = D.vids[D.ai], cta = (M.CTAS.find((c) => c[0] === D.cta) || M.CTAS[0])[1];
    const text = v ? (k === "m" ? v.m.text : k === "t" ? v.t : "") : "", head = v ? (k === "m" ? v.m.head : k === "s" ? v.s : "") : "";
    const media = v ? `<video src="${esc(v.fileUrl || v.libUrl)}" muted loop playsinline autoplay></video>` : `<div class="ttb-ph-empty"><span>Your video shows here</span></div>`;
    const tabs = p.length > 1 ? `<div class="mp-tabs" style="justify-content:center">${p.map((x) => `<button type="button" class="mp-tab${x === k ? " on" : ""}" data-pick="tab" data-v="${x}">${M.logo(x, 18)} ${esc(M.P[x].name)}</button>`).join("")}</div>` : "";
    return tabs + `<div class="ttb-phone"><div class="ttb-screen">${media}<div class="ttb-ph-info"><small class="ttb-ph-ad">Sponsored</small><p>${text ? esc(text.slice(0, 140)) : k === "s" ? "" : "Your ad text shows here"}</p>${head ? `<b>${esc(head)}</b>` : ""}<span class="ttb-ph-cta">${esc(cta)}</span></div></div></div><p class="ttb-ph-note">Preview. Each platform may crop it slightly.</p>`;
  };
  M.sideHtml = () => (M.D.step === 2 && M.picked().length && M.D.vids.length ? phone() : sum());
  M.drawSide = () => { const el = document.getElementById("mpbSide"); if (el) el.innerHTML = M.sideHtml(); };
})();
