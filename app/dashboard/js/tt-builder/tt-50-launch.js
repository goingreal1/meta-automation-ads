// TikTok campaign builder, part 7 of 7: the launch. The video goes to Revora's media storage first (TikTok fetches it from there), then the
// revora-ads Lambda (route tiktok/launch, aws/ads/tiktok-launch.js) builds campaign, ad group and ad on TikTok and tidies up if a step fails.
(function () {
  const T = window.TTB, esc = T.esc;
  const busy = (on, text) => { T.D.busy = on; if (text !== undefined) T.D.error = text; const f = document.querySelector("#ttbOverlay .ttb-ft"); if (f) f.outerHTML = T.footHtml(); };
  T.launch = async function () {
    const D = T.D, r = T.row(); if (D.busy || !r) return;
    busy(true, "");
    try {
      const shared = D.budgetLevel === "campaign", num = (v) => Number(String(v).replace(/,/g, ""));
      const groups = [];
      for (const g of D.groups) {
        const ads = [];
        for (const a of g.ads) {
          // a video from this computer goes to Revora's storage once; a Library video is already there
          if (!a.libUrl && !a.uploaded) a.uploaded = await window.rvUpload(supabaseClient, "ad-fit", a.file);
          ads.push({ name: T.adName(g, a), identity_id: a.identity, video_url: a.libUrl || a.uploaded, text: a.text.trim(), cta: a.cta, url: a.url.trim() });
        }
        groups.push({ name: T.groupName(g), budget: shared ? undefined : num(g.gbudget), pixel_id: T.needsPixel() ? g.pixel : undefined, event: T.needsPixel() ? g.event : undefined,
          country: g.country, ages: (T.AGES.find((x) => x[0] === g.age) || T.AGES[0])[2], gender: g.gender, ads,
          start_time: g.sched === "later" && g.startAt && !D.paused ? new Date(g.startAt).toISOString() : undefined, end_time: g.endMode === "set" && g.endAt && !D.paused ? new Date(g.endAt).toISOString() : undefined });
      }
      const j = await window.bvPlatformCall("tiktok/launch", {
        connection_id: r.c.id, ad_account_id: r.a.id, goal: D.goal, name: T.campaignName(), budget_level: D.budgetLevel, budget: shared ? num(D.budget) : undefined, paused: D.paused, groups,
      });
      D.done = { status: j.status, name: T.campaignName(), groups: groups.length, ads: groups.reduce((n, g) => n + g.ads.length, 0) }; T.clearDraft(); T.draw();
    } catch (e) { busy(false, String(e.message || "Something went wrong.")); }
  };
  T.launchWord = () => (T.D.paused ? "Create switched off" : T.D.groups.some(T.scheduled) ? "Schedule on TikTok" : "Launch on TikTok");
  T.doneHtml = () => { const d = T.D.done, s = d.status; return `<div class="ttb-done"><div class="ttb-tick">✓</div><h2>${s === "off" ? "Created on TikTok, switched off" : s === "scheduled" ? "Scheduled on TikTok" : "Launched on TikTok"}</h2>
    <p>${esc(d.name)} is ready: ${d.groups} ad group${d.groups === 1 ? "" : "s"}, ${d.ads} ad${d.ads === 1 ? "" : "s"}. ${s === "off" ? "Switch it on in Ads Manager when you want it to run." : s === "scheduled" ? "It spends nothing until the start time." : "TikTok reviews new ads before they start delivering."}</p>
    <button type="button" class="ttb-btn pri" data-act="close">Done</button></div>`; };
})();
