// TikTok campaign builder, part 5b: step 2, Ad group (what TikTok optimises for, budget, who sees it). Edits the ad group open in the tree.
(function () {
  const T = window.TTB;
  T.steps = T.steps || [];
  const shared = () => T.D.budgetLevel === "campaign";
  T.steps[1] = {
    html() {
      const D = T.D, g = T.G(), px = T.pixels(), cur = T.currency();
      const pixelBlock = T.needsPixel()
        ? (px.length ? T.field("Pixel", T.select("pixel", px.map((p) => [p.id, p.name + (p.active ? "" : " (no recent activity)")])))
            + T.field(D.goal === "leads" ? "Lead event" : "Event to optimise for", T.select("event", T.EVENTS[D.goal] || T.EVENTS.sales))
          : T.warn("This goal needs a TikTok pixel and this ad account has none. Add one in TikTok Ads Manager, press Refresh in Settings, or choose the Traffic goal."))
        : `<p class="ttb-note">${D.goal === "traffic" ? "TikTok will aim for link clicks." : D.goal === "video" ? "TikTok will aim for people who watch your video." : "TikTok will aim to show it to as many people as possible."} No pixel needed.</p>`;
      const name = T.card("Ad group", T.field("Ad group name", T.input("gname", { ph: T.groupName(g), max: 200 })));
      const opt = T.card("Optimisation and bidding",
        T.tiles("dest", [["website", "Website", ""], ["instant", "Instant page", "", true]], "two") + pixelBlock
        + `<div class="ttb-f"><span>Bidding</span>${T.tiles("bid", [["max", "Max results", "TikTok gets you the most results for your budget"], ["target", "Target cost", "", true]], "two")}</div>`);
      const bud = T.card("Budget and schedule",
        T.field(shared() ? `Campaign daily budget (${cur || "account currency"})` : `Daily budget (${cur || "account currency"})`, T.input(shared() ? "budget" : "gbudget", { mode: "decimal" }),
          shared() ? "One budget for the whole campaign. TikTok shares it across your ad groups." : "TikTok may set its own minimum for your account.")
        + `<div class="ttb-f"><span>Start</span><div class="ttb-static">Today · run continuously</div></div>`);
      const aud = T.card("Audience",
        T.field("Location", T.select("country", T.COUNTRIES))
        + `<div class="ttb-2">${T.field("Age", T.select("age", T.AGES.map((a) => [a[0], a[1]])))}${T.field("Gender", T.select("gender", T.GENDERS))}</div>`
        + `<div class="ttb-f"><span>Placements</span><div class="ttb-static">TikTok</div></div>`);
      return name + opt + bud + aud;
    },
    problem() {
      const D = T.D;
      for (const g of D.groups) {
        const nm = T.groupName(g);
        if (T.needsPixel() && !T.pixels().length) return "This goal needs a TikTok pixel on the ad account.";
        if (T.needsPixel() && !g.pixel) return `Choose a pixel for ${nm}.`;
        if (!shared() && !(Number(String(g.gbudget).replace(/,/g, "")) >= 1)) return `Enter a daily budget for ${nm}.`;
      }
      if (shared() && !(Number(String(D.budget).replace(/,/g, "")) >= 1)) return "Enter a daily budget.";
      return "";
    },
  };
})();
