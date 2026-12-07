// TikTok campaign builder, part 5a: step 1, Campaign (goal, where people go, name, where the budget sits).
(function () {
  const T = window.TTB;
  T.steps = T.steps || [];
  T.steps[0] = {
    html() {
      const D = T.D;
      const goals = T.card("Objective", T.tiles("goal", T.GOALS.map(([k, t, n]) => [k, t, n]), "five"));
      const dest = ["traffic", "sales", "leads"].includes(D.goal)
        ? T.card("Where people go", T.tiles("dest", [["website", "Website", "Your own site or sales page"], ["shop", "TikTok Shop", "", true], ["app", "App", "", true]], "three")) : "";
      const budget = T.card("Campaign details",
        T.field("Campaign name", T.input("name", { ph: T.campaignName(), max: 200 }))
        + `<div class="ttb-f"><span>Where the budget sits</span>${T.tiles("budgetLevel", [["campaign", "Campaign budget", "One daily budget TikTok shares across the ad group"], ["adgroup", "Ad group budget", "Set the daily budget on the ad group"]], "two")}</div>`);
      return goals + dest + budget;
    },
    problem() { return T.rows.length ? "" : "Connect a TikTok ad account first (Settings, then Ad accounts)."; },
  };
})();
