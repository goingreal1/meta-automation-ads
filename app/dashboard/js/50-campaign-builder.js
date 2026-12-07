// Revora dashboard: CAMPAIGN BUILDER (state, ad sets and ads, drafts, review and launch).
// A new campaign is Campaign > Ad set > Ad, like Meta Ads Manager. Everything is a draft inside Revora until Launch,
// which publishes the originals and the copies together. The screens are in 51-campaign-screens.js, the creative
// picker in 52-campaign-creative.js, and location / audience / placement controls in 07-audience-placements.js.

let bvAdSetRows = []; // the campaign's ad sets, in the order shown (also used by 07-audience-placements.js)
let CB = null; // the campaign being built, or null when the builder is closed

const BC_GOALS = [
  { value: "OUTCOME_AWARENESS", word: "Awareness", icon: "📣", desc: "Reach as many people as possible" },
  { value: "OUTCOME_TRAFFIC", word: "Traffic", icon: "👆", desc: "Drive clicks to your link" },
  { value: "OUTCOME_ENGAGEMENT", word: "Engagement", icon: "💬", desc: "Likes, comments, shares on the post" },
  { value: "OUTCOME_LEADS", word: "Leads", icon: "🎯", desc: "People who sign up or message you" },
  { value: "OUTCOME_SALES", word: "Sales", icon: "🛒", desc: "Drive purchases. WhatsApp ads always use this" },
];
// where customers can go, for each goal
const BC_DESTS_BY_GOAL = {
  OUTCOME_SALES: ["whatsapp", "website", "messenger", "instagram"],
  OUTCOME_LEADS: ["form", "messenger", "instagram", "website"],
  OUTCOME_ENGAGEMENT: ["website", "messenger", "instagram"],
  OUTCOME_TRAFFIC: ["website"],
  OUTCOME_AWARENESS: ["website"],
};
const BC_DEST_NAME = { whatsapp: "WhatsApp chat", website: "Website", messenger: "Messenger chat", instagram: "Instagram message", form: "Instant form" };
const BC_GOAL_OPTIONS = [["OFFSITE_CONVERSIONS", "Maximise number of conversions"], ["VALUE", "Maximise value of conversions"], ["LANDING_PAGE_VIEWS", "Maximise number of landing page views"], ["LINK_CLICKS", "Maximise number of link clicks"], ["REACH", "Maximise daily unique reach"], ["IMPRESSIONS", "Maximise number of impressions"]];
const BC_EVENTS = [["PURCHASE", "Purchase"], ["ADD_TO_CART", "Add to cart"], ["INITIATED_CHECKOUT", "Initiate checkout"], ["ADD_PAYMENT_INFO", "Add payment info"], ["ADD_TO_WISHLIST", "Add to wishlist"], ["CONTENT_VIEW", "View content"], ["SEARCH", "Search"], ["LEAD", "Lead"], ["COMPLETE_REGISTRATION", "Complete registration"], ["CONTACT", "Contact"], ["SCHEDULE", "Schedule"], ["SUBMIT_APPLICATION", "Submit application"], ["SUBSCRIBE", "Subscribe"], ["START_TRIAL", "Start trial"]];
const BC_ATTRIBUTION = [["", "Meta's standard setting"], ["click7", "7-day click"], ["click1", "1-day click"], ["click7_view1", "7-day click, 1-day view"], ["click1_view1", "1-day click, 1-day view"]];
const BC_CATEGORIES = [["", "None"], ["FINANCIAL_PRODUCTS_SERVICES", "Financial products and services"], ["EMPLOYMENT", "Employment"], ["HOUSING", "Housing"], ["ISSUES_ELECTIONS_POLITICS", "Social issues, elections or politics"]];
const BC_LIMITED_CATEGORIES = ["FINANCIAL_PRODUCTS_SERVICES", "EMPLOYMENT", "HOUSING"]; // Meta limits their targeting
const BC_BUDGETS = [["abo", "ABO: budget on each ad set"], ["cbo", "CBO: one budget for the campaign"], ["shared", "ABO with sharing: Meta may move budget between ad sets"]];
const BC_CTAS = [["SHOP_NOW", "Shop now"], ["LEARN_MORE", "Learn more"], ["ORDER_NOW", "Order now"]];

// Where this campaign runs: ["meta"], ["snapchat"], or both. Chosen on the "Where do you want to launch?" screen (61-campaign-platforms.js).
const bcMeta = () => !CB || (CB.platforms || ["meta"]).includes("meta");
const bcSnapOn = () => !!CB && (CB.platforms || []).includes("snapchat");
const bcWord = () => (BC_GOALS.find((g) => g.value === CB?.objective) || BC_GOALS[4]).word;
const bcDest = () => CB?.destination || "whatsapp";
const bcIsWa = () => bcDest() === "whatsapp";
const bcUid = (p) => p + "_" + Math.random().toString(36).slice(2, 10);
const bcAccount = () => (accountsList || []).find((a) => a.id === activeAccountId) || null;
const bcProduct = () => (CB?.products || []).find((p) => p.id === CB.productId) || null;

// ── names, ad sets and ads ──
const bvAdSetName = (row) => (row.display_name || "").trim() || row.label;
const bcSetByUid = (uid) => bvAdSetRows.find((r) => r.uid === uid) || null;
const bcAdById = (id) => CB.ads.find((a) => a.id === id) || null;
const bcAdsOf = (uid) => CB.ads.filter((a) => a.adset_uid === uid);

// "Lagos" -> "Lagos 2" -> "Lagos 3": the first name not already used
function bcNextName(base, used) {
  base = (base || "").trim();
  if (!base) return "";
  const taken = new Set(used.map((n) => String(n || "").trim().toLowerCase()).filter(Boolean));
  if (!taken.has(base.toLowerCase())) return base;
  const stem = base.replace(/\s+\d+$/, "");
  if (!taken.has(stem.toLowerCase())) return stem;
  for (let n = 2; n < 1000; n++) if (!taken.has(`${stem} ${n}`.toLowerCase())) return `${stem} ${n}`;
  return base;
}
// "Lagos" -> "Lagos - Copy" -> "Lagos - Copy 2"
function bcCopyName(base, used) {
  const stem = String(base || "").replace(/\s*-\s*Copy(\s+\d+)?$/i, "").trim();
  return stem ? bcNextName(stem.slice(0, 110) + " - Copy", used) : "";
}
// a new copy goes after the original and after the copies already under it
function bcAfterCopies(list, at, idOf) {
  const family = new Set([idOf(list[at])]);
  let end = at + 1;
  while (end < list.length && list[end].copy_of && family.has(list[end].copy_of)) { family.add(idOf(list[end])); end++; }
  return end;
}
const bcRelabel = () => bvAdSetRows.forEach((r, i) => { r.label = `Ad Set ${i + 1}`; });

