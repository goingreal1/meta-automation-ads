// Multi-platform builder, platform plug-in: TikTok. Turns the shared brief into one call to tiktok/launch (aws/ads/tiktok-launch.js).
(function () {
  const M = window.MPB, esc = M.esc;
  const EVENTS = { sales: [["purchase", "Purchase"], ["checkout", "Initiate checkout"], ["cart", "Add to cart"]], leads: [["form", "Submit form"]] };
  const ev = (D) => (EVENTS[D.goal] || []).find((e) => e[0] === D.ov.t.event) ? D.ov.t.event : (EVENTS[D.goal] || [[""]])[0][0];
  M.P.t = {
    key: "t", name: "TikTok", goals: ["traffic", "sales", "leads", "video", "reach"],
    min: (cur) => (cur === "NGN" ? 2500 : 1),
    problem(D, at) { if (at === "goal" && M.needsPixel() && !M.pixels("t").length) return "TikTok needs a pixel on its ad account for " + M.goal()[1] + ". Pick Traffic, or connect a pixel in Settings."; return ""; },
    setup() {
      const D = M.D, o = "ov.t.", pr = M.profiles("t").map((p) => [p.id, p.username ? "@" + String(p.username).replace(/^@/, "") : p.name]), px = M.pixels("t").map((p) => [p.id, p.name]);
      return M.field("Ads run as", M.select(o + "identity", pr, { empty: "No TikTok account" })) + M.field("Pixel", M.select(o + "pixel", px, { empty: "No pixel" }))
        + (EVENTS[D.goal] ? M.field("Optimise for", M.select(o + "event", EVENTS[D.goal]), "TikTok aims for this pixel event.") : "");
    },
    async launch(D, media) {
      const r = M.row("t"), o = D.ov.t, cta = D.cta;
      if (!o.identity) throw new Error("Choose the TikTok account the ads run as.");
      // one ad group per ad set, every ad in every group; each ad group has its own budget, age groups and country
      const groups = D.sets.map((c, i) => ({
        name: M.setName(c, i), budget: M.num(c.bud.t), pixel_id: M.needsPixel() ? o.pixel : undefined, event: M.needsPixel() ? ev(D) : undefined, country: c.country, ages: c.age.t, gender: c.gender ? "GENDER_" + c.gender : "",
        ads: media.map((m, n) => ({ name: M.adName(D.vids[n], n), identity_id: o.identity, video_url: m.url, text: D.vids[n].t.trim(), cta, url: D.url.trim() })),
      }));
      const j = await window.bvPlatformCall("tiktok/launch", { connection_id: r.c.id, ad_account_id: r.a.id, goal: D.goal, name: M.campaignName(), budget_level: "adgroup", ...M.timing(D), groups });
      return { status: j.status };
    },
  };
})();
