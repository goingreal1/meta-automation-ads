// Multi-platform builder, screen 4: one line per platform (budget, ad sets, ads, when it starts), the ad sets, then Launch. After launching it shows the result of
// each platform on its own: one failing never stops the others, and "Fix and try again" only repeats the ones that failed.
(function () {
  const M = window.MPB, esc = M.esc;
  const when = () => { const D = M.D; return D.startMode === "off" ? "Created switched off" : D.startMode === "schedule" ? "Scheduled" : "Live after review"; };
  const ageOf = (c, k) => (k === "t" ? (c.age.t.length === 5 ? "all ages" : c.age.t.map((b) => (M.BANDS.find((x) => x[0] === b) || [])[1]).join(", ")) : c.age[k][0] + " to " + c.age[k][1]);
  M.launchWord = () => { const n = M.picked().length, D = M.D; return D.startMode === "off" ? "Create switched off" : D.startMode === "schedule" ? "Schedule" : "Launch on " + n + " platform" + (n === 1 ? "" : "s"); };
  M.totalBud = (k) => M.D.sets.reduce((n, c) => n + M.num(c.bud[k]), 0);
  M.steps[3] = {
    html() {
      const D = M.D, p = M.picked(), ns = D.sets.length, na = D.vids.length;
      const rows = p.map((k) => `<div class="mp-sum">${M.logo(k, 26)}<span><b>${esc(M.P[k].name)}</b> · ${esc((M.row(k) || { a: {} }).a.name || "")}<br><small>${ns} ${k === "m" ? "ad set" : k === "t" ? "ad group" : "ad squad"}${ns === 1 ? "" : "s"} · ${na} ad${na === 1 ? "" : "s"} each</small></span><b>${esc(M.money(k, M.totalBud(k)))} / day</b><span class="mp-when">${when()}</span></div>`).join("");
      const sets = D.sets.map((c, i) => `<div class="mp-rs"><b>${esc(M.setName(c, i))}</b> <small>${esc((M.COUNTRIES.find((x) => x[0] === c.country) || [])[1] || c.country)} · ${esc((M.GENDERS.find((x) => x[0] === c.gender) || [])[1])}${p.includes("m") ? " · Meta placements " + (c.pm === "manual" ? c.pl.length + " chosen" : "automatic") : ""}</small><div class="mp-rsa">${p.map((k) => `<span>${M.logo(k, 16)} ${esc(ageOf(c, k))} · ${esc(M.money(k, c.bud[k]))}</span>`).join("")}</div></div>`).join("");
      return M.card("Review", rows + `<p class="ttb-note" style="margin-top:8px">Campaign: ${esc(M.campaignName())} · ${esc(M.goal()[1])}. Creates 1 campaign, ${ns} ad set${ns === 1 ? "" : "s"} and ${na} ad${na === 1 ? "" : "s"} on every ticked platform. Budgets are per day.</p>`)
        + M.card("Ad sets", sets) + (D.error ? M.warn(esc(D.error)) : "");
    },
    problem() { for (let i = 0; i < 3; i++) { const q = M.steps[i].problem(); if (q) return q; } return ""; },
  };
  const word = { on: "Launched", scheduled: "Scheduled", off: "Created switched off" };
  M.doneHtml = function () {
    const R = M.D.done, bad = R.filter((r) => !r.ok).length;
    const rows = R.map((r) => `<div class="mp-res">${M.logo(r.k, 36)}<div><b>${esc(M.P[r.k].name)}</b><br><small>${r.ok ? esc(word[r.status] || "Created") + (r.status === "on" ? ". " + esc(M.P[r.k].name) + " reviews new ads before they start." : ".") : esc(r.error)}</small></div><span class="mp-pill ${r.ok ? "mp-g" : "mp-r"}">${r.ok ? word[r.status] || "Created" : "Not launched"}</span></div>`).join("");
    return `<div class="ttb-done" style="max-width:640px;text-align:left"><h2 style="text-align:center">${bad ? (bad === R.length ? "Nothing was launched" : "Launched, with a problem") : "All launched"}</h2>${rows}
      <p class="ttb-note" style="margin-top:12px">A problem on one platform never stops the others. Nothing is left half-created.</p>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:14px">${bad ? `<button type="button" class="ttb-btn pri" data-act="retry">Fix and try again</button>` : ""}<button type="button" class="ttb-btn${bad ? "" : " pri"}" data-act="close">${bad ? "Close" : "Done"}</button></div></div>`;
  };
})();