function bcNewAdSet() {
  return {
    uid: bcUid("set"), label: "Ad Set 1", display_name: "", budget_naira: 5000, age_min: 25, age_max: 65, gender: "all", geo_type: "nationwide", states: [], cities: [], city_radius: 17,
    presets: [], interests: [], placements: [], place_manual: false, placement_preset: "", device_platforms: [], bid_strategy: "LOWEST_COST_WITHOUT_CAP", bid_amount_naira: "",
    billing_event: "IMPRESSIONS", optimization_goal: "OFFSITE_CONVERSIONS", advantage_audience: true,
    lifecycle: "broad", conversion_event: "", attribution: "", custom_audiences: [], excluded_custom_audiences: [], locales: [],
  };
}
// A product that carries a special ad category keeps it: the declaration cannot be switched off here.
const bcProductCategory = () => { const c = String(bcProduct()?.special_ad_category || "").toUpperCase(); return BC_CATEGORIES.some(([v]) => v && v === c) ? c : ""; };
const bcCategory = () => bcProductCategory() || CB?.specialCategory || "";
const bcLimited = () => BC_LIMITED_CATEGORIES.includes(bcCategory());
// which website settings apply to an ad set (the launch sends only the ones that do)
const bcTracksEvent = () => bcDest() === "website" && (CB.objective === "OUTCOME_SALES" || CB.objective === "OUTCOME_LEADS");
const bcCanSetAttribution = (row) => bcDest() === "website" && CB.objective === "OUTCOME_SALES" && (row.optimization_goal || "OFFSITE_CONVERSIONS") === "OFFSITE_CONVERSIONS";
function bcMetaSettings(row) {
  return {
    ...(row.custom_audiences?.length ? { custom_audiences: row.custom_audiences } : {}),
    ...(row.excluded_custom_audiences?.length ? { excluded_custom_audiences: row.excluded_custom_audiences } : {}),
    ...(row.locales?.length ? { locales: row.locales } : {}),
    ...(bcTracksEvent() && row.conversion_event ? { conversion_event: row.conversion_event } : {}),
    ...(bcCanSetAttribution(row) && row.attribution ? { attribution: row.attribution } : {}),
    ...(bcDest() === "website" && CB.objective === "OUTCOME_SALES" && row.lifecycle === "new_customers" ? { lifecycle: "new_customers" } : {}),
  };
}

// ── the Facebook Page and dataset ──
// A campaign starts with the ad account's saved Page and dataset and may pick others. CB.pageId and CB.pixelId stay
// empty while the saved ones are used.
const bcDigits = (v) => String(v || "").replace(/\D/g, "");
const bcPageId = () => CB?.pageId || bcDigits(bcAccount()?.fb_page_id);
const bcPixelId = () => CB?.pixelId || bcDigits(bcAccount()?.meta_pixel_id);
// what Meta returned, plus the saved choice so it never disappears from the list
function bcAssetList(kind) {
  const account = bcAccount(), list = [...(CB.assets?.[kind] || [])];
  const saved = kind === "pages" ? { id: bcDigits(account?.fb_page_id), name: account?.fb_page_name, whatsapp_number: account?.whatsapp_number }
    : { id: bcDigits(account?.meta_pixel_id), name: account?.pixel_name };
  if (saved.id && !list.some((x) => x.id === saved.id)) list.unshift(saved);
  return list;
}
const bcPageInfo = () => bcAssetList("pages").find((p) => p.id === bcPageId()) || null;
const bcPixelInfo = () => bcAssetList("pixels").find((p) => p.id === bcPixelId()) || null;
async function bcLoadAssets() {
  const mine = CB;
  if (!mine || mine.assetState === "loading" || mine.assetState === "ready") return;
  mine.assetState = "loading";
  const r = activeAccountId ? await sbFn("verify-ad-account-connection", { ad_account_id: activeAccountId }) : { error: "Pick an ad account first." };
  if (CB !== mine) return;
  mine.assetState = r?.success ? "ready" : "error";
  mine.assets = r?.success ? { pages: r.pages || [], pixels: r.pixels || [] } : null;
  mine.assetError = r?.success ? "" : r?.error || "Meta did not return your Pages and datasets.";
  bcRender();
}
function bcChoosePage(id) {
  const before = bcPageInfo()?.whatsapp_number || "";
  CB.pageId = id === bcDigits(bcAccount()?.fb_page_id) ? "" : id;
  // the WhatsApp number follows the Page, unless the person typed their own
  if (!CB.whatsappNumber || CB.whatsappNumber === before) CB.whatsappNumber = bcPageInfo()?.whatsapp_number || "";
  CB.error = ""; bcRender(); bcChanged();
}
function bcChooseDataset(id) {
  CB.pixelId = id === bcDigits(bcAccount()?.meta_pixel_id) ? "" : id;
  CB.error = ""; bcRender(); bcChanged();
}

// The ad account the campaign is built on. It starts on the one picked in Ads Manager (or the dashboard); changing it clears what belongs to
// the old account (Page, dataset, audiences) and reads the new account's lists.
function bcChooseAccount(id) {
  if (!CB || !id || id === activeAccountId || !accountsList.some((a) => a.id === id)) return;
  activeAccountId = id;
  ["acctSelector", "acctSelectorMobile"].forEach((sid) => { const el = document.getElementById(sid); if (el) el.value = id; });
  Object.assign(CB, { pageId: "", pixelId: "", assets: null, assetState: "", assetError: "", audiences: null, audienceState: "", audienceError: "" });
  for (const r of bvAdSetRows) { r.custom_audiences = []; r.excluded_custom_audiences = []; }
  CB.error = ""; bcLoadAssets(); bcLoadAudiences(); bcRender(); bcChanged();
}

