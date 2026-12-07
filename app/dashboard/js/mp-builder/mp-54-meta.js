// Multi-platform builder, platform plug-in: Meta (Facebook and Instagram). Same path as the Meta builder (50-campaign-builder.js):
// save the videos as creative_assets rows and one ad_set_configs row, then ai-auto-launch-tests creates the campaign, ad set and ads on Meta.
(function () {
  const M = window.MPB, esc = M.esc;
  const OBJ = { sales: "OUTCOME_SALES", leads: "OUTCOME_LEADS", traffic: "OUTCOME_TRAFFIC", reach: "OUTCOME_AWARENESS" };
  // What Meta aims for on the dataset (the Meta builder's list). Sales defaults to Purchase, Leads to Lead.
  const EVENTS = [["PURCHASE", "Purchase"], ["ADD_TO_CART", "Add to cart"], ["INITIATED_CHECKOUT", "Initiate checkout"], ["ADD_PAYMENT_INFO", "Add payment info"], ["ADD_TO_WISHLIST", "Add to wishlist"], ["CONTENT_VIEW", "View content"], ["SEARCH", "Search"], ["LEAD", "Lead"], ["COMPLETE_REGISTRATION", "Complete registration"], ["CONTACT", "Contact"], ["SCHEDULE", "Schedule"], ["SUBMIT_APPLICATION", "Submit application"], ["SUBSCRIBE", "Subscribe"], ["START_TRIAL", "Start trial"]];
  const ev = (D) => (EVENTS.some((e) => e[0] === D.ov.m.event) ? D.ov.m.event : D.goal === "leads" ? "LEAD" : "PURCHASE");
  const loaded = {};
  // The account's saved Page and dataset are there at once; this adds the rest of what Meta lists for the account (once per account).
  M.loadMeta = async function () {
    const r = M.row("m"); if (!r || loaded[r.a.id] || typeof sbFn !== "function") return; loaded[r.a.id] = true;
    try {
      const j = await sbFn("verify-ad-account-connection", { ad_account_id: r.a.id });
      if (!j || !j.success) return;
      for (const p of j.pages || []) if (!r.profiles.some((x) => x.id === p.id)) r.profiles.push({ id: p.id, name: p.name });
      for (const p of j.pixels || []) if (!r.a.pixels.some((x) => x.id === p.id)) r.a.pixels.push({ id: p.id, name: p.name });
      M.fix("m"); if (M.D.step === 0 && typeof M.redraw === "function") M.redraw();
    } catch (_) { /* the saved Page and dataset still work */ }
  };
  M.P.m = {
    key: "m", name: "Meta", goals: ["sales", "leads", "traffic", "reach"],
    min: (cur) => (cur === "NGN" ? 2000 : 1), // Meta refused ₦1,500 for a traffic ad set ("must be more than NGN1,700"), so ₦2,000
    problem(D, at) {
      if (at !== "goal") return "";
      const o = D.ov.m, r = M.row("m");
      if (r && !o.page) return "Meta needs a Facebook Page on this ad account. Pick one in Platform settings or connect it in Settings.";
      return "";
    },
    setup() {
      M.loadMeta(); { const m = M.D.ov.m; if (m.eg !== M.D.goal) { m.eg = M.D.goal; m.event = ""; } m.event = ev(M.D); } // new goal, new default; show (and send) the event that matches the goal
      const o = "ov.m.", pg = M.profiles("m").map((p) => [p.id, p.name]), px = M.pixels("m").map((p) => [p.id, p.name]);
      return M.field("Ads run as (Facebook Page)", M.select(o + "page", pg, { empty: "No Page" })) + M.field("Dataset (pixel)", M.select(o + "pixel", px, { empty: "No dataset" }), M.needsPixel() ? "Counts the results of " + M.goal()[1] + "." : "Only needed for Sales and Leads.")
        + (M.needsPixel() ? M.field("Optimise for", M.select(o + "event", EVENTS.map((e) => [e[0], e[1]])), "Meta aims for this event on the dataset.") : "");
    },
    async launch(D, media) {
      const r = M.row("m"), o = D.ov.m, acct = r.a.id;
      if (!o.page) throw new Error("Choose the Facebook Page this ad runs as.");
      if (M.needsPixel() && !o.pixel) throw new Error("Choose the dataset that counts your results.");
      if (!D.url.trim()) throw new Error("Meta needs the website link to send people to.");
      if (!OBJ[D.goal]) throw new Error("Meta cannot run the " + M.goal()[1] + " goal.");
      if (typeof bvWalletGate === "function") { const prev = window.activeAccountId; try { window.activeAccountId = acct; await bvWalletGate(); } finally { window.activeAccountId = prev; } }
      const ids = [], batch = media.length > 1 ? crypto.randomUUID() : null;
      for (let i = 0; i < media.length; i++) {
        const m = media[i], path = (String(m.url).split("/object/public/")[1] || String(m.url));
        const { data, error } = await supabaseClient.from("creative_assets").insert({
          file_name: m.name || "Video " + (i + 1), storage_path: path, public_url: m.url, asset_type: "video", primary_text: D.vids[i].m.text.trim(), headline: D.vids[i].m.head.trim(), description: D.vids[i].m.desc.trim(), cta_type: D.cta,
          uploaded_by: "dashboard", ad_account_id: acct, test_status: "untested", uploaded_at: new Date().toISOString(), ad_name: M.adName(D.vids[i], i),
          ...(D.productId ? { product_id: D.productId } : {}),
        }).select("id").single();
        if (error) throw new Error('"' + (m.name || "Video") + '": ' + error.message);
        ids.push(data.id);
      }
      const t = M.timing(D);
      const { error: e2 } = await supabaseClient.from("creative_assets").update({
        destination_type: "website", landing_page_url: D.url.trim(), launch_paused: t.paused === true, campaign_name: M.campaignName(), campaign_objective: OBJ[D.goal], budget_type: "abo",
        ad_page_id: o.page, ...(o.pixel ? { ad_pixel_id: o.pixel } : {}), scheduled_for: t.start_time || null, ...(batch ? { launch_batch_id: batch } : {}),
      }).in("id", ids);
      if (e2) throw new Error("Could not save the campaign settings: " + e2.message);
      // one ad_set_configs row per ad set (the same ad sets as on TikTok and Snapchat), each with its own age, budget, gender, country and placements
      const { error: e3 } = await supabaseClient.from("ad_set_configs").insert(D.sets.map((c, i) => ({
        creative_id: ids[0], label: M.setName(c, i), budget_naira: M.num(c.bud.m), age_min: Number(c.age.m[0]), age_max: Number(c.age.m[1]),
        gender: c.gender === "FEMALE" ? "female" : c.gender === "MALE" ? "male" : "all", geo_type: c.country === "NG" ? "nationwide" : "countries", ...(c.country === "NG" ? {} : { countries: [c.country] }),
        sort_order: i, advantage_audience: true, ...(M.needsPixel() && o.pixel ? { conversion_event: ev(D) } : {}), ...(c.pm === "manual" && c.pl.length ? { placements: c.pl } : {}),
      })));
      if (e3) throw new Error("Could not save the ad set: " + e3.message);
      const res = await sbFn("ai-auto-launch-tests", { creative_ids: ids, budget_currency: r.a.currency });
      if (res && res.error) throw new Error(res.error);
      return { status: t.paused ? "off" : t.start_time ? "scheduled" : "active" };
    },
  };
})();
