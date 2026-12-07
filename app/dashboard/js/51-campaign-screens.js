// Revora dashboard: CAMPAIGN BUILDER SCREENS, as approved in the drawings. Laptop and phone use these same screens.
// Everything shown comes from CB / bvAdSetRows. Typing updates the data without redrawing; other changes redraw.
// A setting the launch cannot send to Meta yet is greyed out and marked "Not connected yet".

const bcSoon = `<span class="cb-soon">Not connected yet</span>`;
const bcCard = (title, body, side = "", extra = "") => `<section class="cb-card ${extra}">${title ? `<div class="cb-h"><strong>${title}</strong>${side}</div>` : ""}${body}</section>`;
const bcField = (label, control, extra = "") => `<label class="cb-f ${extra}"><span>${label}</span>${control}</label>`;
const bcFixed = (label, value) => bcField(label, `<input value="${escH(value)}" disabled>`);
const bcNotYet = (label, value) => bcField(`${label} ${bcSoon}`, `<input value="${escH(value)}" disabled>`, "cb-off");
const bcOptions = (current, list) => list.map(([v, l]) => `<option value="${escH(v)}" ${String(current) === String(v) ? "selected" : ""}>${escH(l)}</option>`).join("");
const bcRadio = (name, checked, title, note = "", click = "") => `<label class="cb-radio${click === null ? " cb-off" : ""}"><input type="radio" name="${name}" ${checked ? "checked" : ""} ${click === null ? "disabled" : click ? `onclick="${click}"` : ""}><span>${title}${click === null ? " " + bcSoon : ""}${note ? `<small>${note}</small>` : ""}</span></label>`;

// typing: keep the data, the list on the left and the right-hand panel up to date without redrawing the fields
function bcType(target, key, value) {
  const object = target === "campaign" ? CB : target === "set" ? bcSetByUid(CB.setUid) : bcAdById(CB.adId);
  if (!object) return;
  object[key] = value;
  bcRenderTree(); bcRenderCrumb(); bcRenderAside(); bcChanged();
}
// a choice: keep it and redraw
function bcChoose(target, key, value) {
  if (target === "campaign" && key === "objective") bcSetObjective(value);
  else if (target === "campaign" && key === "productId") bcSetProduct(value);
  else {
    const object = target === "campaign" ? CB : target === "set" ? bcSetByUid(CB.setUid) : bcAdById(CB.adId);
    if (object) object[key] = value;
  }
  bcRender(); bcChanged();
}
// a number here sets a cost cap; empty lets Meta get as many results as it can
function bcCostGoal(value) {
  const row = bcSetByUid(CB.setUid), amount = Number(value) > 0 ? Number(value) : "";
  row.bid_strategy = amount ? "COST_CAP" : "LOWEST_COST_WITHOUT_CAP";
  row.bid_amount_naira = amount;
  bcRender(); bcChanged();
}
// used by the location, audience and placement controls in 07-audience-placements.js
function bvUpdateAdSetRow(i, key, value) { bvAdSetRows[i][key] = value; bvRenderAdSetRows(); }
function bvRenderAdSetRows() { if (CB) { bcRender(); bcChanged(); } }

function bcSelect(level, key) {
  if (!CB) return;
  CB.menu = null; CB.error = ""; CB.mapOpen = false;
  if (level === "ad") {
    const ad = bcAdById(key) || bcAdsOf(CB.setUid)[0] || CB.ads[0];
    CB.adId = ad.id; CB.setUid = ad.adset_uid;
  } else if (level === "adset") {
    CB.setUid = bcSetByUid(key) ? key : bcSetByUid(CB.setUid) ? CB.setUid : bvAdSetRows[0].uid;
    CB.openLoc = CB.openAud = false;
    if (bcMeta()) bcLoadAudiences();
  }
  CB.level = level;
  bcRender();
  const main = document.getElementById("cbMain"); if (main) main.parentElement.scrollTop = 0;
}
function bcStep(delta) {
  const order = ["campaign", "adset", "ad"];
  bcSelect(order[Math.max(0, Math.min(2, order.indexOf(CB.level) + delta))]);
}

