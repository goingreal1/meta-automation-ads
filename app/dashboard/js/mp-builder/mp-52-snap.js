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
    settings() {
      const o = "ov.s.", pr = M.profiles("s").map((p) => [p.id, p.name || p.username]), px = M.pixels("s").map((p) => [p.id, p.name]);
      return M.acc("Profile and pixel", `<div class="mp-two">${M.field("Public Profile (shown on the ad)", M.select(o + "profile", pr, { empty: "No Public Profile" }))}${M.field("Snap Pixel", M.select(o + "pixel", px, { empty: "No pixel" }), M.needsPixel() ? "Used for " + M.goal()[1] + "." : "Only needed for Sales and Leads.")}</div>`, true)
        + M.acc("Headline for Snapchat only", M.field("Headline (leave empty to use the shared one)", M.input(o + "headline", { max: 34 })))
        + `<p class="ttb-note"><button type="button" class="ttb-link" data-act="snapb">Open the Snapchat builder</button> for placements, end time and more.</p>`;
    },
    async launch(D, media) {
      const r = M.row("s"), o = D.ov.s, head = (o.headline.trim() || D.headline).trim();
      for (const m of media) if (m.size > 32 * 1048576) throw new Error(`"${m.name || "A video"}" is over 32 MB. Snapchat needs a smaller file: compress it, then try again.`);
      for (const m of media) { const v = await shape(m.local || m.url); if (!v || Math.abs(v.w / v.h - 9 / 16) > 0.03 || v.d < 3) throw new Error(`"${m.name || "A video"}" must be a tall 9:16 video of at least 3 seconds for Snapchat. Use a video shot tall.`); }
      const j = await window.bvPlatformCall("snap/launch", {
        connection_id: r.c.id, ad_account_id: r.a.id, profile_id: o.profile, name: M.campaignName(), url: D.url.trim(), ads: media.map((m, i) => ({ media_url: m.url, headline: head, name: "Ad " + (i + 1) })),
        cta: CTA[D.cta] || "SHOP_NOW", daily_budget: M.num(D.bud.s), goal: D.goal, pixel_id: D.goal !== "traffic" ? o.pixel : undefined, countries: [D.country], min_age: Number(D.ageFrom), max_age: Math.min(50, Number(D.ageTo)), gender: D.gender || null, ...M.timing(D),
      });
      return { status: j.status === "scheduled" ? "scheduled" : j.status === "active" ? "on" : "off" };
    },
  };
})();
