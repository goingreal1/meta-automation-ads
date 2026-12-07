// Multi-platform builder, step 5: "Platform settings". Optional. Each platform keeps its own extras here so none is limited by the shared brief;
// every section is closed unless it needs a look, and nothing here changes another platform. A platform plug-in supplies its own settings().
(function () {
  const M = window.MPB, esc = M.esc;
  M.steps[4] = {
    html() {
      const p = M.picked(); if (!p.length) return M.card("Platform settings", "<p class=\"ttb-note\">Pick a platform first.</p>");
      const k = p.includes(M.D.tab) ? M.D.tab : p[0], P = M.P[k];
      const tabs = `<div class="mp-tabs">${p.map((x) => `<button type="button" class="mp-tab${x === k ? " on" : ""}" data-pick="tab" data-v="${x}">${M.logo(x, 20)} ${esc(M.P[x].name)}</button>`).join("")}</div>`;
      return tabs + `<p class="ttb-note" style="margin:0 0 12px">Special settings for ${esc(P.name)} only. Leave them as they are to use the shared goal, audience and budget. Nothing here changes the other platforms.</p>` + P.settings();
    },
    problem() { return ""; },
  };
})();
