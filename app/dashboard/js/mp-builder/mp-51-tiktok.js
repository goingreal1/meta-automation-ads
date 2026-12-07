// Multi-platform builder, platform plug-in: TikTok. Turns the shared brief into one call to tiktok/launch (aws/ads/tiktok-launch.js).
(function () {
  const M = window.MPB, esc = M.esc;
  const EVENTS = { sales: [["purchase", "Purchase"], ["checkout", "Initiate checkout"], ["cart", "Add to cart"]], leads: [["form", "Submit form"]] };
  const ev = (D) => (EVENTS[D.goal] || []).find((e) => e[0] === D.ov.t.event) ? D.ov.t.event : (EVENTS[D.goal] || [[""]])[0][0];
  M.P.t = {
    key: "t", name: "TikTok", goals: ["traffic", "sales", "leads", "video", "reach"],
    min: (cur) => (cur === "NGN" ? 2500 : 1),
    problem(D, at) { if (at === "goal" && M.needsPixel() && !M.pixels("t").length) return "TikTok needs a pixel on its ad account for " + M.goal()[1] + ". Pick Traffic, or connect a pixel in Settings."; return ""; },
    settings() {
      const D = M.D, o = "ov.t.", pr = M.profiles("t").map((p) => [p.id, p.username ? "@" + String(p.username).replace(/^@/, "") : p.name]), px = M.pixels("t").map((p) => [p.id, p.name]);
      return M.acc("Account and pixel", `<div class="mp-two">${M.field("Ads run as", M.select(o + "identity", pr, { empty: "No TikTok account" }))}${M.field("Pixel", M.select(o + "pixel", px, { empty: "No pixel" }))}</div>`, true)
        + (EVENTS[D.goal] ? M.acc("Optimization", M.field("Optimise for", M.select(o + "event", EVENTS[D.goal]), "TikTok aims for this pixel event.")) : "")
        + M.acc("Ad text for TikTok only", M.field("Ad text (leave empty to use the shared text)", M.input(o + "text", { max: 100 })))
        + `<p class="ttb-note"><button type="button" class="ttb-link" data-act="tt">Open the full TikTok builder</button> for ad groups, several ads and every TikTok option.</p>`;
    },
    async launch(D, media) {
      const r = M.row("t"), o = D.ov.t, cta = D.cta;
      const ads = media.map((m, i) => ({ name: "Ad " + (i + 1), identity_id: o.identity, video_url: m.url, text: (o.text.trim() || D.text).trim(), cta, url: D.url.trim() }));
      const grp = { name: "Ad group 1", pixel_id: M.needsPixel() ? o.pixel : undefined, event: M.needsPixel() ? ev(D) : undefined, country: D.country, ages: M.ageGroups(D.ageFrom, D.ageTo), gender: D.gender ? "GENDER_" + D.gender : "", ads };
      const j = await window.bvPlatformCall("tiktok/launch", { connection_id: r.c.id, ad_account_id: r.a.id, goal: D.goal, name: M.campaignName(), budget_level: "campaign", budget: M.num(D.bud.t), ...M.timing(D), groups: [grp] });
      return { status: j.status };
    },
  };
})();
