// Multi-platform builder, step 3: a daily budget for each platform, in that platform's own money. The minimum is checked here, before launch.
(function () {
  const M = window.MPB, esc = M.esc;
  const sums = () => { const t = {}; for (const k of M.picked()) { const c = M.cur(k) || "?"; t[c] = (t[c] || 0) + M.num(M.D.bud[k]); } return Object.entries(t); };
  const total = () => "Total per day: " + (sums().map(([c, v]) => c + " " + v.toLocaleString("en-US")).join(" + ") || "—");
  M.live = () => { const t = document.getElementById("mpbTotal"); if (t) t.textContent = total(); };
  M.steps[2] = {
    html() {
      const picked = M.picked(), cur = [...new Set(picked.map((k) => M.cur(k)))];
      const rows = picked.map((k) => { const min = M.P[k].min(M.cur(k)), v = M.num(M.D.bud[k]), ok = v >= min;
        return `<div class="mp-row"><span style="display:flex;gap:9px;align-items:center">${M.logo(k, 24)}<b>${esc(M.P[k].name)}</b></span><div class="ttb-f">${M.input("bud." + k, { mode: "numeric", ph: String(min) })}</div><span>${esc(M.cur(k))} / day</span><span class="${ok ? "mp-ok" : "mp-bad"}">${v ? (ok ? "✓ " : "") : ""}at least ${esc(M.cur(k))} ${min.toLocaleString("en-US")}</span></div>`; }).join("");
      const split = cur.length === 1 ? `<div class="mp-two" style="margin-top:10px">${M.field("Or split one total evenly", M.input("total", { mode: "numeric", ph: "e.g. 30,000" }), esc(cur[0]) + " per day, shared equally.")}<div style="align-self:end"><button type="button" class="ttb-btn" data-act="even">Split evenly</button></div></div>` : `<p class="ttb-note" style="margin-top:8px">These platforms use different money, so set each amount on its own.</p>`;
      return M.card("Daily budget", rows + split)
        + M.card("When it starts", M.tiles("startMode", [["now", "Launch now", "Live once each platform has reviewed it"], ["schedule", "Schedule", "Pick a date and time"], ["off", "Create switched off", "A draft, nothing spends"]], "three")
          + (M.D.startMode === "schedule" ? M.field("Start time", M.input("startAt", { type: "datetime-local" }), "At least 15 minutes from now. Your time.") : ""))
        + `<p class="ttb-note" id="mpbTotal">${total()}</p>`;
    },
    problem() {
      const D = M.D;
      for (const k of M.picked()) { const min = M.P[k].min(M.cur(k)); if (!(M.num(D.bud[k]) >= min)) return `${M.P[k].name}: the daily budget must be at least ${M.cur(k)} ${min.toLocaleString("en-US")}.`; }
      if (D.startMode === "schedule" && !(new Date(D.startAt).getTime() > Date.now() + 15 * 60000)) return "The start time must be at least 15 minutes from now.";
      return "";
    },
  };
  // "Split evenly": one total shared equally between the ticked platforms (only offered when they share one currency)
  M.splitEven = function () { const p = M.picked(), t = M.num(M.D.total); if (!p.length || !t) return; const each = Math.floor(t / p.length); for (const k of p) M.D.bud[k] = String(each); };
})();