// ── the frame ──
function bcMount() {
  const root = document.createElement("div");
  root.id = "bvBuilderOverlay";
  root.className = "cb";
  root.innerHTML = `<div class="cb-side"><div class="cb-sidehead"><button type="button" class="cb-x" onclick="if(CB.mapOpen){CB.mapOpen=false;bcRender()}else{bcClose()}" aria-label="Close">✕</button><strong>New campaign</strong></div><nav id="cbTree" aria-label="Campaign, ad sets and ads"></nav></div>
    <header class="cb-top"><button type="button" class="cb-x cb-phone" onclick="CB.mapOpen=!CB.mapOpen;bcRender()" aria-label="Show campaign, ad sets and ads">☰</button><div id="cbCrumb"></div><span class="cb-status">○ In draft</span><button type="button" class="cb-x cb-phone" onclick="bcClose()" aria-label="Close">✕</button></header>
    <div class="cb-body"><main id="cbMain"></main><aside id="cbAside"></aside></div>
    <footer class="cb-foot"><button type="button" class="cb-btn" onclick="bcClose()">Close</button><span id="cbDraft" class="cb-draft"></span><span id="cbError" class="cb-error" role="alert"></span><button type="button" class="cb-btn" id="cbBack" onclick="bcStep(-1)">Back</button><button type="button" class="cb-btn cb-primary" id="cbNext" onclick="bcStep(1)">Next</button><button type="button" class="cb-btn cb-publish" id="cbPublish" onclick="bcReview()">Review &amp; launch</button></footer>
    <input type="file" id="cbFile" accept="video/*,image/*" hidden onchange="bcUseFile(this.files[0]);this.value=''">`;
  root.addEventListener("click", (e) => { if (CB?.menu && !e.target.closest(".cb-menu")) { CB.menu = null; bcRenderTree(); } });
  document.body.appendChild(root);
}

function bcRender() {
  const root = document.getElementById("bvBuilderOverlay"); if (!CB || !root) return;
  const main = document.getElementById("cbMain"), body = main.parentElement, top = body.scrollTop;
  const focused = main.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  root.classList.toggle("cb-mapopen", CB.mapOpen);
  main.innerHTML = CB.level === "campaign" ? bcCampaignHtml() : CB.level === "adset" ? bcAdSetHtml() : bcAdHtml();
  if (CB.level === "adset" && bcMeta()) { bcPlaceAudienceControls(); bvScheduleReach(); }
  body.scrollTop = top;
  if (focused) main.querySelector(`[data-k="${focused}"]`)?.focus({ preventScroll: true });
  bcRenderTree(); bcRenderCrumb(); bcRenderAside();
  document.getElementById("cbBack").hidden = CB.level === "campaign";
  document.getElementById("cbNext").hidden = CB.level === "ad";
  document.getElementById("cbPublish").hidden = CB.level !== "ad";
  document.getElementById("cbDraft").textContent = CB.draftText || "";
  document.getElementById("cbError").textContent = CB.error || "";
}