// ── the ad account's audiences ──
async function bcLoadAudiences() {
  const mine = CB;
  if (!mine || mine.audienceState === "loading" || mine.audienceState === "ready") return;
  mine.audienceState = "loading";
  const r = activeAccountId ? await sbFn("ads-manager", { action: "audience_options", ad_account_id: activeAccountId }).catch((e) => ({ error: e.message })) : { error: "Pick an ad account first." };
  if (CB !== mine) return;
  mine.audienceState = r?.ok ? "ready" : "error";
  mine.audiences = r?.ok ? { custom: r.custom, saved: r.saved } : null;
  mine.audienceError = r?.ok ? "" : r?.error || "Meta did not return your audiences.";
  bcRender();
}
// A saved audience is a ready-made set of choices. What the builder can hold is copied into the ad set, and the person
// is told about anything that could not be copied.
function bcApplySavedAudience(id) {
  const saved = (CB.audiences?.saved || []).find((a) => a.id === id), row = bcSetByUid(CB.setUid);
  if (!saved || !row) return;
  const t = saved.targeting || {}, missed = [];
  if (t.age_min) row.age_min = t.age_min;
  if (t.age_max) row.age_max = t.age_max;
  row.gender = t.genders?.length === 1 ? (t.genders[0] === 1 ? "male" : "female") : "all";
  const named = (list) => (list || []).map((x) => ({ id: String(x.id), name: x.name || (CB.audiences.custom || []).find((c) => c.id === String(x.id))?.name || "Audience " + x.id }));
  row.custom_audiences = named(t.custom_audiences);
  row.excluded_custom_audiences = named(t.excluded_custom_audiences);
  row.locales = (t.locales || []).map((key) => ({ key: Number(key), name: "Language " + key }));
  const groups = t.flexible_spec || [], first = groups[0] || {};
  row.presets = [];
  row.interests = [...(first.interests || []), ...(first.behaviors || [])].map((x) => ({ id: String(x.id), name: x.name || String(x.id) }));
  if (first.behaviors?.length) missed.push("behaviours (check Detailed targeting)");
  if (groups.length > 1 || Object.keys(first).some((k) => k !== "interests" && k !== "behaviors")) missed.push("some detailed targeting");
  if (t.exclusions) missed.push("detailed exclusions");
  const geo = t.geo_locations || {};
  const states = (geo.regions || []).map((r) => BV_NG_STATES.find((s) => s.value.toLowerCase() === String(r.name || "").replace(/ state$/i, "").toLowerCase())?.value).filter(Boolean);
  const cities = (geo.cities || []).filter((c) => !c.country || c.country === "NG").map((c) => ({ key: String(c.key), name: c.name || String(c.key), region: c.region || "" }));
  const countries = geo.countries || [];
  if (states.length === (geo.regions || []).length && cities.length === (geo.cities || []).length && countries.every((c) => c === "NG")) {
    row.geo_type = states.length || cities.length ? "states" : "nationwide";
    row.states = states; row.cities = cities;
  } else if (!(geo.regions || []).length && !(geo.cities || []).length && countries.length) {
    row.geo_type = "countries"; row.countries = countries.filter((c) => /^[A-Z]{2}$/.test(c));
  } else missed.push("its locations");
  bcRender(); bcChanged();
  bvToast(missed.length ? `"${saved.name}" applied, except ${missed.join(", ")}. Check this ad set before launching.` : `"${saved.name}" applied.`, missed.length ? "err" : "ok");
}
function bcNewAd(uid) {
  return { id: bcUid("ad"), adset_uid: uid, name: bcNextName(`New ${bcWord()} ad`, bcAdsOf(uid).map((a) => a.name)), file: null, reuse: null, fit: null, primary_text: "", headline: "", description: "", cta_type: "SHOP_NOW", wa_greeting: "", wa_prefill: "" };
}

function bcAddAd(uid) {
  const ad = bcNewAd(uid), mine = bcAdsOf(uid);
  CB.ads.splice(mine.length ? CB.ads.indexOf(mine[mine.length - 1]) + 1 : CB.ads.length, 0, ad);
  return ad;
}
// one copy of an ad, in the same ad set, directly under the original
function bcCopyAd(id) {
  const src = bcAdById(id); if (!src) return null;
  const copy = { ...src, id: bcUid("ad"), copy_of: src.id, name: bcCopyName(src.name, bcAdsOf(src.adset_uid).map((a) => a.name)) };
  const mine = bcAdsOf(src.adset_uid), end = bcAfterCopies(mine, mine.indexOf(src), (a) => a.id);
  CB.ads.splice(CB.ads.indexOf(mine[end - 1]) + 1, 0, copy);
  return copy;
}
// one copy of an ad set with its settings and ads, directly under the original
function bcCopyAdSet(uid, name, changes) {
  const at = bvAdSetRows.findIndex((r) => r.uid === uid); if (at < 0) return null;
  const src = bvAdSetRows[at];
  // a full copy, so changing the copy's cities, interests or placements never changes the original
  const copy = { ...JSON.parse(JSON.stringify(src)), ...(changes || {}), uid: bcUid("set"), copy_of: src.uid, display_name: name || bcCopyName(bvAdSetName(src), bvAdSetRows.map(bvAdSetName)) };
  bvAdSetRows.splice(bcAfterCopies(bvAdSetRows, at, (r) => r.uid), 0, copy);
  bcRelabel();
  const twins = new Map();
  for (const ad of bcAdsOf(src.uid)) {
    const twin = { ...ad, id: bcUid("ad"), adset_uid: copy.uid, copy_of: twins.get(ad.copy_of) || null };
    twins.set(ad.id, twin.id);
    CB.ads.push(twin);
  }
  return copy;
}
function bcDeleteAdSet(uid) {
  if (bvAdSetRows.length < 2) return false;
  bvAdSetRows = bvAdSetRows.filter((r) => r.uid !== uid);
  CB.ads = CB.ads.filter((a) => a.adset_uid !== uid);
  bcRelabel();
  return true;
}
function bcDeleteAd(id) {
  const ad = bcAdById(id); if (!ad || bcAdsOf(ad.adset_uid).length < 2) return false;
  CB.ads = CB.ads.filter((a) => a.id !== id);
  return true;
}

