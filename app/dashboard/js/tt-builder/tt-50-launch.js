// TikTok campaign builder, part 7 of 7: the launch. The video goes to Revora's media storage first (TikTok fetches it from there), then the
// revora-ads Lambda (route tiktok/launch, aws/ads/tiktok-launch.js) builds campaign, ad group and ad on TikTok and tidies up if a step fails.
(function () {
  const T = window.TTB, esc = T.esc;
  const busy = (on, text) => { T.D.busy = on; if (text !== undefined) T.D.error = text; const f = document.querySelector("#ttbOverlay .ttb-ft"); if (f) f.outerHTML = T.footHtml(); };
  T.launch = async function () {
    const D = T.D, r = T.row(); if (D.busy || !r) return;
    busy(true, "");
    try {
      const url = await window.rvUpload(supabaseClient, "tiktok-ads", D.file);
      const age = (T.AGES.find((a) => a[0] === D.age) || T.AGES[0])[2];
      const j = await window.bvPlatformCall("tiktok/launch", {
        connection_id: r.c.id, ad_account_id: r.a.id, identity_id: D.identity, goal: D.goal, name: T.campaignName(), budget_level: D.budgetLevel,
        budget: Number(String(D.budget).replace(/,/g, "")), pixel_id: T.needsPixel() ? D.pixel : undefined, event: T.needsPixel() ? D.event : undefined,
        country: D.country, ages: age, gender: D.gender, video_url: url, text: D.text.trim(), cta: D.cta, url: D.url.trim(), paused: D.paused,
      });
      D.done = { off: j.status === "off", name: T.campaignName() }; T.clearDraft(); T.draw();
    } catch (e) { busy(false, String(e.message || "Something went wrong.")); }
  };
  T.doneHtml = () => `<div class="ttb-done"><div class="ttb-tick">✓</div><h2>${T.D.done.off ? "Created on TikTok, switched off" : "Launched on TikTok"}</h2>
    <p>${esc(T.D.done.name)} is ready.${T.D.done.off ? " Switch it on in Ads Manager when you want it to run." : " TikTok reviews new ads before they start."}</p>
    <button type="button" class="ttb-btn pri" data-act="close">Done</button></div>`;
})();
