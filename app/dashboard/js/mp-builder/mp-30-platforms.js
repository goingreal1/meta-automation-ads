// Multi-platform builder, step 1: where to run. Tick any one, two or all three. Each shows its ad account. Meta still opens its own builder.
(function () {
  const M = window.MPB, esc = M.esc;
  const SUB = { m: "Facebook and Instagram", t: "TikTok For You feed", s: "Snapchat Ads" };
  const card = (k) => {
    const P = M.P[k], on = P && M.D.plats[k], rows = M.rows[k] || [];
    if (k === "m") return `<div class="mp-pc"><span class="mp-tick"></span>${M.logo("m", 40)}<h4>Meta</h4><p>${SUB.m}</p><div class="mp-acct">Meta has its own full builder for now.<button type="button" class="ttb-btn" data-act="meta" style="margin-top:8px">Open the Meta builder</button></div></div>`;
    if (!rows.length) return `<div class="mp-pc off"><span class="mp-tick"></span>${M.logo(k, 40)}<h4>${esc(P.name)}</h4><p>${SUB[k]}</p><div class="mp-acct">Not connected. Connect it in Settings, then Ad accounts.</div></div>`;
    const sel = rows.length > 1 ? `<select data-pick="acct.${k}">${rows.map((r) => `<option value="${esc(r.a.id)}"${r.a.id === M.D.acct[k] ? " selected" : ""}>${esc(r.a.name)} · ${esc(r.a.currency || "")}</option>`).join("")}</select>` : `<div>${esc(rows[0].a.name)} · ${esc(rows[0].a.currency || "")}</div>`;
    return `<div class="mp-pc${on ? " on" : ""}" data-tick="${k}"><span class="mp-tick">${on ? "✓" : ""}</span>${M.logo(k, 40)}<h4>${esc(P.name)}</h4><p>${SUB[k]}</p><div class="mp-acct">Ad account${sel}</div></div>`;
  };
  M.steps = M.steps || [];
  M.steps[0] = {
    html() { const n = M.picked().length; return M.card("Where do you want to run this?", `<div class="mp-3">${M.ORDER.map(card).join("")}</div><p class="ttb-note" style="margin-top:14px">Pick any one, any two or all three. The same goal, audience and videos are used on each. ${n ? n + " selected." : "None selected yet."}</p>`); },
    problem() {
      if (!M.picked().length) return "Tick at least one platform.";
      for (const k of M.picked()) if (!M.row(k)) return M.P[k].name + " has no ad account yet. Connect it in Settings, then Ad accounts.";
      return "";
    },
  };
})();