// ── campaign settings ──
function bcAllowedDests() { return BC_DESTS_BY_GOAL[CB.objective] || BC_DESTS_BY_GOAL.OUTCOME_SALES; }
function bcSetObjective(value) {
  CB.objective = value;
  if (!bcAllowedDests().includes(CB.destination)) CB.destination = bcAllowedDests()[0];
  if (!bcMeta()) CB.destination = "website"; // Snapchat sends people to a website
}
// picking a product fills what is still empty: where customers go, and the ad words saved on the product
function bcSetProduct(id) {
  CB.productId = id || "";
  const p = bcProduct(); if (!p) return;
  const wanted = p.destination_type === "whatsapp" ? "whatsapp" : "website";
  if (bcAllowedDests().includes(wanted)) CB.destination = wanted;
  if (!bcMeta()) CB.destination = "website";
  if (!CB.whatsappNumber && p.whatsapp_number) CB.whatsappNumber = p.whatsapp_number;
  if (!CB.landingUrl && p.landing_page_url) CB.landingUrl = p.landing_page_url;
  for (const ad of CB.ads) {
    ad.primary_text = ad.primary_text || p.ad_primary_text || "";
    ad.headline = ad.headline || p.ad_headline || "";
    ad.description = ad.description || p.ad_description || "";
    if (p.ad_cta_type) ad.cta_type = p.ad_cta_type;
  }
}
async function bcLoadProducts() {
  const mine = CB;
  let list = null;
  try { list = await sbQuery("products", "is_active=eq.true&select=id,product_name,special_ad_category,destination_type,landing_page_url,whatsapp_number,ad_primary_text,ad_headline,ad_description,ad_cta_type&order=product_name.asc"); } catch (e) { console.error("builder products", e); }
  if (CB !== mine) return;
  CB.productsState = Array.isArray(list) ? "ready" : "error";
  CB.products = Array.isArray(list) ? list : [];
  bcRender();
}

// ── open and close ──
// "+ New campaign" opens the platform screen first; choosing where to launch brings up the objective screen below.
let BC_GATE = { platforms: ["meta"] };
function bvOpenObjectiveGateModal(platforms) {
  if (!platforms) { if (window.bvOpenPlatformGate) return window.bvOpenPlatformGate(); platforms = ["meta"]; }
  document.getElementById("bvObjectiveGateOverlay")?.remove();
  BC_GATE = { platforms };
  const snap = platforms.includes("snapchat"), meta = platforms.includes("meta");
  const goals = snap ? BC_GOALS.filter((g) => ["OUTCOME_TRAFFIC", "OUTCOME_SALES", "OUTCOME_LEADS"].includes(g.value)) : BC_GOALS;
  const where = platforms.length > 1 ? "every platform you chose" : snap ? "Snapchat" : "Meta";
  const overlay = document.createElement("div");
  overlay.id = "bvObjectiveGateOverlay";
  overlay.className = "bv-overlay";
  overlay.innerHTML = `<div class="bv-modal" style="max-width:480px;">
    <button class="bv-modal-close" onclick="this.closest('.bv-overlay').remove()">✕</button>
    <div class="ph-title" style="margin-bottom:4px;">Create new campaign</div>
    <div style="font-size:11.5px;color:var(--muted);margin-bottom:16px;">Choose a campaign objective: the goal you want ${where} to deliver.${snap ? " Snapchat runs Traffic, Sales and Leads for now." : ""}</div>
    <div>${goals.map((g) => `<label class="bv-objective-opt"><input type="radio" name="gateObjective" value="${g.value}" onchange="document.getElementById('gateContinueBtn').disabled=false"><span class="bv-objective-ico">${g.icon}</span><span><div style="font-weight:600;font-size:13px;">${g.word}</div><div style="font-size:11px;color:var(--muted);">${g.desc}</div></span></label>`).join("")}</div>
    <div style="display:flex;gap:10px;margin-top:18px;"><button type="button" class="btn btn-g" style="flex:1;" onclick="${window.bvOpenPlatformGate ? "bvOpenPlatformGate()" : "this.closest('.bv-overlay').remove()"}">${window.bvOpenPlatformGate ? "Back" : "Cancel"}</button><button type="button" class="btn btn-a" style="flex:1;" id="gateContinueBtn" disabled onclick="bcConfirmGoal()">Continue</button></div></div>`;
  document.body.appendChild(overlay);
}
function bcConfirmGoal() {
  const value = document.querySelector('input[name="gateObjective"]:checked')?.value;
  document.getElementById("bvObjectiveGateOverlay")?.remove();
  bcOpen(value, BC_GATE.platforms);
}

function bcOpen(objective, platforms) {
  document.getElementById("bvBuilderOverlay")?.remove();
  CB = {
    objective: objective || "OUTCOME_SALES", destination: "", campaignName: "", productId: "", products: [], productsState: "loading", budgetType: "abo", paused: false,
    specialCategory: "", scheduled: "", endDate: "", whatsappNumber: bcAccount()?.whatsapp_number || "", landingUrl: "", ads: [], level: "campaign", setUid: null, adId: null, draftId: null,
    pageId: "", pixelId: "", assets: null, assetState: "", assetError: "",
    audiences: null, audienceState: "", audienceError: "",
    renaming: null, menu: null, openLoc: false, openAud: false, mapOpen: false, error: "",
    platforms: platforms && platforms.length ? platforms : ["meta"], snap: { accountId: "", profileId: "", pixelId: "", budget: "", country: "ng", ageMin: 18, ageMax: 50, gender: "", url: "" }, snapConns: null,
  };
  CB.destination = bcAllowedDests()[0];
  if (!bcMeta()) CB.destination = "website"; // Snapchat sends people to a website
  const set = bcNewAdSet();
  set.display_name = `New ${bcWord()} ad set`;
  bvAdSetRows = [set];
  CB.ads.push(bcNewAd(set.uid));
  CB.setUid = set.uid;
  bcMount();
  bcRender();
  bcLoadProducts();
  if (bcMeta()) bcLoadAssets();
  if (bcSnapOn() && window.bvSnapLoad) window.bvSnapLoad();
}
async function bcClose() {
  if (!CB) return;
  clearTimeout(bcDraft.timer);
  try { await bcDraftSave(); } catch (e) { console.error("draft", e); }
  document.getElementById("bvBuilderOverlay")?.remove();
  CB = null;
}