// ── the list on the left ──
const bcCampaignTitle = () => CB.campaignName.trim() || `New ${bcWord()} campaign`;
function bcRow(kind, key, name, on) {
  const arg = `'${kind}','${key}'`, renaming = CB.renaming === kind + ":" + key, menu = CB.menu === kind + ":" + key;
  const ad = kind === "ad" ? bcAdById(key) : null;
  const items = kind === "campaign" ? [["Rename", "rename"]]
    : kind === "adset" ? [["Duplicate", "copy"], ["Duplicate several…", "many"], ["Rename", "rename"], ["Add an ad", "addad"], ...(bvAdSetRows.length > 1 ? [["Delete", "delete"]] : [])]
    : [["Duplicate", "copy"], ["Rename", "rename"], ...(bcAdsOf(ad.adset_uid).length > 1 ? [["Delete", "delete"]] : [])];
  return `<div class="cb-row cb-${kind}${on ? " on" : ""}${menu ? " open" : ""}"><i class="cb-ico" aria-hidden="true"></i>${renaming
    ? `<input id="cbRename" maxlength="120" value="${escH(name)}" aria-label="New name" onkeydown="if(event.key==='Enter')this.blur();if(event.key==='Escape'){CB.renaming=null;bcRenderTree()}" onblur="bcSaveName(this.value)">`
    : `<button type="button" class="cb-name" onclick="bcSelect(${arg})" ondblclick="bcDo(${arg},'rename')">${escH(name)}</button>
      <span class="cb-acts">${kind === "campaign" ? "" : `<button type="button" onclick="bcDo(${arg},'copy')" title="Duplicate" aria-label="Duplicate ${escH(name)}">⧉</button>`}<button type="button" onclick="event.stopPropagation();CB.menu=CB.menu==='${kind}:${key}'?null:'${kind}:${key}';bcRenderTree()" title="More" aria-label="More for ${escH(name)}" aria-expanded="${menu}">⋯</button></span>`}
    ${menu ? `<div class="cb-menu" role="menu">${items.map(([label, action]) => `<button type="button" role="menuitem" class="${action === "delete" ? "danger" : ""}" onclick="bcDo(${arg},'${action}')">${label}</button>`).join("")}</div>` : ""}</div>`;
}
function bcRenderTree() {
  const tree = document.getElementById("cbTree"); if (!CB || !tree) return;
  if (CB.renaming && document.activeElement?.id === "cbRename") return; // do not wipe the box while the person is typing
  tree.innerHTML = bcRow("campaign", "campaign", bcCampaignTitle(), CB.level === "campaign") + bvAdSetRows.map((r) =>
    bcRow("adset", r.uid, bvAdSetName(r), CB.level === "adset" && CB.setUid === r.uid)
    + bcAdsOf(r.uid).map((a, n) => bcRow("ad", a.id, a.name.trim() || `Ad ${n + 1}`, CB.level === "ad" && CB.adId === a.id)).join("")).join("");
}
function bcDo(kind, key, action) {
  CB.menu = null;
  if (action === "rename") { CB.renaming = kind + ":" + key; bcRenderTree(); const input = document.getElementById("cbRename"); input?.focus(); input?.select(); return; }
  if (action === "many") { bcOpenCopies(key); bcRenderTree(); return; }
  if (action === "addad") bcSelect("ad", bcAddAd(key).id);
  else if (action === "copy") {
    if (kind === "adset") bcSelect("adset", bcCopyAdSet(key).uid);
    else bcSelect("ad", bcCopyAd(key).id);
  } else if (action === "delete") {
    if (kind === "adset") {
      if (!confirm(`Delete "${bvAdSetName(bcSetByUid(key))}" and its ads?`) || !bcDeleteAdSet(key)) { bcRenderTree(); return; }
      bcSelect("adset", bvAdSetRows[0].uid);
    } else {
      const ad = bcAdById(key), uid = ad.adset_uid;
      if (!confirm(`Delete "${ad.name || "this ad"}"?`) || !bcDeleteAd(key)) { bcRenderTree(); return; }
      bcSelect("ad", bcAdsOf(uid)[0].id);
    }
  }
  bcChanged();
}
function bcSaveName(value) {
  if (!CB?.renaming) return;
  const [kind, key] = CB.renaming.split(":");
  CB.renaming = null;
  const name = String(value || "").trim();
  if (kind === "campaign") CB.campaignName = name;
  else if (name && kind === "adset") bcSetByUid(key).display_name = name;
  else if (name) bcAdById(key).name = name;
  bcRender(); bcChanged();
}
function bcOpenCopies(uid) {
  bvOpenSheet("cbCopies", `<button class="bv-modal-close" data-sheet-close onclick="bvCloseSheet('cbCopies')">✕</button>
    <div class="ph-title" style="margin-bottom:12px;">Duplicate "${escH(bvAdSetName(bcSetByUid(uid)))}"</div>
    <div class="field"><label>Number of copies</label><input type="number" id="cbCopyCount" min="1" max="20" value="1"></div>
    <div style="font-size:12px;color:var(--muted);margin-top:8px;">Each copy keeps the settings and ads, and is listed under the original.</div>
    <button type="button" class="btn btn-a btn-full" style="margin-top:16px;" onclick="bcMakeCopies('${uid}')">Duplicate</button>`, 420);
}
function bcMakeCopies(uid) {
  const count = Math.max(1, Math.min(20, Number(document.getElementById("cbCopyCount").value) || 1));
  let last = null;
  for (let n = 0; n < count; n++) last = bcCopyAdSet(uid);
  bvCloseSheet("cbCopies");
  bcSelect("adset", last.uid); bcChanged();
}

