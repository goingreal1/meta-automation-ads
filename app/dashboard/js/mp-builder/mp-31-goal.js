// Multi-platform builder, step 2: one goal and one audience, used on every platform ticked. A platform can still change its own bits in step 5.
(function () {
  const M = window.MPB, esc = M.esc;
  M.steps[1] = {
    html() {
      const D = M.D, prods = M.products === null ? [["", "Loading your products…"]] : [["", "No product (type the link myself)"], ...M.products.map((p) => [p.id, p.product_name])];
      const bad = M.picked().filter((k) => !M.P[k].goals.includes(D.goal)).map((k) => M.P[k].name);
      return M.card("What do you want?", M.tiles("goal", M.GOALS.map(([v, t, n]) => [v, t, n]), "five") + `<p class="ttb-note">Revora picks the matching setting on each platform for you.</p>` + (bad.length ? M.warn(esc(bad.join(" and ")) + " cannot run this goal. Untick it in step 1 or pick another goal.") : ""))
        + M.card("Product and page", `<div class="mp-two">${M.field("Product (optional)", M.select("productId", prods), "Fills your link, text and headline.")}${M.field("Campaign name (optional)", M.input("name", { ph: M.campaignName() }))}</div>`
          + (M.noLink() ? "" : M.field("Where people land", M.input("url", { ph: "https://yourshop.com/product", type: "url" }), "The ad link must start with https://")))
        + M.card("Who should see it", `<div class="mp-two">${M.field("Country", M.select("country", M.COUNTRIES))}${M.field("Gender", M.select("gender", M.GENDERS))}</div><div class="mp-two">${M.field("Age from", M.select("ageFrom", M.AGE_FROM))}${M.field("Age to", M.select("ageTo", M.AGE_TO))}</div>`, "Used on every platform.");
    },
    problem() {
      const D = M.D;
      for (const k of M.picked()) if (!M.P[k].goals.includes(D.goal)) return M.P[k].name + " cannot run the " + M.goal()[1] + " goal. Untick it in step 1 or pick another goal.";
      if (Number(D.ageFrom) >= Number(D.ageTo)) return "The first age must be lower than the second.";
      if (!M.noLink() && !/^https:\/\//i.test(D.url.trim())) return "Add the page people go to, starting with https://";
      if (M.picked().includes("s") && !/^https:\/\//i.test(D.url.trim())) return "Snapchat needs a website link starting with https://";
      for (const k of M.picked()) { const p = M.P[k].problem && M.P[k].problem(D, "goal"); if (p) return p; }
      return "";
    },
  };
})();
