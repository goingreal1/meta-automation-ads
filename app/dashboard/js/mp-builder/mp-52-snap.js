// Multi-platform builder, platform plug-in: Snapchat. Turns the shared brief into one call to snap/launch (one ad squad, one ad per video).
// Snapchat shows a tall screen: a video must be 9:16 and at least 3 seconds, which is checked before anything is created.
(function () {
  const M = window.MPB, esc = M.esc;
  // Snapchat website ads accept only some buttons (it refuses LEARN_MORE); the shared button list is mapped to the closest one it takes
  const CTA = { SHOP_NOW: "SHOP_NOW", ORDER_NOW: "ORDER_NOW", SIGN_UP: "SIGN_UP", BOOK_NOW: "BOOK_NOW", LEARN_MORE: "MORE", CONTACT_US: "MORE", GET_QUOTE: "MORE", WATCH_NOW: "VIEW" };
  const shape = (src) => new Promise((res) => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => res({ w: v.videoWidth, h: v.videoHeight, d: v.duration }); v.onerror = () => res(null); v.src = src; });
  M.P.s = {
    key: "s", name: "Snapchat", goals: ["traffic", "sales", "leads"],
    min: () => 5,
    problem(D, at) {
      if (at === "goal" && M.needsPixel() && !M.pixels("s").length) return "Snapchat needs a Snap Pixel for " + M.goal()[1] + ". Pick Traffic, or create a pixel in Snapchat Ads Manager.";
      if (at === "goal" && !M.profiles("s").length) return "Snapchat needs a Public Profile for the ad. Connect one in Settings, then Ad accounts.";
      return "";
    },
    setup() {
      const o = "ov.s.", pr = M.profiles("s").map((p) => [p.id, p.name || p.username]), px = M.pixels("s").map((p) => [p.id, p.name]);
      return M.field("Public Profile (shown on the ad)", M.select(o + "profile", pr, { empty: "No Public Profile" })) + M.field("Snap Pixel", M.select(o + "pixel", px, { empty: "No pixel" }), M.needsPixel() ? "Used for " + M.goal()[1] + "." : "Only needed for Sales and Leads.");
    },
    async launch(D, media) {
      const r = M.row("s"), o = D.ov.s;
      for (const m of media) if (m.size > 32 * 1048576) throw new Error(`"${m.name || "A video"}" is over 32 MB. Snapchat needs a smaller file: compress it, then try again.`);
      for (const m of media) { const v = await shape(m.local || m.url); if (!v || Math.abs(v.w / v.h - 9 / 16) > 0.03 || v.d < 3) throw new Error(`"${m.name || "A video"}" must be a tall 9:16 video of at least 3 seconds for Snapchat. Use a video shot tall.`); }
      // one ad squad per ad set (each with its own budget, country, age and gender); the ads are made once and shared by every squad
      const squads = D.sets.map((c, i) => ({ name: M.setName(c, i), daily_budget: M.num(c.bud.s), countries: [c.country], min_age: Number(c.age.s[0]), max_age: Math.min(50, Number(c.age.s[1])), gender: c.gender || null }));
      const f = squads[0];
      const j = await window.bvPlatformCall("snap/launch", {
        connection_id: r.c.id, ad_account_id: r.a.id, profile_id: o.profile, name: M.campaignName(), url: D.url.trim(), ads: media.map((m, i) => ({ media_url: m.url, headline: D.vids[i].s.trim(), name: M.adName(D.vids[i], i) })),
        cta: CTA[D.cta] || "SHOP_NOW", goal: D.goal, pixel_id: D.goal !== "traffic" ? o.pixel : undefined, squads, daily_budget: f.daily_budget, countries: f.countries, min_age: f.min_age, max_age: f.max_age, gender: f.gender, ...M.timing(D),
      });
      if (squads.length > 1 && !(Number(j.squads) >= squads.length)) throw new Error("Snapchat made " + (Number(j.squads) || 1) + " of " + squads.length + " ad squads. Check Snapchat Ads Manager before trying again.");
      return { status: j.status === "scheduled" ? "scheduled" : j.status === "active" ? "on" : "off" };
    },
  };
})();
