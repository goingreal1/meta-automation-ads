// Revora dashboard: WHERE A CAMPAIGN RUNS. "+ New campaign" first asks where to launch (Meta, Snapchat, TikTok or all),
// then the usual objective screen and the campaign builder (50-campaign-builder.js, 51-campaign-screens.js).
// This file holds the platform screen, the Snapchat settings card, the checks for Snapchat, and the Snapchat launch itself.
// The launch goes to the AWS "revora-ads" Lambda (route snap/launch), which builds the ads in the ad account's own currency.
(function () {
  const esc = (s) => (typeof escH === "function" ? escH(s) : String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const COUNTRIES = [["ng", "Nigeria"], ["gh", "Ghana"], ["ke", "Kenya"], ["za", "South Africa"], ["us", "United States"], ["gb", "United Kingdom"], ["ca", "Canada"], ["ae", "United Arab Emirates"], ["sa", "Saudi Arabia"], ["eg", "Egypt"]];
  const GOAL_WORD = { OUTCOME_TRAFFIC: "traffic", OUTCOME_SALES: "sales", OUTCOME_LEADS: "leads" };
  const GOAL_NAME = { traffic: "Website visits", sales: "Sales (purchases)", leads: "Sign-ups" };
  const isActive = (a) => String(a.status || "").toUpperCase() === "ACTIVE";

  // ── 1. "Where do you want to launch?" ──
  window.bvOpenPlatformGate = async function () {
    document.getElementById("bvObjectiveGateOverlay")?.remove();
    const overlay = document.createElement("div");
    overlay.id = "bvObjectiveGateOverlay";
    overlay.className = "bv-overlay";
    document.body.appendChild(overlay);
    const draw = (snapOk, ttOk) => {
      const card = (key, icon, title, note, on) => `<button type="button" class="bv-objective-opt${on ? "" : " disabled"}" style="width:100%;text-align:left;background:none;color:inherit;font:inherit" ${on ? `onclick="bvPickPlatforms('${key}')"` : "disabled"}><span class="bv-objective-ico">${icon}</span><span><div style="font-weight:600;font-size:13px;">${title}</div><div style="font-size:11px;color:var(--muted);">${note}</div></span></button>`;
      overlay.innerHTML = `<div class="bv-modal" style="max-width:480px;">
        <button class="bv-modal-close" onclick="this.closest('.bv-overlay').remove()">✕</button>
        <div class="ph-title" style="margin-bottom:4px;">Where do you want to launch?</div>
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:12px;">Pick where this campaign should run. You choose the goal next.</div>
        ${card("meta", "📘", "Meta", "Facebook and Instagram", true)}
        ${card("snapchat", "👻", "Snapchat", snapOk === null ? "Checking…" : snapOk ? "Connected" : "Not connected yet. Connect it in Settings, then Ad accounts.", snapOk === true)}
        ${card("tiktok", "🎵", "TikTok", ttOk === null ? "Checking…" : ttOk ? "Connected. Opens its own campaign builder." : "Not connected yet. Connect it in Settings, then Ad accounts.", ttOk === true)}
        ${card("all", "🚀", "All of them", snapOk ? "Meta and Snapchat together" : "Every platform you have connected", true)}
        <div style="display:flex;margin-top:16px;"><button type="button" class="btn btn-g" style="flex:1;" onclick="this.closest('.bv-overlay').remove()">Cancel</button></div></div>`;
    };
    draw(null, null);
    const rows = await sbQuery("platform_connections", "select=id&platform=eq.snapchat&status=eq.active&limit=1").catch(() => []);
    window.__bvSnapConnected = !!(rows && rows.length);
    draw(window.__bvSnapConnected, null);
    const tt = await sbQuery("platform_connections", "select=id&platform=eq.tiktok&status=eq.active&limit=1").catch(() => []);
    draw(window.__bvSnapConnected, !!(tt && tt.length));
  };
  window.bvPickPlatforms = function (key) {
    if (key === "tiktok" && window.TTB) return window.TTB.open(); // TikTok has its own builder (app/dashboard/js/tt-builder/)
    const platforms = key === "all" ? ["meta", ...(window.__bvSnapConnected ? ["snapchat"] : [])] : [key];
    bvOpenObjectiveGateModal(platforms);
  };

  // ── 2. what Snapchat has for this company ──
  window.bvSnapLoad = async function () {
    const mine = CB;
    const conns = (await sbQuery("platform_connections", "select=id,status,ad_accounts,profiles,default_ad_account_id,default_profile_id,default_pixel_id&platform=eq.snapchat&status=eq.active&order=connected_at.desc").catch(() => [])) || [];
    if (CB !== mine || !CB) return;
    CB.snapConns = conns;
    const accts = snapAccounts();
    const sn = CB.snap;
    if (!accts.find((a) => a.id === sn.accountId)) { const saved = conns.map((c) => c.default_ad_account_id).find((id) => accts.some((x) => x.id === id)); const a = accts.find((x) => x.id === saved) || accts.find((x) => isActive(x) && profilesFor(x).length) || accts.find((x) => profilesFor(x).length) || accts.find(isActive) || accts[0]; sn.accountId = a ? a.id : ""; sn.profileId = ""; sn.pixelId = ""; }
    fillDefaults();
    bcRender();
  };
  const snapAccounts = () => (CB?.snapConns || []).flatMap((c) => (c.ad_accounts || []).map((a) => ({ ...a, conn: c })));
  const curAccount = () => snapAccounts().find((a) => a.id === CB.snap.accountId) || null;
  const profilesFor = (a) => (a ? (a.conn.profiles || []).filter((p) => p.org_id === a.org_id) : []);
  function fillDefaults() {
    const a = curAccount(), sn = CB.snap; if (!a) return;
    const dc = a.conn || {}; // what Settings saved for this login: used first
    if (!profilesFor(a).find((p) => p.id === sn.profileId)) sn.profileId = profilesFor(a).find((p) => p.id === dc.default_profile_id)?.id || profilesFor(a)[0]?.id || "";
    if (!(a.pixels || []).find((p) => p.id === sn.pixelId)) sn.pixelId = (a.pixels || []).find((p) => p.id === dc.default_pixel_id)?.id || (a.pixels || [])[0]?.id || "";
  }
  const snapGoal = () => GOAL_WORD[CB.objective] || "traffic";
  // Snapchat sends people to a website: the campaign's link, or its own link when Meta goes to WhatsApp or a form
  const snapUrl = () => ((bcMeta() && bcDest() !== "website" ? CB.snap.url : CB.landingUrl) || "").trim();

  // ── 3. cards on the Campaign screen ──
  window.bvWhereCard = function () {
    const names = { meta: "Meta", snapchat: "Snapchat", tiktok: "TikTok" };
    if ((CB.platforms || ["meta"]).join() === "meta") return ""; // Meta only: the screen stays exactly as it was
    return bcCard("Where it runs", `<input value="${esc((CB.platforms || ["meta"]).map((x) => names[x] || x).join(" + "))}" disabled><small>To change this, close and start a new campaign.</small>`);
  };
  window.bvSnapSet = function (key, value, redraw) {
    CB.snap[key] = value;
    if (key === "accountId") { CB.snap.profileId = ""; CB.snap.pixelId = ""; fillDefaults(); }
    if (redraw) bcRender();
    bcChanged();
  };
  window.bvSnapCard = function () {
    const sn = CB.snap, accts = snapAccounts(), a = curAccount();
    if (CB.snapConns === null) return bcCard("Snapchat", "<small>Loading your Snapchat ad accounts…</small>");
    if (!accts.length) return bcCard("Snapchat", '<p class="cb-warn">Snapchat is not connected, or it has no ad account. Connect it in Settings, then Ad accounts.</p>');
    const profs = profilesFor(a), pixels = a?.pixels || [], goal = snapGoal();
    const own = bcMeta() && bcDest() !== "website";
    const bill = ((a?.billing?.issues) || []).filter((i) => i.code !== "no_pixel").map((i) => `<p class="cb-warn">${esc(i.text)}</p>`).join("");
    const note = bill || (a && !isActive(a) ? `<p class="cb-warn">This ad account is ${esc(a.status || "not active")}. It can be set up here, but Snapchat will not run it until the account is active and has a payment method.</p>` : "");
    const needPixel = goal !== "traffic" && !pixels.length ? `<p class="cb-warn">${GOAL_NAME[goal]} needs a Snap Pixel on this ad account. Create one in Snapchat Ads Manager, then press Refresh in Settings. Or choose the Traffic goal.</p>` : "";
    return bcCard("Snapchat",
      bcField("Snapchat ad account", `<select data-k="snapacct" onchange="bvSnapSet('accountId',this.value,true)">${accts.map((x) => `<option value="${esc(x.id)}" ${x.id === sn.accountId ? "selected" : ""}>${esc(x.name)} · ${esc(x.currency)} · ${esc(x.status)}</option>`).join("")}</select>`) + note
      + bcField("Public Profile (shown on the ad)", `<select data-k="snapprof" onchange="bvSnapSet('profileId',this.value)">${profs.length ? profs.map((p) => `<option value="${esc(p.id)}" ${p.id === sn.profileId ? "selected" : ""}>${esc(p.name)}${p.snap_user_name ? " (@" + esc(p.snap_user_name) + ")" : ""}</option>`).join("") : '<option value="">No Public Profile on this ad account</option>'}</select>`)
      + bcFixed("Goal", GOAL_NAME[goal]) + (goal !== "traffic" && pixels.length ? bcField("Snap Pixel", `<select data-k="snappx" onchange="bvSnapSet('pixelId',this.value)">${pixels.map((p) => `<option value="${esc(p.id)}" ${p.id === sn.pixelId ? "selected" : ""}>${esc(p.name || p.id)}</option>`).join("")}</select>`) : "") + needPixel
      + bcField(`Daily budget (${esc(a?.currency || "")}, at least 5)`, `<input data-k="snapbudget" inputmode="decimal" placeholder="5" value="${esc(sn.budget)}" oninput="bvSnapSet('budget',this.value)">`)
      + (own ? bcField("Website link for Snapchat", `<input data-k="snapurl" type="url" placeholder="https://" value="${esc(sn.url)}" oninput="bvSnapSet('url',this.value)">`) : "")
      + bcField("Country", `<select data-k="snapcountry" onchange="bvSnapSet('country',this.value)">${COUNTRIES.map(([v, l]) => `<option value="${v}" ${v === sn.country ? "selected" : ""}>${l}</option>`).join("")}</select>`)
      + `<div class="cb-3">${bcField("Age from", `<input data-k="snapmin" inputmode="numeric" value="${esc(sn.ageMin)}" oninput="bvSnapSet('ageMin',this.value)">`)}${bcField("Age to", `<input data-k="snapmax" inputmode="numeric" value="${esc(sn.ageMax)}" oninput="bvSnapSet('ageMax',this.value)">`)}${bcField("People", `<select data-k="snapgender" onchange="bvSnapSet('gender',this.value)">${bcOptions(sn.gender, [["", "Everyone"], ["FEMALE", "Women"], ["MALE", "Men"]])}</select>`)}</div>`
      + `<label class="cb-check"><input type="checkbox" ${CB.paused ? "checked" : ""} onchange="bcChoose('campaign','paused',this.checked)"> Create the campaign paused</label><small>Snapchat picks where the ad shows and who sees it inside the country and ages above. You pay Snapchat directly, in ${esc(a?.currency || "your account's currency")}.</small>`);
  };
  // the Campaign screen when Meta is not chosen: no Meta-only settings
  window.bvSnapOnlyCampaignHtml = function () {
    const goals = BC_GOALS.filter((g) => GOAL_WORD[g.value]).map((g) => [g.value, g.word]);
    const products = CB.productsState === "loading" ? [["", "Loading your products…"]] : [["", "No product"], ...CB.products.map((p) => [p.id, p.product_name || "Unnamed product"])];
    return bcCard("Campaign name", `<input class="cb-i" data-k="cname" aria-label="Campaign name" maxlength="200" placeholder="New ${bcWord()} campaign" value="${esc(CB.campaignName)}" oninput="bcType('campaign','campaignName',this.value)">`)
      + bcCard("Campaign details", bcField("Objective", `<select data-k="objective" onchange="bcChoose('campaign','objective',this.value)">${bcOptions(CB.objective, goals)}</select>`)
        + bcField("Product (optional)", `<select data-k="product" onchange="bcChoose('campaign','productId',this.value)">${bcOptions(CB.productId, products)}</select>`))
      + bvSnapCard();
  };

  // ── 4. checks and the review line ──
  window.bvSnapProblem = function () {
    const sn = CB.snap, a = curAccount(), goal = snapGoal();
    const fail = (message, level = "campaign", extra = {}) => ({ message, level, ...extra });
    if (!GOAL_WORD[CB.objective]) return fail("Snapchat runs Traffic, Sales and Leads for now. Change the objective on the Campaign screen.");
    if (!a) return fail("Choose a Snapchat ad account on the Campaign screen.");
    if (!profilesFor(a).find((p) => p.id === sn.profileId)) return fail("This Snapchat ad account has no Public Profile. Create one in Snapchat, then press Refresh in Settings.");
    if (!(Number(String(sn.budget).replace(/,/g, "")) >= 5)) return fail(`Snapchat needs a daily budget of at least 5 ${a.currency}.`);
    if (!/^https:\/\//i.test(snapUrl())) return fail("Snapchat needs a website link starting with https://", bcMeta() && bcDest() !== "website" ? "campaign" : "ad");
    if (goal !== "traffic" && !(a.pixels || []).find((p) => p.id === sn.pixelId)) return fail(`${GOAL_NAME[goal]} needs a Snap Pixel. Choose the Traffic goal, or add a pixel in Snapchat Ads Manager.`);
    const bad = CB.ads.find((x) => !(x.file || x.reuse) || x.reuse?.asset_type === "post" || x.reuse?.asset_type === "carousel" || !x.headline.trim() || x.headline.trim().length > 34);
    if (bad) {
      const why = !(bad.file || bad.reuse) ? "needs a video or picture" : ["post", "carousel"].includes(bad.reuse?.asset_type) ? "uses a post or carousel, which Snapchat cannot run. Pick a picture or video" : !bad.headline.trim() ? "needs a headline" : "has a headline over 34 characters";
      return fail(`${bad.name || "An ad"} ${why}.`, "ad", { adId: bad.id });
    }
    return null;
  };
  window.bvSnapSummary = function () {
    const a = curAccount(); if (!a) return "";
    return `<div>Snapchat: <b>${esc(String(CB.snap.budget))} ${esc(a.currency)}</b>/day · ${esc(a.name)}${isActive(a) ? "" : ` <span style="color:#b45309">(${esc(a.status)})</span>`}${CB.paused ? " · created paused" : ""}</div>`;
  };

  // ── 5. the Snapchat launch ──
  // A picture is fitted whole onto Snapchat's tall 1080x1920 screen over a soft blurred copy of itself.
  async function fitTall(blob, name) {
    const bmp = await createImageBitmap(blob);
    const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d");
    const t = document.createElement("canvas"); t.width = 18; t.height = 32;
    const tg = t.getContext("2d"); tg.imageSmoothingQuality = "high";
    const cover = Math.max(t.width / bmp.width, t.height / bmp.height);
    tg.drawImage(bmp, (t.width - bmp.width * cover) / 2, (t.height - bmp.height * cover) / 2, bmp.width * cover, bmp.height * cover);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(t, 0, 0, W, H); g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(0, 0, W, H);
    const k = Math.min(W / bmp.width, H / bmp.height), w = bmp.width * k, h = bmp.height * k;
    g.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
    bmp.close?.();
    const out = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.9));
    return new File([out], String(name || "ad").replace(/\.[^.]+$/, "") + "-snap.jpg", { type: "image/jpeg" });
  }
  const videoShape = (src) => new Promise((res) => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => res({ w: v.videoWidth, h: v.videoHeight, d: v.duration }); v.onerror = () => res(null); v.src = src; });
  async function mediaFor(ad) {
    const isVideo = ad.file ? ad.file.type.startsWith("video/") : ad.reuse?.asset_type === "video";
    let src = ad.file ? URL.createObjectURL(ad.file) : ad.reuse.public_url;
    if (isVideo) {
      const v = await videoShape(src);
      if (!v || Math.abs(v.w / v.h - 9 / 16) > 0.03 || v.d < 3) throw new Error(`"${ad.name || "A video"}" must be a tall 9:16 video of at least 3 seconds for Snapchat. Use a picture, or a video shot tall.`);
      return ad.file ? window.rvUpload(supabaseClient, "snap-fit", ad.file) : src;
    }
    const blob = ad.file || (await (await fetch(src)).blob());
    return window.rvUpload(supabaseClient, "snap-fit", await fitTall(blob, ad.file?.name || ad.reuse?.file_name));
  }
  window.bvSnapLaunch = async function (scheduledIso) {
    const a = curAccount(), sn = CB.snap;
    const ads = [];
    for (const ad of CB.ads) ads.push({ media_url: await mediaFor(ad), headline: ad.headline.trim(), name: ad.name.trim() || undefined });
    const label = CB.campaignName.trim() || bcProduct()?.product_name || `New ${bcWord()} campaign`;
    const r = await window.bvPlatformCall("snap/launch", {
      connection_id: a.conn.id, ad_account_id: a.id, profile_id: sn.profileId, name: label, url: snapUrl(), ads,
      cta: CB.ads[0]?.cta_type || "SHOP_NOW", daily_budget: Number(String(sn.budget).replace(/,/g, "")), goal: snapGoal(), pixel_id: snapGoal() !== "traffic" ? sn.pixelId : undefined,
      countries: [sn.country], min_age: Number(sn.ageMin) || 18, max_age: Number(sn.ageMax) || 50, gender: sn.gender || null, paused: CB.paused === true && !scheduledIso ? true : false, // choosing a start time means "start then", so it overrides "created paused"
      start_time: scheduledIso || undefined, end_time: CB.endDate ? new Date(CB.endDate).toISOString() : undefined,
    });
    if (r.status === "scheduled") return "Scheduled on Snapchat. It spends nothing until the start time.";
    return r.status === "active" ? "Launched on Snapchat. Snapchat reviews new ads before they start." : "Created on Snapchat, switched off.";
  };
})();
