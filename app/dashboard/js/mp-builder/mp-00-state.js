// Multi-platform campaign builder (MPB), part 1: the one place that holds the draft and the fixed lists. One goal, one audience, one set of
// videos, then it is launched on every platform the person ticked. Each platform is a small plug-in in M.P (mp-51-tiktok.js, mp-52-snap.js).
// Parts load in order (mp-00 ... mp-60) from dashboard_new.html. Nothing in this file draws anything.
(function () {
  const M = (window.MPB = window.MPB || {});
  M.esc = (s) => (typeof escH === "function" ? escH(s) : String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  M.P = {}; // the platforms, filled by mp-51 / mp-52: { key, name, plat, goals, min(currency), problem(D), launch(D, media) }
  M.ORDER = ["m", "t", "s"]; // Meta, TikTok, Snapchat 
  M.STEPS = [["Platforms & campaign", "Where, goal, link"], ["Ad sets", "Audience and budget"], ["Ads", "Videos and words"], ["Review & launch", "Check and launch"]];
  // key, title, note, needs a pixel
  M.GOALS = [["sales", "Sales", "Purchases on your site", true], ["leads", "Leads", "Sign-ups, enquiries", true], ["traffic", "Traffic", "Visits to your site", false], ["video", "Video views", "Get it watched", false], ["reach", "Reach", "As many people as possible", false]];
  M.CTAS = [["SHOP_NOW", "Shop now"], ["LEARN_MORE", "Learn more"], ["ORDER_NOW", "Order now"], ["SIGN_UP", "Sign up"], ["BOOK_NOW", "Book now"], ["CONTACT_US", "Contact us"], ["GET_QUOTE", "Get quote"], ["WATCH_NOW", "Watch now"]];
  // Any country Meta, TikTok and Snapchat all take (ISO codes). Names come from the browser; Nigeria first, then A to Z.
  const CC = "AE AL AM AO AR AT AU AZ BA BD BE BF BG BH BJ BO BR BW BY CA CD CH CI CL CM CN CO CR CY CZ DE DK DO DZ EC EE EG ES ET FI FR GA GB GE GH GR GT HK HN HR HU ID IE IL IN IQ IS IT JM JO JP KE KR KW KZ LB LK LT LU LV MA MD MG MK ML MU MW MX MY MZ NA NE NL NO NP NZ OM PA PE PH PK PL PT PY QA RO RS RU RW SA SE SG SI SK SN SV TH TN TR TT TW TZ UA UG US UY UZ VE VN ZA ZM ZW".split(" ");
  const nm = (() => { try { const d = new Intl.DisplayNames(["en"], { type: "region" }); return (c) => d.of(c) || c; } catch (_) { return (c) => c; } })();
  M.COUNTRIES = [["NG", "Nigeria"], ...CC.map((c) => [c, nm(c)]).sort((a, b) => a[1].localeCompare(b[1]))];
  M.AGE_FROM = [["18", "18"], ["25", "25"], ["35", "35"], ["45", "45"], ["55", "55"]];
  M.AGE_TO = [["24", "24"], ["34", "34"], ["44", "44"], ["54", "54"], ["65", "55+"]];
  M.GENDERS = [["", "Everyone"], ["FEMALE", "Women"], ["MALE", "Men"]];

  let n = 0; const uid = (k) => k + Date.now().toString(36) + (n++).toString(36);
  // TikTok only takes these age bands; Meta takes any age 18 to 65; Snapchat 13 to 50.
  M.BANDS = [["AGE_18_24", "18–24"], ["AGE_25_34", "25–34"], ["AGE_35_44", "35–44"], ["AGE_45_54", "45–54"], ["AGE_55_100", "55+"]];
  M.ageOpts = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => [String(lo + i), String(lo + i) + (lo + i === 65 ? "+" : "")]);
  // An ad: one video, its name, and the words each platform needs (Meta long, TikTok up to 100, Snapchat a headline).
  M.newVid = (o) => ({ id: uid("v"), file: null, fileUrl: "", fileName: "", libUrl: "", uploaded: "", name: "", m: { text: "", head: "", desc: "" }, t: "", s: "", ...o });
  // An ad set: ONE audience and budget set that stands for every ticked platform (each keeps its own age and money).
  M.newSet = (o) => ({ id: uid("s"), name: "", country: "NG", gender: "", age: { m: ["18", "65"], t: M.BANDS.map((b) => b[0]), s: ["18", "50"] }, bud: { m: "", t: "", s: "" }, pm: "auto", pl: [], ...o });
  M.setName = (s, i) => s.name.trim() || "Ad set " + (i + 1);
  M.adName = (v, i) => v.name.trim() || "Ad " + (i + 1);
  M.fresh = () => ({
    step: 0, seen: 0, plats: { m: false, t: false, s: false }, acct: { m: "", t: "", s: "" }, goal: "sales", productId: "", name: "", url: "", cta: "SHOP_NOW",
    startMode: "now", startAt: "", vids: [], sets: [M.newSet()], si: 0, ai: 0, tab: "m",
    ov: { m: { page: "", pixel: "", event: "" }, t: { identity: "", pixel: "", event: "" }, s: { profile: "", pixel: "" } }, busy: false, error: "", done: null, savedAt: 0,
  });
  M.D = M.fresh();
  // "bud.t" reads and writes D.bud.t, so one data-set attribute works for flat and nested fields
  M.get = (k) => k.split(".").reduce((o, p) => (o == null ? o : o[p]), M.D);
  M.put = (k, v) => { const p = k.split("."), last = p.pop(); p.reduce((o, x) => o[x], M.D)[last] = v; };
  M.picked = () => M.ORDER.filter((k) => M.P[k] && M.D.plats[k]);
  M.goal = () => M.GOALS.find((g) => g[0] === M.D.goal) || M.GOALS[0];
  M.needsPixel = () => !!M.goal()[3];
  M.noLink = () => M.D.goal === "video" || M.D.goal === "reach";
  M.product = () => (M.products || []).find((p) => p.id === M.D.productId) || null;
  M.campaignName = () => M.D.name.trim() || (M.product() && M.product().product_name) || M.goal()[1] + " " + new Date().toISOString().slice(0, 10).replace(/-/g, "");
  M.hasVid = () => M.D.vids.some((v) => v.file || v.libUrl);

  // The draft stays in this browser (not the video files) so closing by accident loses nothing.
  const KEY = "rv_mp_draft2";
  const strip = (D) => ({ ...D, busy: false, error: "", done: null, vids: D.vids.filter((v) => v.libUrl).map(({ file, ...v }) => v) });
  M.saveDraft = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...strip(M.D), at: Date.now() })); M.D.savedAt = Date.now(); } catch (_) { /* private mode: no draft */ } };
  M.loadDraft = () => { try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); if (j && j.plats && Date.now() - j.at < 7 * 864e5) { const f = M.fresh(); M.D = { ...f, ...j, step: 0, plats: { ...f.plats, ...j.plats }, acct: { ...f.acct, ...j.acct }, sets: (j.sets && j.sets.length ? j.sets : f.sets).map((x) => M.newSet({ ...x, age: { ...M.newSet().age, ...(x.age || {}) }, bud: { ...M.newSet().bud, ...(x.bud || {}) } })), vids: (j.vids || []).map((v) => M.newVid({ ...v, m: { ...M.newVid().m, ...(v.m || {}) } })), ov: { m: { ...f.ov.m, ...(j.ov || {}).m }, t: { ...f.ov.t, ...(j.ov || {}).t }, s: { ...f.ov.s, ...(j.ov || {}).s } } }; M.D.si = Math.min(M.D.si || 0, M.D.sets.length - 1); M.D.ai = Math.min(M.D.ai || 0, Math.max(0, M.D.vids.length - 1)); return true; } } catch (_) { /* ignore */ } return false; };
  M.clearDraft = () => { try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ } };
})();