// ── checks before Launch ──
// returns null when ready, or { message, level, uid, adId } pointing at the screen to fix
function bcFirstProblem() {
  if (bcMeta()) { const m = bcMetaProblem(); if (m) return m; }
  return bcSnapOn() && window.bvSnapProblem ? window.bvSnapProblem() : null;
}
function bcMetaProblem() {
  if (!bcPageId()) return { message: "Choose the Facebook Page this ad runs as.", level: "ad" };
  if (bcDest() === "website" && ["OUTCOME_SALES", "OUTCOME_LEADS"].includes(CB.objective) && !bcPixelId()) return { message: "Choose the dataset that counts your results.", level: "adset" };
  const otherPage = CB.ads.find((a) => a.reuse?.asset_type === "post" && a.reuse.meta_post_id && !String(a.reuse.meta_post_id).startsWith(bcPageId() + "_"));
  if (otherPage) return { message: `${otherPage.name || "An ad"} uses a post from another Facebook Page. Choose that Page, or pick a different creative.`, level: "ad", adId: otherPage.id };
  if (bcIsWa() && !CB.whatsappNumber.trim()) return { message: "Enter the WhatsApp number to launch to.", level: "adset" };
  if (bcDest() === "website" && !CB.landingUrl.trim()) return { message: "Enter the website link to launch to.", level: "ad" };
  const poor = bvAdSetRows.find((r) => !(Number(r.budget_naira) > 0));
  if (poor) return { message: `${bvAdSetName(poor)} needs a daily budget.`, level: "adset", uid: poor.uid };
  const bad = CB.ads.find((a) => !(a.file || a.reuse) || !a.primary_text.trim());
  if (bad) {
    const need = [!(bad.file || bad.reuse) ? "a video or picture" : "", !bad.primary_text.trim() ? "primary text" : ""].filter(Boolean).join(" and ");
    return { message: `${bad.name || "An ad"} in ${bvAdSetName(bcSetByUid(bad.adset_uid))} still needs ${need}.`, level: "ad", adId: bad.id };
  }
  const twice = (names) => { const seen = new Set(); return names.map((n) => String(n || "").trim()).filter(Boolean).find((n) => seen.has(n.toLowerCase()) || !seen.add(n.toLowerCase())); };
  const sameSet = twice(bvAdSetRows.map((r) => r.display_name));
  if (sameSet) return { message: `Two ad sets are both named "${sameSet}". Give each its own name.`, level: "adset", uid: bvAdSetRows.find((r) => r.display_name === sameSet)?.uid };
  for (const r of bvAdSetRows) {
    const same = twice(bcAdsOf(r.uid).map((a) => a.name));
    if (same) return { message: `Two ads in ${bvAdSetName(r)} are both named "${same}".`, level: "ad", adId: bcAdsOf(r.uid).find((a) => a.name === same)?.id };
  }
  return null;
}

// ── review and launch ──
function bcReview() {
  const problem = bcFirstProblem();
  if (problem) { bcSelect(problem.level, problem.level === "ad" ? problem.adId : problem.uid); CB.error = problem.message; bcRender(); bvToast(problem.message); return; }
  const total = bvAdSetRows.reduce((s, r) => s + (Number(r.budget_naira) || 0), 0);
  const label = CB.campaignName.trim() || bcProduct()?.product_name || (bcIsWa() ? CB.whatsappNumber : CB.landingUrl) || "this campaign";
  const words = (key, fallback) => { const all = [...new Set(CB.ads.map((a) => (a[key] || "").trim()))]; return all.length > 1 ? "<i>varies by ad</i>" : all[0] ? "“" + escH(all[0]) + "”" : `<i>${fallback}</i>`; };
  const overlay = document.createElement("div");
  overlay.id = "bvReviewModalOverlay";
  overlay.className = "bv-overlay";
  overlay.innerHTML = `<div class="bv-modal" style="max-width:480px;">
    <button class="bv-modal-close" onclick="this.closest('.bv-overlay').remove()">✕</button>
    <div class="ph-title" style="margin-bottom:12px;">Review &amp; launch</div>
    <div style="border:1px solid var(--border);border-radius:8px;padding:12px;font-size:12.5px;line-height:1.7;">
      <div><b>${escH(label)}</b>: ${bcMeta() ? BC_DEST_NAME[bcDest()] + " · " : ""}${bcWord()}</div>
      <div>Launching on: <b>${(CB.platforms || ["meta"]).map((x) => ({ meta: "Meta", snapchat: "Snapchat", tiktok: "TikTok" }[x] || x)).join(" + ")}</b></div>
      ${bcMeta() ? `<div>Page: <b>${escH(bcPageInfo()?.name || bcPageId())}</b>${bcDest() === "website" && bcPixelId() ? ` · Dataset: <b>${escH(bcPixelInfo()?.name || bcPixelId())}</b>` : ""}</div>
      <div>${bvAdSetRows.length} ad set${bvAdSetRows.length === 1 ? "" : "s"} · <b>${CB.ads.length} ad${CB.ads.length === 1 ? "" : "s"}</b> in total</div>
      <div>₦${total.toLocaleString()}/day total budget${CB.budgetType === "shared" ? " · ABO with sharing" : CB.budgetType === "cbo" ? " · CBO" : " · ABO"}${CB.paused ? " · created paused" : ""}</div>` : `<div><b>${CB.ads.length} ad${CB.ads.length === 1 ? "" : "s"}</b> in total</div>`}
      ${bcSnapOn() && window.bvSnapSummary ? window.bvSnapSummary() : ""}
      ${bcCategory() ? `<div>Special ad category: <b>${escH(BC_CATEGORIES.find(([v]) => v === bcCategory())[1])}</b></div>` : ""}
      ${bvAdSetRows.map((r) => `<div style="color:var(--muted);">▦ <b style="color:var(--text2);">${escH(bvAdSetName(r))}</b> → ${bcAdsOf(r.uid).map((a) => escH(a.name || "unnamed ad")).join(", ")}</div>`).join("")}
      ${bcIsWa() ? `<div style="color:var(--muted);">Chat opens with: ${words("wa_greeting", "neutral default greeting")}</div><div style="color:var(--muted);">Pre-filled message: ${words("wa_prefill", "neutral default message")}</div>` : ""}
    </div>
    <div class="field" style="margin-top:14px;"><label>Schedule for (optional)</label><input type="datetime-local" id="reviewScheduled" value="${escH(CB.scheduled)}"><div style="font-size:11px;color:var(--muted);margin-top:4px;">Launch now ignores this. Pick a time and tap Schedule to start later.</div></div>
    <div style="display:flex;gap:10px;margin-top:16px;"><button type="button" class="btn btn-a" style="flex:1;" id="reviewLaunchNowBtn" onclick="bcConfirmLaunch(false)">🚀 Launch now</button><button type="button" class="btn btn-g" style="flex:1;" id="reviewScheduleBtn" onclick="bcConfirmLaunch(true)">🗓 Schedule</button></div>
    <div id="reviewMsg" style="margin-top:10px;"></div></div>`;
  document.body.appendChild(overlay);
}
async function bcConfirmLaunch(scheduleIt) {
  const message = document.getElementById("reviewMsg"), now = document.getElementById("reviewLaunchNowBtn"), later = document.getElementById("reviewScheduleBtn");
  const when = document.getElementById("reviewScheduled").value;
  if (scheduleIt && !when) { message.innerHTML = `<div class="msg err">Pick a date and time to schedule, or use Launch now.</div>`; return; }
  now.disabled = later.disabled = true;
  now.innerHTML = '<span class="spin"></span>';
  message.innerHTML = "";
  try {
    await bcLaunch(scheduleIt ? new Date(when).toISOString() : null);
    document.getElementById("bvReviewModalOverlay")?.remove();
  } catch (e) {
    message.innerHTML = `<div class="msg err">❌ ${escH(e.message)}</div>`;
    now.disabled = later.disabled = false;
    now.innerHTML = "🚀 Launch now";
  }
}