function bcRenderCrumb() {
  const el = document.getElementById("cbCrumb"); if (!CB || !el) return;
  const set = bcSetByUid(CB.setUid) || bvAdSetRows[0], count = bcAdsOf(set.uid).length;
  const part = (level, key, text) => `<button type="button" class="${CB.level === level ? "on" : ""}" onclick="bcSelect('${level}','${key}')">${escH(text)}</button>`;
  el.innerHTML = part("campaign", "campaign", bcCampaignTitle()) + "<i>›</i>" + part("adset", set.uid, bvAdSetName(set)) + "<i>›</i>" + part("ad", CB.level === "ad" ? CB.adId : bcAdsOf(set.uid)[0]?.id, CB.level === "ad" ? bcAdById(CB.adId)?.name || "Ad" : `${count} ${count === 1 ? "Ad" : "Ads"}`);
}

// ── the Facebook Page and dataset dropdowns ──
function bcAssetField(label, kind, current, handler, empty) {
  const list = bcAssetList(kind), choices = list.map((x) => [x.id, x.name || x.id]);
  if (!current || !choices.length) choices.unshift(["", CB.assetState === "loading" ? "Loading from Meta…" : choices.length ? "Choose one…" : empty]);
  const note = CB.assetState === "error" ? `<small>${escH(CB.assetError)} <a href="javascript:void(0)" onclick="CB.assetState='';bcLoadAssets();bcRender()">Try again</a></small>`
    : CB.assetState === "loading" ? "<small>Loading the full list from Meta…</small>" : "";
  return bcField(label, `<select data-k="${kind}" onchange="${handler}(this.value)">${bcOptions(current, choices)}</select>`) + note;
}
const bcPageField = () => bcAssetField("Facebook Page", "pages", bcPageId(), "bcChoosePage", "No Page found for this ad account")
  + (CB.assetState === "ready" && !bcAssetList("pages").length ? `<p class="cb-warn">This ad account has no Facebook Page you can use. Add one in Settings, Pages and datasets.</p>` : "<small>Applies to every ad in this campaign.</small>");
const bcDatasetField = (label) => bcAssetField(label, "pixels", bcPixelId(), "bcChooseDataset", "No dataset found for this ad account")
  + "<small>Applies to every ad set in this campaign.</small>";

// ── Campaign screen ──
function bcCampaignMetaHtml() {
  const products = CB.productsState === "loading" ? [["", "Loading your products…"]] : [["", "No product"], ...CB.products.map((p) => [p.id, p.product_name || "Unnamed product"])];
  const productNote = CB.productsState === "error" ? `<small>Could not load your products. <a href="javascript:void(0)" onclick="CB.productsState='loading';bcRender();bcLoadProducts()">Try again</a></small>`
    : CB.productsState === "ready" && !CB.products.length ? `<small>You have no active products yet. Add one in Catalog.</small>` : "";
  const accountChoices = (accountsList || []).map((a) => [a.id, a.nickname || a.name || a.meta_ad_account_id || "Ad account"]);
  return (accountChoices.length > 1 ? bcCard("Ad account", bcField("Build this campaign on", `<select data-k="acct" onchange="bcChooseAccount(this.value)">${bcOptions(activeAccountId, accountChoices)}</select>`)
    + "<small>Its Page, dataset and audiences are used. Changing it clears the ones from the old account.</small>") : "")
    + bcCard("Campaign name", `<input class="cb-i" data-k="cname" aria-label="Campaign name" maxlength="200" placeholder="New ${bcWord()} campaign" value="${escH(CB.campaignName)}" oninput="bcType('campaign','campaignName',this.value)">`)
    + bcCard("Campaign details", bcFixed("Buying type", "Auction")
      + bcField("Objective", `<select data-k="objective" onchange="bcChoose('campaign','objective',this.value)">${bcOptions(CB.objective, BC_GOALS.map((g) => [g.value, g.word]))}</select>`)
      + bcField("Product (optional)", `<select data-k="product" onchange="bcChoose('campaign','productId',this.value)">${bcOptions(CB.productId, products)}</select>`) + productNote)
    + bcCard("Budget", bcField("Budget strategy", `<select data-k="btype" onchange="bcChoose('campaign','budgetType',this.value)">${bcOptions(CB.budgetType, BC_BUDGETS)}</select>`)
      + `<small>${CB.budgetType === "cbo" ? "CBO (campaign budget): Meta spreads one budget across your ad sets." : CB.budgetType === "shared" ? "Each ad set keeps its own budget, and Meta may move part of it to another ad set in this campaign that is doing better." : "ABO (ad set budget): you set how much each ad set spends."}</small>`
      + bcFixed("Daily budget", CB.budgetType === "cbo" ? "The ad set budgets added together" : "Typed on each Ad set screen")
      + bcFixed("Bid strategy", "Highest volume, or a cost goal set on the Ad set screen"))
    + bcCard(`A/B test ${bcSoon}`, "", "<span>Off</span>", "cb-off")
    + bcCard(`Audience segment reporting ${bcSoon}`, bcFixed("Engaged and existing customers", "Not defined"), "", "cb-off")
    + bcCard("Special ad categories", bcField("Category", `<select data-k="category" ${bcProductCategory() ? "disabled" : ""} onchange="bcChoose('campaign','specialCategory',this.value)">${bcOptions(bcCategory(), BC_CATEGORIES)}</select>`)
      + `<small>${bcProductCategory() ? "Set by the product you chose." : "Meta requires this for ads about money products, jobs, housing, or social issues and politics."}${bcLimited() ? " Meta limits targeting for this category: see the Ad set screen." : ""}</small>`);
}

