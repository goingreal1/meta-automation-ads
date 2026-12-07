// Multi-platform builder, screen 1: where to run (tick any one, two or all three, each with its ad account), the campaign (goal, product, link, start)
// and the few settings only some platforms need (Meta's Page and dataset, TikTok's identity and pixel, Snapchat's profile and pixel).
(function () {
  const M = window.MPB, esc = M.esc;
  const SUB = { m: "Facebook and Instagram", t: "TikTok For You feed", s: "Snapchat Ads" };
  const card = (k) => {
    const P = M.P[k], on = P && M.D.plats[k], rows = M.rows[k] || [];
    if (!rows.length) return `<div class="mp-pc off"><span class="mp-tick"></span>${M.logo(k, 40)}<h4>${esc(P.name)}</h4><p>${SUB[k]}</p><div class="mp-acct">Not connected. Connect it in Settings, then Ad accounts.</div></div>`;
    const sel = rows.length > 1 ? `<select data-pick="acct.${k}">${rows.map((r) => `<option value="${esc(r.a.id)}"${r.a.id === M.D.acct[k] ? " selected" : ""}>${esc(r.a.name)} · ${esc(r.a.currency || "")}</option>`).join("")}</select>` : `<div>${esc(rows[0].a.name)} · ${esc(rows[0].a.currency || "")}</div>`;
    return `<div class="mp-pc${on ? " on" : ""}" data-tick="${k}"><span class="mp-tick">${on ? "✓" : ""}</span>${M.logo(k, 40)}<h4>${esc(P.name)}</h4><p>${SUB[k]}</p><div class="mp-acct">Ad account${sel}</div></div>`;
  };
  M.steps = M.steps || [];
  M.steps[0] = {
    html() {
      const D = M.D, n = M.picked().length, prods = M.products === null ? [["", "Loading your products…"]] : [["", "No product (type the link myself)"], ...M.products.map((p) => [p.id, p.product_name])];
      const bad = M.picked().filter((k) => !M.P[k].goals.includes(D.goal)).map((k) => M.P[k].name);
      const setup = M.picked().map((k) => `<div class="mp-col"><h5>${M.logo(k, 22)} ${esc(M.P[k].name)}</h5>${M.P[k].setup()}</div>`).join("");
      return M.card("Where do you want to run this?", `<div class="mp-3">${M.ORDER.map(card).join("")}</div><p class="ttb-note" style="margin-top:14px">Pick any one, any two or all three. ${n ? n + " selected." : "None selected yet."}</p>`)
        + M.card("What do you want?", M.tiles("goal", M.GOALS.map(([v, t, nn]) => [v, t, nn]), "five") + `<p class="ttb-note">Revora picks the matching setting on each platform for you.</p>` + (bad.length ? M.warn(esc(bad.join(" and ")) + " cannot run this goal. Untick it above or pick another goal.") : ""))
        + M.card("Campaign", `<div class="mp-two">${M.field("Product (optional)", M.select("productId", prods), "Fills your link and the words of your ads.")}${M.field("Campaign name (optional)", M.input("name", { ph: M.campaignName() }))}</div>`
          + (M.noLink() ? "" : M.field("Where people land", M.input("url", { ph: "https://yourshop.com/product", type: "url" }), "The ad link must start with https://"))
          + `<div style="margin-top:6px"><div class="ttb-f"><span>When it starts</span></div>` + M.tiles("startMode", [["now", "Go live now", "Live once each platform has reviewed it"], ["schedule", "Schedule", "Pick a date and time"], ["off", "Create switched off", "A draft, nothing spends"]], "three")
          + (D.startMode === "schedule" ? M.field("Start time", M.input("startAt", { type: "datetime-local" }), "At least 15 minutes from now. Your time.") : "") + `</div>`)
        + (setup ? M.card("Settings only some platforms need", `<div class="mp-3">${setup}</div>`) : "");
    },
    problem() {
      const D = M.D;
      if (!M.picked().length) return "Tick at least one platform.";
      for (const k of M.picked()) if (!M.row(k)) return M.P[k].name + " has no ad account yet. Connect it in Settings, then Ad accounts.";
      for (const k of M.picked()) if (!M.P[k].goals.includes(D.goal)) return M.P[k].name + " cannot run the " + M.goal()[1] + " goal. Untick it or pick another goal.";
      if (!M.noLink() && !/^https:\/\//i.test(D.url.trim())) return "Add the page people go to, starting with https://";
      if (D.startMode === "schedule" && !(new Date(D.startAt).getTime() > Date.now() + 15 * 60000)) return "The start time must be at least 15 minutes from now.";
      for (const k of M.picked()) { const p = M.P[k].problem && M.P[k].problem(D, "goal"); if (p) return p; }
      return "";
    },
  };
})();