// Launches on every platform chosen. A platform that already went through is not repeated if the other one fails and the person tries again.
async function bcLaunch(scheduledIso) {
  const said = [];
  if (bcMeta() && !CB.metaDone) { const r = await bcLaunchMeta(scheduledIso); CB.metaDone = true; said.push(r.message || "Launched on Meta."); }
  if (bcSnapOn() && !CB.snapDone) {
    try { said.push(await window.bvSnapLaunch(scheduledIso)); CB.snapDone = true; }
    catch (e) { throw new Error((CB.metaDone ? "Meta is launched, but Snapchat is not: " : "") + (e.message || e)); }
  }
  bvToast(said.join(" ") + (scheduledIso ? ` Scheduled to start ${new Date(scheduledIso).toLocaleString()}.` : ""));
  document.getElementById("bvBuilderOverlay")?.remove();
  bvDraftDelete(CB.draftId);
  CB = null;
  setTimeout(render, 400);
}
// Saves the ads and ad sets, then ai-auto-launch-tests creates the real campaign, ad sets and ads on Meta.
async function bcLaunchMeta(scheduledIso) {
  const productId = CB.productId || null, isWa = bcIsWa(), dest = bcDest();
  let leadFormId = null;
  if (dest === "form") {
    const r = await sbFn("page-tools", { action: "forms_create", ad_account_id: activeAccountId, ...(CB.pageId ? { page_id: CB.pageId } : {}), name: (CB.campaignName.trim() || "Revora Instant Form").slice(0, 80) + " form" });
    if (!r?.ok || !r.form_id) throw new Error("Could not set up the lead form: " + (r?.error || "no answer from Meta"));
    leadFormId = String(r.form_id);
  }
  const batchId = CB.ads.length > 1 ? crypto.randomUUID() : null; // one campaign with many ads, not many campaigns
  const ids = [], saved = [], uploaded = new Map(); // a file used by several ads is uploaded once, then reused
  for (const ad of CB.ads) {
    const source = ad.reuse || (ad.file ? uploaded.get(ad.file) : null);
    const words = { primary_text: ad.primary_text.trim(), headline: ad.headline.trim(), description: ad.description.trim(), cta_type: ad.cta_type };
    if (source) {
      const { data, error } = await supabaseClient.from("creative_assets").insert({
        file_name: source.file_name, storage_path: source.storage_path, public_url: source.public_url, asset_type: source.asset_type,
        meta_post_id: source.meta_post_id ?? null, carousel_cards: source.carousel_cards ?? null, feed_only: source.feed_only === true,
        meta_video_id: source.meta_video_id ?? null, meta_image_hash: source.meta_image_hash ?? null,
        ...words, uploaded_by: "dashboard", ad_account_id: activeAccountId, test_status: "untested", uploaded_at: new Date().toISOString(),
      }).select("id").single();
      if (error) throw new Error(`"${source.file_name}" (reused): ${error.message}`);
      ids.push(data.id); saved.push(ad);
      continue;
    }
    const form = new FormData();
    form.append("file", ad.file);
    for (const [k, v] of Object.entries(words)) form.append(k, v);
    form.append("uploaded_by", "dashboard");
    form.append("ad_account_id", activeAccountId);
    if (productId) form.append("product_id", productId);
    const r = await (await bvCreFetch(form)).json();
    if (r.error) throw new Error(`"${ad.file.name}": ${r.error}`);
    if (r.asset?.id) { ids.push(r.asset.id); saved.push(ad); uploaded.set(ad.file, r.asset); }
  }
  if (!ids.length || ids.length !== CB.ads.length) throw new Error("Not every ad was saved. Nothing was launched.");

  for (let k = 0; k < ids.length; k++) {
    const ad = saved[k], update = {};
    const position = bvAdSetRows.findIndex((r) => r.uid === ad.adset_uid); // the launch puts the ad only in its own ad set
    if (position >= 0) update.ad_set_sort_order = position;
    if (ad.name.trim()) update.ad_name = ad.name.trim();
    if (isWa && ad.wa_greeting.trim()) update.whatsapp_greeting = ad.wa_greeting.trim();
    if (isWa && ad.wa_prefill.trim()) update.whatsapp_prefill = ad.wa_prefill.trim();
    if (!Object.keys(update).length) continue;
    const { error } = await supabaseClient.from("creative_assets").update(update).eq("id", ids[k]);
    if (error) throw new Error(`Could not save the names or messages for an ad: ${error.message}`);
  }
  const { error: sharedError } = await supabaseClient.from("creative_assets").update({
    ...(productId ? { product_id: productId } : {}),
    destination_type: dest,
    whatsapp_number: isWa ? CB.whatsappNumber.trim() : null,
    landing_page_url: dest === "website" ? CB.landingUrl.trim() : null,
    launch_paused: CB.paused === true,
    ...(leadFormId ? { lead_form_id: leadFormId } : {}),
    campaign_name: CB.campaignName.trim() || null,
    campaign_objective: isWa ? "OUTCOME_SALES" : dest === "form" ? "OUTCOME_LEADS" : CB.objective,
    budget_type: CB.budgetType === "cbo" ? "cbo" : "abo",
    ...(CB.budgetType === "shared" ? { budget_sharing: true } : {}),
    ...(bcCategory() ? { special_ad_category: bcCategory() } : {}),
    ...(CB.pageId ? { ad_page_id: CB.pageId } : {}),
    ...(CB.pixelId && dest === "website" ? { ad_pixel_id: CB.pixelId } : {}),
    scheduled_for: scheduledIso || null,
    campaign_end_date: CB.endDate ? new Date(CB.endDate).toISOString() : null,
    ...(batchId ? { launch_batch_id: batchId } : {}),
  }).in("id", ids);
  if (sharedError) throw new Error(`Could not save the campaign settings: ${sharedError.message}`);

  const { error: setError } = await supabaseClient.from("ad_set_configs").insert(bvAdSetRows.map((row, i) => {
    // One picked country with states/cities is saved as "states" + that country; the launcher looks the places up in it.
    const cs = row.geo_type === "countries" ? (row.countries || []) : [], placed = cs.length === 1 && (bvStatesOf(row).length || (row.cities || []).length);
    const geoType = placed ? "states" : row.geo_type, audience = bvAudienceOf(row), cities = geoType === "states" ? row.cities || [] : [];
    return {
      creative_id: ids[0], label: row.label, budget_naira: Number(row.budget_naira) || 5000,
      age_min: Number(row.age_min) || 25, age_max: Number(row.age_max) || 65, gender: row.gender, geo_type: geoType,
      countries: row.geo_type === "countries" && cs.length ? cs : null,
      states: geoType === "states" && bvStatesOf(row).length ? bvStatesOf(row) : null,
      cities: cities.length ? cities.map((c) => ({ key: c.key, name: c.name, region: c.region, radius: Number(row.city_radius) || 17 })) : null,
      interests: audience.interests.length ? audience.interests : null, behaviors: audience.behaviors.length ? audience.behaviors : null,
      audience_presets: (row.presets || []).length ? row.presets : null, sort_order: i,
      placement_preset: row.place_manual && (row.placements || []).length ? null : row.placement_preset || null,
      placements: row.place_manual && (row.placements || []).length ? row.placements : null,
      device_platforms: row.device_platforms?.length ? row.device_platforms : null,
      bid_strategy: row.bid_strategy || null,
      bid_amount_naira: row.bid_strategy && row.bid_strategy !== "LOWEST_COST_WITHOUT_CAP" && row.bid_amount_naira ? Number(row.bid_amount_naira) : null,
      billing_event: row.billing_event || null, optimization_goal: row.optimization_goal || null,
      advantage_audience: row.advantage_audience !== false && !bvAudienceCount(row),
      display_name: (row.display_name || "").trim() || null,
      ...bcMetaSettings(row),
    };
  }));
  if (setError) throw setError;

  // everything above only saved rows in Revora; this call creates them on Meta
  await bvWalletGate();
  const result = await sbFn("ai-auto-launch-tests", { creative_ids: ids });
  if (result.error) throw new Error(result.error);
  return result;
}