// ── Ad set screen ──
function bcAdSetMetaHtml() {
  const row = bcSetByUid(CB.setUid), i = bvAdSetRows.indexOf(row), dest = bcDest(), website = dest === "website", fixed = bvFixedOptimizationLabel(bcIsWa()), account = bcAccount();
  const pageNumber = bcPageInfo()?.whatsapp_number || "";
  const numberHint = pageNumber && pageNumber !== CB.whatsappNumber ? `<button type="button" class="cb-link" onclick="bcChoose('campaign','whatsappNumber','${escH(pageNumber)}')">Use ${escH(pageNumber)}</button>` : "";
  const sales = CB.objective === "OUTCOME_SALES", goal = row.optimization_goal || "OFFSITE_CONVERSIONS", audiences = CB.audiences;
  const audienceNote = CB.audienceState === "error" ? `<small>${escH(CB.audienceError)} <a href="javascript:void(0)" onclick="CB.audienceState='';bcLoadAudiences();bcRender()">Try again</a></small>` : "";
  const savedList = !audiences ? [["", CB.audienceState === "error" ? "Not available" : "Loading your saved audiences…"]]
    : [["", audiences.saved?.length ? "Choose a saved audience…" : audiences.saved ? "No saved audiences in this ad account" : "Meta did not return saved audiences"], ...(audiences.saved || []).map((a) => [a.id, a.name])];
  const limited = bcLimited(), lock = limited ? "disabled" : "";
  return (limited ? `<p class="cb-notice">Special ad category: this ad set will use ages 18 to 65+ and all genders, without detailed targeting. Any city you add is widened to at least 25 km.</p>` : "") + bcCard("Ad set name", `<input class="cb-i" data-k="sname" aria-label="Ad set name" maxlength="120" placeholder="${escH(row.label)}" value="${escH(row.display_name)}" oninput="bcType('set','display_name',this.value)">`)
    + bcCard("Customer life cycle strategy", website && sales ? bcRadio("life", row.lifecycle !== "new_customers", "Get conversions from all audiences", "Usually a lower cost per result.", "bcChoose('set','lifecycle','broad')") + bcRadio("life", row.lifecycle === "new_customers", "Acquire new customers", "Meta leaves out your existing customers. Cost per result may be higher.", "bcChoose('set','lifecycle','new_customers')") : "<small>This choice is for website sales campaigns.</small>")
    + bcCard("Conversion", bcField("Conversion location", `<select data-k="dest" onchange="bcChoose('campaign','destination',this.value)">${bcOptions(dest, bcAllowedDests().map((d) => [d, BC_DEST_NAME[d]]))}</select>`)
      + (bcIsWa() ? bcField("WhatsApp number", `<input data-k="wa" inputmode="tel" placeholder="e.g. 2348012345678" value="${escH(CB.whatsappNumber)}" oninput="bcType('campaign','whatsappNumber',this.value)">`) + numberHint : "")
      + bcField("Performance goal", fixed ? `<input value="${escH(fixed)}" disabled>` : `<select data-k="goal" onchange="bcChoose('set','optimization_goal',this.value)">${bcOptions(goal, BC_GOAL_OPTIONS)}</select>`)
      + (goal === "VALUE" && !fixed ? "<small>Meta can only do this when your purchase events send an amount.</small>" : "")
      + (website ? bcDatasetField("Dataset") : "")
      + (bcTracksEvent() ? bcField("Conversion event", `<select data-k="event" onchange="bcChoose('set','conversion_event',this.value)">${bcOptions(row.conversion_event || (sales ? "PURCHASE" : "LEAD"), BC_EVENTS)}</select>`) : "")
      + (bcCanSetAttribution(row) ? bcField("Attribution", `<select data-k="attribution" onchange="bcChoose('set','attribution',this.value)">${bcOptions(row.attribution || "", BC_ATTRIBUTION)}</select>`) : website ? bcFixed("Attribution", "Meta's standard setting for this goal") : "")
      + bcField("Cost per result goal (₦, optional)", `<input data-k="cost" type="number" min="1" placeholder="None" value="${row.bid_strategy === "COST_CAP" ? escH(row.bid_amount_naira) : ""}" onchange="bcCostGoal(this.value)">`)
      + "<small>Conversion location applies to every ad set in this campaign.</small>")
    + bcCard(`Dynamic creative ${bcSoon}`, "", '<i class="cb-switch"></i>', "cb-off")
    + bcCard("Budget and schedule", bcField("Daily budget (₦)", `<input data-k="budget" type="number" min="100" step="100" value="${escH(row.budget_naira)}" oninput="bcType('set','budget_naira',this.value)">`)
      + `<div class="cb-2">${bcField("Start date and time", `<input data-k="start" type="datetime-local" value="${escH(CB.scheduled)}" onchange="bcType('campaign','scheduled',this.value)">`)}${bcField("End date and time", `<input data-k="end" type="datetime-local" value="${escH(CB.endDate)}" onchange="bcType('campaign','endDate',this.value)">`)}</div>`
      + `<label class="cb-check"><input type="checkbox" data-k="paused" ${CB.paused ? "checked" : ""} onchange="bcChoose('campaign','paused',this.checked)"> Create the campaign paused</label><small>Dates apply to every ad set in this campaign.</small>`)
    + bcCard("Audience", bcField("Use a saved audience", `<select data-k="saved" ${audiences?.saved?.length && !limited ? "" : "disabled"} onchange="bcApplySavedAudience(this.value)">${bcOptions("", limited ? [["", "Meta does not allow saved audiences for this category"]] : savedList)}</select>`) + audienceNote + `<strong class="cb-sub">Strict limits</strong>`
      + `<button type="button" class="cb-expand" data-k="loc" onclick="CB.openLoc=!CB.openLoc;bcRender()" aria-expanded="${CB.openLoc}"><span><b>Locations</b><span>${escH(bvPlacesLabel(row))}</span></span><i>✎</i></button><div id="cbLoc" ${CB.openLoc ? "" : "hidden"}></div>`
      + bcFixed("Minimum age", limited ? "18" : String(row.age_min)) + bvLanguagesHtml(row, i) + bvAudiencePickerHtml(row, i, "excluded_custom_audiences", "Exclude custom audiences", audiences?.custom)
      + `<strong class="cb-sub">Suggestions for Meta</strong>` + bvAudiencePickerHtml(row, i, "custom_audiences", "Include custom audiences", audiences?.custom)
      + `<div class="cb-3">${bcField("Age from", `<input data-k="amin" type="number" min="13" max="65" ${lock} value="${limited ? 18 : escH(row.age_min)}" onchange="bcChoose('set','age_min',this.value)">`)}${bcField("Age to", `<input data-k="amax" type="number" min="13" max="65" ${lock} value="${limited ? 65 : escH(row.age_max)}" onchange="bcChoose('set','age_max',this.value)">`)}${bcField("Gender", `<select data-k="gender" ${lock} onchange="bcChoose('set','gender',this.value)">${bcOptions(limited ? "all" : row.gender, [["all", "All"], ["male", "Men"], ["female", "Women"]])}</select>`)}</div>`
      + (limited ? bcFixed("Detailed targeting", "Not used for this special ad category") : `<button type="button" class="cb-expand" data-k="aud" onclick="CB.openAud=!CB.openAud;bcRender()" aria-expanded="${CB.openAud}"><span><b>Detailed targeting</b><span>${escH(bvAudienceCount(row) ? bvAudienceLabel(row) : "All demographics, interests and behaviours")}</span></span><i>✎</i></button><div id="cbAud" ${CB.openAud ? "" : "hidden"}></div>`)
      + "<small>To save an audience for reuse, make it in Meta Ads Manager: Meta does not let other apps create saved audiences. It then appears at the top of this list.</small>")
    + bcCard("Placements", bcRadio("place", !row.place_manual, "Advantage+ placements", "Meta chooses where the ad shows.", `bvPlaceSetMode(${i}, false)`) + bcRadio("place", !!row.place_manual, "Choose places myself", "", `bvPlaceSetMode(${i}, true)`)
      + (row.place_manual ? bvPlacementsHtml(row, i) : "")
      + bcField("Devices", `<select data-k="devices" onchange="bcChoose('set','device_platforms',this.value?this.value.split(','):[])">${bcOptions((row.device_platforms || []).join(","), [["", "Meta's usual setting"], ["mobile", "Mobile only"], ["desktop", "Desktop only"], ["mobile,desktop", "Mobile and desktop"]])}</select>`));
}
// the location and "who should see it" controls come from 07-audience-placements.js and open from their rows
function bcPlaceAudienceControls() {
  const row = bcSetByUid(CB.setUid), holder = document.createElement("div");
  holder.innerHTML = bvGeoAudienceHtml(row, bvAdSetRows.indexOf(row));
  const location = holder.querySelector(".bv-geo"); if (location) document.getElementById("cbLoc").appendChild(location);
  document.getElementById("cbAud")?.append(...holder.children); // not shown for categories that cannot use it
}

