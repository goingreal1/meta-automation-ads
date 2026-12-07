// Multi-platform builder, platform plug-in: Meta (Facebook and Instagram). Same path as the Meta builder (50-campaign-builder.js):
// save the videos as creative_assets rows and one ad_set_configs row, then ai-auto-launch-tests creates the campaign, ad set and ads on Meta.
(function () {
  const M = window.MPB, esc = M.esc;
  const OBJ = { sales: "OUTCOME_SALES", leads: "OUTCOME_LEADS", traffic: "OUTCOME_TRAFFIC", reach: "OUTCOME_AWARENESS" };
  const loaded = {};
  // The account's saved Page and dataset are there at once; this adds the rest of what Meta lists for the account (once per account).
  M.loadMeta = async function () {
    const r = M.row("m"); if (!r || loaded[r.a.id] || typeof sbFn !== "function") return; loaded[r.a.id] = true;
    try {
      const j = await sbFn("verify-ad-account-connection", { ad_account_id: r.a.id });
      if (!j || !j.success) return;
      for (const p of j.pages || []) if (!r.profiles.some((x) => x.id === p.id)) r.profiles.push({ id: p.id, name: p.name });
      for (const p of j.pixels || []) if (!r.a.pixels.some((x) => x.id === p.id)) r.a.pixels.push({ id: p.id, name: p.name });
      M.fix("m"); if (M.D.step === 4 && typeof M.draw === "function") M.draw();
    } catch (_) { /* the saved Page and dataset still work */ }
  };
  M.P.m = {
    key: "m", name: "Meta", goals: ["sales", "leads", "traffic", "reach"],
    min: (cur) => (cur === "NGN" ? 1000 : 1),
    problem(D, at) {
      if (at !== "goal") return "";
      const o = D.ov.m, r = M.row("m");
      if (D.country !== "NG") return "Meta in this builder targets Nigeria only for now. Pick Nigeria, untick Meta, or use the full Meta builder.";
      if (r && !o.page) return "Meta needs a Facebook Page on this ad account. Pick one in Platform settings or connect it in Settings.";
      return "";
    },
    settings() {
      M.loadMeta();
      const D = M.D, o = "ov.m.", pg = M.profiles("m").map((p) => [p.id, p.name]), px = M.pixels("m").map((p) => [p.id, p.name]);
      return M.acc("Page and dataset", `<div class="mp-two">${M.field("Ads run as (Facebook Page)", M.select(o + "page", pg, { empty: "No Page" }))}${M.field("Dataset (pixel)", M.select(o + "pixel", px, { empty: "No dataset" }), M.needsPixel() ? "Counts the results for this goal." : "")}</div>`, true)
        + M.acc("Ad text for Meta only", M.field("Primary text (leave empty to use the shared text)", M.input(o + "text", { max: 500 })))
        + `<p class="ttb-note"><button type="button" class="ttb-link" data-act="meta">Open the full Meta builder</button> for ad sets, placements, bidding and every Meta option.</p>`;
    },
    async launch(D, media) {
      const r = M.row("m"), o = D.ov.m, acct = r.a.id;
      if (!o.page) throw new Error("Choose the Facebook Page this ad runs as.");
      if (M.needsPixel() && !o.pixel) throw new Error("Choose the dataset that counts your results.");
      if (!D.url.trim()) throw new Error("Meta needs the website link to send people to.");
      if (!OBJ[D.goal]) throw new Error("Meta cannot run the " + M.goal()[1] + " goal.");
      if (r.a.currency !== "NGN") throw new Error("This Meta account bills in " + r.a.currency + ". Use the full Meta builder for it.");
      if (typeof bvWalletGate === "function") { const prev = window.activeAccountId; try { window.activeAccountId = acct; await bvWalletGate(); } finally { window.activeAccountId = prev; } }
      const text = (o.text.trim() || D.text).trim(), head = (D.headline || "").trim();
      const ids = [], batch = media.length > 1 ? crypto.randomUUID() : null;
      for (let i = 0; i < media.length; i++) {
        const m = media[i], path = (String(m.url).split("/object/public/")[1] || String(m.url));
        const { data, error } = await supabaseClient.from("creative_assets").insert({
          file_name: m.name || "Video " + (i + 1), storage_path: path, public_url: m.url, asset_type: "video", primary_text: text, headline: head, description: "", cta_type: D.cta,
          uploaded_by: "dashboard", ad_account_id: acct, test_status: "untested", uploaded_at: new Date().toISOString(), ad_name: "Ad " + (i + 1),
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
      const { error: e3 } = await supabaseClient.from("ad_set_configs").insert({
        creative_id: ids[0], label: "Ad Set 1", budget_naira: M.num(D.bud.m), age_min: Number(D.ageFrom), age_max: Number(D.ageTo),
        gender: D.gender === "FEMALE" ? "female" : D.gender === "MALE" ? "male" : "all", geo_type: "nationwide", sort_order: 0, advantage_audience: true,
      });
      if (e3) throw new Error("Could not save the ad set: " + e3.message);
      const res = await sbFn("ai-auto-launch-tests", { creative_ids: ids });
      if (res && res.error) throw new Error(res.error);
      return { status: t.paused ? "off" : t.start_time ? "scheduled" : "active" };
    },
  };
})();