// ── drafts: the builder saves itself a moment after every change, so it can be continued later on any device ──
const bcDraft = { timer: null, busy: false, dirty: false };
const BC_DRAFT_KEYS = ["objective", "destination", "campaignName", "productId", "budgetType", "specialCategory", "paused", "scheduled", "endDate", "whatsappNumber", "landingUrl", "level", "setUid", "adId", "pageId", "pixelId", "platforms", "snap"];
const bcStatus = (text) => { if (CB) CB.draftText = text; const el = document.getElementById("cbDraft"); if (el) el.textContent = text; };
function bcChanged() {
  if (!CB) return;
  bcDraft.dirty = true;
  clearTimeout(bcDraft.timer);
  bcDraft.timer = setTimeout(bcDraftSave, 1500);
}
const bcWorthSaving = () => !!(CB.campaignName.trim() || bvAdSetRows.length > 1 || CB.ads.length > 1 || CB.ads.some((a) => a.file || a.reuse || a.primary_text));
async function bcUploadDraftFile(file, draftId) {
  if (file.__draftPath) return { path: file.__draftPath, name: file.name, type: file.type };
  if (file.__draftFail) return null;
  const path = `${sessionData?.user?.id}/${draftId}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
  const { error } = await supabaseClient.storage.from("draft-media").upload(path, file, { contentType: file.type || undefined });
  if (error) { file.__draftFail = true; return null; }
  file.__draftPath = path;
  return { path, name: file.name, type: file.type };
}
async function bcDraftSave() {
  if (!CB || !bcDraft.dirty || !bcWorthSaving()) return;
  if (bcDraft.busy) { bcChanged(); return; }
  const mine = CB;
  bcDraft.busy = true; bcDraft.dirty = false;
  bcStatus("Saving draft…");
  try {
    if (!mine.draftId) {
      const { data, error } = await supabaseClient.from("campaign_drafts").insert({ ad_account_id: activeAccountId || null, name: mine.campaignName.trim() || null, state: {} }).select("id").single();
      if (error) throw error;
      mine.draftId = data.id;
    }
    let lost = 0;
    const ads = [];
    for (const ad of mine.ads) {
      const { file, fit, ...rest } = ad;
      const ref = file ? await bcUploadDraftFile(file, mine.draftId) : null;
      if (file && !ref) lost++;
      ads.push({ ...rest, file_ref: ref });
    }
    const state = { v: 2, campaign: Object.fromEntries(BC_DRAFT_KEYS.map((k) => [k, mine[k]])), adsets: bvAdSetRows, ads, lost };
    const { error } = await supabaseClient.from("campaign_drafts").update({ name: mine.campaignName.trim() || null, state, ad_account_id: activeAccountId || null, updated_at: new Date().toISOString() }).eq("id", mine.draftId);
    if (error) throw error;
    bcStatus(lost ? `Draft saved · ${lost} file${lost === 1 ? " is" : "s are"} too big to keep` : "✓ Draft saved");
  } catch (e) {
    console.error("draft", e);
    bcStatus("Couldn't save draft");
  }
  bcDraft.busy = false;
  if (bcDraft.dirty) bcChanged();
}
async function bvDraftDelete(id) {
  if (!id) return;
  try {
    const { data } = await supabaseClient.from("campaign_drafts").select("state").eq("id", id).maybeSingle();
    const state = data?.state || {};
    const paths = [...(state.ads || []), ...(state.copies || [])].map((c) => c.file_ref?.path).concat(state.formFile?.path).filter(Boolean);
    if (paths.length) await supabaseClient.storage.from("draft-media").remove(paths);
    await supabaseClient.from("campaign_drafts").delete().eq("id", id);
  } catch (e) { console.error("draft delete", e); }
}

// Drafts saved by the previous builder (version 1) are read into the same shape.
function bcReadDraft(state) {
  if (state.v === 2) return state;
  const f = state.fields || {};
  const fromCopy = (c) => ({ adset_uid: c.adset_uid, name: c.ad_name || "", reuse: c.reuse_asset || null, file_ref: c.file_ref || null, primary_text: c.primary_text || "", headline: c.headline || "", description: c.description || "", cta_type: c.cta_type || "SHOP_NOW", wa_greeting: c.wa_greeting || "", wa_prefill: c.wa_prefill || "" });
  const ads = (state.copies || []).map(fromCopy);
  if (state.formFile || state.formReuse || f.f_primary) ads.push(fromCopy({ adset_uid: state.adTabUid, ad_name: f.f_ad_name, reuse_asset: state.formReuse, file_ref: state.formFile, primary_text: f.f_primary, headline: f.f_headline, description: f.f_desc, cta_type: f.f_cta, wa_greeting: f.f_wa_greeting, wa_prefill: f.f_wa_prefill }));
  return {
    adsets: state.adsets || [], ads, lost: state.lost,
    campaign: { objective: f.f_objective || "OUTCOME_SALES", destination: f.destination || "whatsapp", campaignName: f.f_campaign_name || "", productId: f.f_product || "", budgetType: f.f_budget_type || "abo", scheduled: f.f_scheduled || "", endDate: f.f_end_date || "", whatsappNumber: f.f_whatsapp_number || "", landingUrl: f.f_landing_url || "" },
  };
}
async function bvResumeDraft(id) {
  let row;
  try { [row] = await sbQuery("campaign_drafts", `id=eq.${id}&select=*`); } catch (e) { console.error("draft open", e); }
  if (!row?.state) { bvToast("Couldn't open that draft."); return; }
  if (row.ad_account_id && row.ad_account_id !== activeAccountId && accountsList.some((a) => a.id === row.ad_account_id)) {
    activeAccountId = row.ad_account_id;
    ["acctSelector", "acctSelectorMobile"].forEach((sid) => { const el = document.getElementById(sid); if (el) el.value = activeAccountId; });
  }
  bvCloseSheet("bvDraftsOverlay");
  const draft = bcReadDraft(row.state);
  bcOpen(draft.campaign.objective, draft.campaign.platforms);
  const mine = CB;
  bcStatus("Loading your saved draft…");
  const files = [];
  for (const ad of draft.ads) {
    let file = null;
    if (ad.file_ref?.path) {
      const { data } = await supabaseClient.storage.from("draft-media").download(ad.file_ref.path);
      if (data) { file = new File([data], ad.file_ref.name, { type: ad.file_ref.type || data.type }); file.__draftPath = ad.file_ref.path; }
    }
    files.push(file);
  }
  if (CB !== mine) return;
  Object.assign(CB, draft.campaign, { draftId: id });
  if (draft.adsets.length) bvAdSetRows = draft.adsets;
  bcRelabel();
  CB.ads = draft.ads.map((ad, n) => { const { file_ref, ...rest } = ad; return { ...bcNewAd(ad.adset_uid), ...rest, id: ad.id || bcUid("ad"), file: files[n] }; }).filter((a) => bcSetByUid(a.adset_uid));
  for (const r of bvAdSetRows) if (!bcAdsOf(r.uid).length) bcAddAd(r.uid);
  bcDraft.dirty = false;
  bcSelect("campaign");
  bcStatus("Draft loaded");
  if (draft.lost) bvToast(`${draft.lost} file${draft.lost === 1 ? "" : "s"} couldn't be kept in the draft. Please attach again.`);
}