// ── Ad screen ──
function bcAdHtml() {
  const ad = bcAdById(CB.adId), account = bcAccount(), dest = bcDest(), kind = ad.reuse?.asset_type === "carousel" ? "carousel" : ad.reuse?.asset_type === "post" ? "post" : "single";
  const words = (key, label, max, placeholder, area) => bcField(label, area ? `<textarea data-k="${key}" rows="3" maxlength="${max}" placeholder="${placeholder}" oninput="bcType('ad','${key}',this.value)">${escH(ad[key])}</textarea>` : `<input data-k="${key}" maxlength="${max}" placeholder="${placeholder}" value="${escH(ad[key])}" oninput="bcType('ad','${key}',this.value)">`);
  return bcCard("Ad name", `<input class="cb-i" data-k="name" aria-label="Ad name" maxlength="120" value="${escH(ad.name)}" oninput="bcType('ad','name',this.value)">`)
    + (bcMeta() ? bcCard("Identity", bcPageField()
      + bcFixed("Instagram profile", "Use Facebook Page") + (bcIsWa() ? bcFixed("WhatsApp number", CB.whatsappNumber || "Type it on the Ad set screen") : "")) : "")
    + bcCard("Ad setup", `<select class="cb-i" data-k="setup" aria-label="How do you want to make this ad?" onchange="if(this.value==='post'){bcOpenPicker('post')}else if(bcAdById(CB.adId).reuse&&bcAdById(CB.adId).reuse.asset_type==='post'){bcRemoveCreative()}">${bcOptions(kind === "post" ? "post" : "new", [["new", "Create ad"], ["post", "Use existing posts or a Post ID"]])}</select><strong class="cb-sub">Format</strong>`
      + bcRadio("format", kind === "single", "Single image or video", "", "bcOpenPicker()") + bcRadio("format", kind === "carousel", "Carousel", "", "bcOpenPicker('carousel')") + bcRadio("format", false, "Catalog", "", null))
    + bcCard("Ad creative", `<div class="cb-pick"><button type="button" class="cb-btn cb-primary" onclick="bcOpenPicker()">Choose from your vault</button><button type="button" class="cb-btn" onclick="document.getElementById('cbFile').click()">Upload video or picture</button><button type="button" class="cb-btn" onclick="bcOpenPicker('post')">Use a post or Post ID</button></div>${bcChosenHtml(ad)}`
      + words("primary_text", "Primary text", 2000, "Tell people what your ad is about", true) + words("headline", "Headline", 255, "Short bold hook") + (bcSnapOn() ? "<small>Snapchat shows up to 34 characters of the headline.</small>" : "") + words("description", "Description", 255, "Line under the headline")
      + (dest === "website" ? bcField("Call to action", `<select data-k="cta" onchange="bcChoose('ad','cta_type',this.value)">${bcOptions(ad.cta_type, BC_CTAS)}</select>`) : bcFixed("Call to action", dest === "form" ? "Sign up" : "Meta's message button"))
      + (bcIsWa() ? words("wa_greeting", "WhatsApp greeting (optional)", 300, "What the customer sees when the chat opens", true) + words("wa_prefill", "Pre-filled message (optional)", 500, "Already typed for the customer", true) : ""), "", "cb-creative")
    + bcCard("Destination", bcFixed("Main destination", BC_DEST_NAME[dest]) + (dest === "website" ? bcField("Website link", `<input data-k="url" type="url" placeholder="https://" value="${escH(CB.landingUrl)}" oninput="bcType('campaign','landingUrl',this.value)">`) + "<small>The link applies to every ad in this campaign.</small>" : "<small>Change it on the Ad set screen.</small>"))
    + (bcMeta() ? bcCard("Tracking", bcDatasetField("Website events") + bcFixed("URL parameters", "Added by Revora automatically")) : "");
}

