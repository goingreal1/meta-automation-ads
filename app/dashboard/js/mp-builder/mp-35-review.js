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
    const R = M.D.done, bad = R.filter((r) => !r.ok), nb = bad.length, none = nb === R.length, art = window.RvArt;
    const pic = !art ? "" : none ? art.plug(250) : nb ? art.partial(250) : art.tick(250);
    const head = none ? "Nothing was launched" : nb ? (R.length - nb === 1 ? "One of " + R.length : (R.length - nb) + " of " + R.length) + " " + (R.length - nb === 1 ? "is" : "are") + " on the way" : "Everything is launched";
    const sub = none ? "No platform took the campaign. Nothing was created, so you can fix it and try again." : nb ? esc(R.filter((r) => r.ok).map((r) => M.P[r.k].name).join(" and ")) + " " + (R.length - nb === 1 ? "has" : "have") + " your campaign. " + esc(bad.map((r) => M.P[r.k].name).join(" and ")) + " needs a small fix." : "Your ads are with " + esc(R.map((r) => M.P[r.k].name).join(", ").replace(/, ([^,]*)$/, " and $1")) + ". Each platform reviews new ads before they run.";
    const rows = R.map((r) => `<div class="mp-res ${r.ok ? "ok" : "bad"}">${M.logo(r.k, 40)}<div><b>${esc(M.P[r.k].name)}</b><small>${r.ok ? esc(word[r.status] || "Created") + (r.status === "on" ? ". " + esc(M.P[r.k].name) + " reviews new ads before they start." : ".") : esc(r.error)}</small></div><span class="mp-pill ${r.ok ? "mp-g" : "mp-r"}">${r.ok ? "✓ " + (word[r.status] || "Created") : "Not launched"}</span></div>`).join("");
    const fix = nb ? "Fix " + (nb === 1 ? M.P[bad[0].k].name : "them") + " and try again" : "";
    return `<div class="ttb-done mp-done"><div class="mp-hero ${nb ? (none ? "red" : "blue") : "green"}">${pic}<h2>${head}</h2><p class="mp-sub">${sub}</p></div><div class="mp-rows">${rows}</div>
      ${nb ? `<p class="mp-safe"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L16 9.5"/></svg>A problem on one platform never stops the others. Nothing is left half-created.</p>` : ""}
      <div class="mp-btns">${nb ? `<button type="button" class="ttb-btn pri" data-act="retry">${esc(fix)}</button>` : ""}<button type="button" class="ttb-btn${nb ? "" : " pri"}" data-act="close">${nb ? "Close" : "Done"}</button></div></div>`;
  };
})();