async function bvOpenDraftsModal() {
  document.getElementById("bvObjectiveGateOverlay")?.remove();
  bvOpenSheet("bvDraftsOverlay", `<button class="bv-modal-close" data-sheet-close onclick="bvCloseSheet('bvDraftsOverlay')">✕</button>
    <div class="ph-title" style="margin-bottom:4px;">Saved drafts</div>
    <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">Campaigns you started but didn't launch. They save themselves as you build.</div>
    <div id="bvDraftsBody"><div class="empty" style="padding:20px;">Loading…</div></div>`, 560);
  let rows = [];
  try { rows = await sbQuery("campaign_drafts", "select=id,name,ad_account_id,updated_at,state&order=updated_at.desc&limit=30"); } catch (e) { console.error("drafts", e); }
  const body = document.getElementById("bvDraftsBody");
  if (!body) return;
  // campaigns planned by an AI assistant wait here until you approve them
  let plans = [];
  try { plans = await sbQuery("ai_plans", "select=id,created_at&status=eq.draft&plan-%3E%3Emulti_only=is.null&order=created_at.desc&limit=5"); } catch (e) { console.error("ai plans", e); }
  const assistant = document.createElement("div");
  if (Array.isArray(plans) && plans.length) {
    assistant.innerHTML = `<div style="font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:4px 0 8px;">From your AI assistant (waiting for your approval)</div>`;
    for (const plan of plans) {
      const r = await sbFn("ai-chat", { action: "update_plan", plan_id: plan.id, edits: {} }).catch(() => null);
      if (r?.card) { const w = document.createElement("div"); w.style.marginBottom = "12px"; w.appendChild(ccPlan(r.card)); assistant.appendChild(w); }
    }
  }
  if (!Array.isArray(rows) || !rows.length) {
    body.innerHTML = assistant.children.length ? "" : `<div class="empty" style="padding:20px;">No drafts yet. Start a campaign and it saves itself here.</div>`;
    if (assistant.children.length) body.appendChild(assistant);
    return;
  }
  body.innerHTML = rows.map((d) => {
    const state = d.state || {}, ads = (state.ads || state.copies || []).length + (state.formFile ? 1 : 0), sets = (state.adsets || []).length || 1;
    const account = accountsList.find((a) => a.id === d.ad_account_id);
    return `<div class="bv-listrow"><div class="bv-listmain"><div class="bv-listname">${escH(d.name || "Untitled campaign")}</div><div class="bv-listsub">${sets} ad set${sets === 1 ? "" : "s"} · ${ads} ad${ads === 1 ? "" : "s"}${account ? ` · ${escH(account.nickname || account.name || "")}` : ""} · ${ago(d.updated_at)}</div></div>
      <button type="button" class="btn btn-a" style="width:auto;padding:6px 14px;font-size:12px;" onclick="bvResumeDraft('${d.id}')">Continue</button>
      <button type="button" class="btn btn-g" style="width:auto;padding:6px 10px;font-size:12px;margin-left:6px;" onclick="bcDeleteDraftRow('${d.id}', this)" aria-label="Delete draft">🗑</button></div>`;
  }).join("");
  if (assistant.children.length) {
    assistant.insertAdjacentHTML("beforeend", `<div style="font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:14px 0 8px;">Drafts you started yourself</div>`);
    body.prepend(assistant);
  }
}
async function bcDeleteDraftRow(id, button) {
  if (!confirm("Delete this draft? This can't be undone.")) return;
  await bvDraftDelete(id);
  button.closest(".bv-listrow")?.remove();
  if (!document.querySelector("#bvDraftsBody .bv-listrow")) bvOpenDraftsModal();
}