// ── the right-hand panel ──
function bcRenderAside() {
  const el = document.getElementById("cbAside"); if (!CB || !el) return;
  if (CB.level === "campaign") {
    const sets = bvAdSetRows.length, ads = CB.ads.length;
    el.innerHTML = bcCard("", `<strong>Campaign summary</strong><span class="cb-muted">${bcWord()}. ${sets} ad set${sets === 1 ? "" : "s"}. ${ads} ad${ads === 1 ? "" : "s"}. Nothing is published yet.</span>`);
  } else if (CB.level === "adset") {
    const row = bcSetByUid(CB.setUid);
    el.innerHTML = bcCard("", `<strong>Estimated audience size</strong><div class="bv-reach" data-uid="${row.uid}">${bvReachHtml(row)}</div>`);
  } else {
    const ad = bcAdById(CB.adId), dest = bcDest(), account = bcAccount();
    const button = dest === "website" ? (BC_CTAS.find((c) => c[0] === ad.cta_type) || BC_CTAS[0])[1] : dest === "form" ? "Sign up" : "Send message";
    el.innerHTML = bcCard("", `<strong>Ad preview</strong><div class="cb-preview"><div class="cb-previewtop"><b>${escH(bcPageInfo()?.name || account?.nickname || "Your Page")}</b><small>Sponsored</small><p>${escH(ad.primary_text || "Your primary text shows here.")}</p></div><div class="cb-previewmedia">${bcMediaHtml(ad, "cb-previewpic") || "Add media to see your ad"}</div><div class="cb-previewfoot"><span><b>${escH(ad.headline || "Your headline")}</b><small>${escH(ad.description)}</small></span><i>${escH(button)}</i></div></div>${ad.file && ad.file.type.startsWith("image/") ? `<button type="button" class="cb-btn cb-small" onclick="bcMetaPreview()">See Meta's preview</button>` : ""}`);
  }
}

// Where the campaign runs decides what is shown: Meta settings only when Meta is chosen, plus a Snapchat card when Snapchat is chosen.
function bcCampaignHtml() {
  const where = window.bvWhereCard ? bvWhereCard() : "";
  if (bcMeta()) return where + bcCampaignMetaHtml() + (bcSnapOn() && window.bvSnapCard ? bvSnapCard() : "");
  return where + (window.bvSnapOnlyCampaignHtml ? bvSnapOnlyCampaignHtml() : "");
}
function bcAdSetHtml() {
  if (bcMeta()) return bcAdSetMetaHtml();
  const row = bcSetByUid(CB.setUid);
  return bcCard("Ad set name", `<input class="cb-i" data-k="setname" aria-label="Ad set name" maxlength="120" value="${escH(row.display_name || "")}" oninput="bcType('set','display_name',this.value)">`)
    + bcCard("Snapchat", "<small>Snapchat chooses where the ad shows. The budget, country, ages and goal are on the Campaign screen. Tap Next to add your ads.</small>");
}
