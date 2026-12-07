// Multi-platform builder, step 6: one line per platform (budget, who sees it, when it starts), then Launch. After launching it shows the result of each
// platform on its own: one failing never stops the others, and "Try again" only repeats the ones that failed.
(function () {
  const M = window.MPB, esc = M.esc;
  const when = () => { const D = M.D; return D.startMode === "off" ? "Created switched off" : D.startMode === "schedule" ? "Scheduled" : "Live after review"; };
  const age = () => { const D = M.D; return D.ageFrom + (D.ageTo === "65" ? "+" : " to " + D.ageTo); };
  M.launchWord = () => { const n = M.picked().length, D = M.D; return D.startMode === "off" ? "Create switched off" : D.startMode === "schedule" ? "Schedule" : "Launch on " + n + " platform" + (n === 1 ? "" : "s"); };
  M.steps[5] = {
    html() {
      const D = M.D, c = (M.COUNTRIES.find((x) => x[0] === D.country) || [])[1] || D.country, g = (M.GENDERS.find((x) => x[0] === D.gender) || [])[1];
      const rows = M.picked().map((k) => `<div class="mp-sum">${M.logo(k, 26)}<span><b>${esc(M.P[k].name)}</b> · ${esc((M.row(k) || { a: {} }).a.name || "")}<br><small>${esc(M.goal()[1])} · ${esc(c)} · ${esc(age())} · ${esc(g)} · ${D.vids.length} ad${D.vids.length === 1 ? "" : "s"}</small></span><b>${esc(M.money(k, D.bud[k]))}</b><span class="mp-when">${when()}</span><button type="button" class="ttb-link" data-go="2">Edit</button></div>`).join("");
      return M.card("Review", rows + `<p class="ttb-note" style="margin-top:8px">Campaign: ${esc(M.campaignName())}. Budgets are per day.</p>`) + (D.error ? M.warn(esc(D.error)) : "");
    },
    problem() { for (let i = 0; i < 4; i++) { const q = M.steps[i].problem(); if (q) return q; } return ""; },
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
