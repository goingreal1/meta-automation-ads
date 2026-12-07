// TikTok campaign builder, part 5a: step 1, Campaign (goal, product, where people go, name, where the budget sits).
(function () {
  const T = window.TTB;
  T.steps = T.steps || [];
  T.steps[0] = {
    html() {
      const D = T.D, ps = T.products;
      const goals = T.card("Objective", T.tiles("goal", T.GOALS.map(([k, t, n]) => [k, t, n]), "five"));
      const prod = T.card("Product (optional)", T.field("What are you promoting?", T.select("productId", [["", ps ? "No product" : "Loading your products…"], ...(ps || []).map((p) => [p.id, p.product_name || "Unnamed product"])]),
        ps && !ps.length ? "You have no active products yet. Add one in Catalog." : "Pick one and Revora fills your website link, ad text and button, and shows that product's videos first."));
      const dest = ["traffic", "sales", "leads"].includes(D.goal)
        ? T.card("Where people go", T.tiles("dest", [["website", "Website", "Your own site or sales page"], ["shop", "TikTok Shop", "", true], ["app", "App", "", true]], "three")) : "";
      const budget = T.card("Campaign details",
        T.field("Campaign name", T.input("name", { ph: T.campaignName(), max: 200 }))
        + `<div class="ttb-f"><span>Where the budget sits</span>${T.tiles("budgetLevel", [["campaign", "Campaign budget", "One daily budget TikTok shares across the ad groups"], ["adgroup", "Ad group budget", "Set a daily budget on each ad group"]], "two")}</div>`);
      return goals + prod + dest + budget;
    },
    problem() { return T.rows.length ? "" : "Connect a TikTok ad account first (Settings, then Ad accounts)."; },
  };
})();
