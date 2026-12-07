// TikTok campaign builder, part 1 of 7: the one place that holds the draft and the fixed lists. Every other part reads and writes window.TTB.
// Parts load in order (tt-00 ... tt-50) from dashboard_new.html. Nothing here draws anything.
(function () {
  const T = (window.TTB = window.TTB || {});
  T.esc = (s) => (typeof escH === "function" ? escH(s) : String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));

  T.STEPS = [["Campaign", "Goal and budget"], ["Ad group", "Pixel, budget, audience"], ["Ad", "Video, text, link"], ["Review", "Check and launch"]];
  // key, title, note, and the pixel event it optimises on (null = no pixel needed)
  T.GOALS = [
    ["traffic", "Traffic", "Send people to your website", false],
    ["sales", "Sales", "Get purchases on your website", true],
    ["leads", "Leads", "Get sign-ups and enquiries", true],
    ["video", "Video views", "Get your video watched", false],
    ["reach", "Reach", "Show it to as many people as possible", false],
  ];
  T.EVENTS = { sales: [["purchase", "Purchase"], ["checkout", "Initiate checkout"], ["cart", "Add to cart"]], leads: [["form", "Submit form"]] };
  T.CTAS = [["SHOP_NOW", "Shop now"], ["LEARN_MORE", "Learn more"], ["ORDER_NOW", "Order now"], ["SIGN_UP", "Sign up"], ["BOOK_NOW", "Book now"], ["CONTACT_US", "Contact us"], ["GET_QUOTE", "Get quote"], ["WATCH_NOW", "Watch now"]];
  T.COUNTRIES = [["NG", "Nigeria"], ["GH", "Ghana"], ["KE", "Kenya"], ["ZA", "South Africa"], ["US", "United States"], ["GB", "United Kingdom"], ["CA", "Canada"], ["AE", "United Arab Emirates"]];
  // the age choices, as the age groups TikTok knows
  T.AGES = [["all", "18+", ["AGE_18_24", "AGE_25_34", "AGE_35_44", "AGE_45_54", "AGE_55_100"]], ["18-34", "18 to 34", ["AGE_18_24", "AGE_25_34"]], ["25-44", "25 to 44", ["AGE_25_34", "AGE_35_44"]], ["35+", "35+", ["AGE_35_44", "AGE_45_54", "AGE_55_100"]]];
  T.GENDERS = [["", "All"], ["GENDER_FEMALE", "Women"], ["GENDER_MALE", "Men"]];

  const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()); };
  let n = 0; const uid = (k) => k + Date.now().toString(36) + (n++).toString(36);
  // The draft is a tree like Meta's builder: one campaign, ad groups under it, ads under each ad group.
  T.newAd = (o) => ({ id: uid("ad"), aname: "", identity: "", file: null, fileUrl: "", fileName: "", libUrl: "", text: "", cta: "SHOP_NOW", url: "", ...o });
  T.newGroup = (o) => ({ id: uid("grp"), gname: "", pixel: "", event: "purchase", gbudget: "5000", country: "NG", age: "all", gender: "", sched: "now", startAt: "", endMode: "none", endAt: "", ads: [T.newAd()], ...o });
  T.fresh = () => ({
    step: 0, seen: 0, goal: "sales", dest: "website", budgetLevel: "campaign", name: "", productId: "", acct: "", budget: "5000", paused: false,
    groups: [T.newGroup()], gi: 0, ai: 0, busy: false, error: "", done: null, savedAt: 0,
  });
  T.D = T.fresh();
  T.G = () => T.D.groups[T.D.gi]; T.A = () => T.G().ads[T.D.ai];
  // Where a field lives: ad group fields on the open ad group, ad fields on the open ad, the rest on the campaign.
  const GK = new Set(["gname", "pixel", "event", "gbudget", "country", "age", "gender", "sched", "startAt", "endMode", "endAt"]), AK = new Set(["aname", "identity", "text", "cta", "url"]);
  T.get = (k) => (GK.has(k) ? T.G()[k] : AK.has(k) ? T.A()[k] : T.D[k]);
  T.put = (k, v) => { (GK.has(k) ? T.G() : AK.has(k) ? T.A() : T.D)[k] = v; };
  T.groupName = (g) => g.gname.trim() || "Ad group " + (T.D.groups.indexOf(g) + 1);
  T.adName = (g, a) => a.aname.trim() || "Ad " + (g.ads.indexOf(a) + 1);
  T.copyName = (base, used) => { const root = String(base).replace(/ copy( \d+)?$/, ""); let i = 1, name; do { name = root + " copy" + (i > 1 ? " " + i : ""); i++; } while (used.includes(name)); return name; };
  T.goalName = () => (T.GOALS.find((g) => g[0] === T.D.goal) || T.GOALS[0])[1];
  T.needsPixel = () => !!(T.GOALS.find((g) => g[0] === T.D.goal) || [])[3];
  T.noLink = () => T.D.goal === "video" || T.D.goal === "reach";
  T.product = () => (T.products || []).find((p) => p.id === T.D.productId) || null;
  T.campaignName = () => T.D.name.trim() || (T.product() && T.product().product_name) || T.goalName() + " " + stamp();
  T.adMedia = (a) => (a.file ? "file" : a.libUrl ? "library" : "");

  // The draft is kept in this browser (not video files) so closing by accident loses nothing.
  const KEY = "rv_tt_draft2";
  const strip = (D) => ({ ...D, busy: false, error: "", done: null, groups: D.groups.map((g) => ({ ...g, ads: g.ads.map(({ file, ...a }) => ({ ...a, fileUrl: a.libUrl ? a.libUrl : "", fileName: a.libUrl ? a.fileName : "" })) })) });
  T.saveDraft = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...strip(T.D), at: Date.now() })); T.D.savedAt = Date.now(); } catch (_) { /* private mode: no draft */ } };
  T.loadDraft = () => { try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); if (j && j.groups && j.groups.length && Date.now() - j.at < 7 * 864e5) { T.D = { ...T.fresh(), ...j, step: 0, gi: 0, ai: 0 }; return true; } } catch (_) { /* ignore */ } return false; };
  T.clearDraft = () => { try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ } };
})();
