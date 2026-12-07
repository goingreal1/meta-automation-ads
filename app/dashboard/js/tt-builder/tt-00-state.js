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
  T.fresh = () => ({
    step: 0, seen: 0, goal: "sales", dest: "website", budgetLevel: "campaign", name: "", defaultName: "", acct: "", pixel: "", event: "purchase", budget: "5000",
    country: "NG", age: "all", gender: "", identity: "", file: null, fileUrl: "", fileName: "", text: "", cta: "SHOP_NOW", url: "", paused: true, busy: false, error: "", done: null, savedAt: 0,
  });
  T.D = T.fresh();
  T.goalName = () => (T.GOALS.find((g) => g[0] === T.D.goal) || T.GOALS[0])[1];
  T.needsPixel = () => !!(T.GOALS.find((g) => g[0] === T.D.goal) || [])[3];
  T.campaignName = () => T.D.name.trim() || T.goalName() + " " + stamp();

  // The draft is kept in this browser (not the video file itself) so closing by accident loses nothing.
  const KEY = "rv_tt_draft";
  T.saveDraft = () => { try { const { file, busy, error, done, ...rest } = T.D; localStorage.setItem(KEY, JSON.stringify({ ...rest, at: Date.now() })); T.D.savedAt = Date.now(); } catch (_) { /* private mode: no draft */ } };
  T.loadDraft = () => { try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); if (j && Date.now() - j.at < 7 * 864e5) { T.D = { ...T.fresh(), ...j, fileUrl: "", fileName: "", step: 0 }; return true; } } catch (_) { /* ignore */ } return false; };
  T.clearDraft = () => { try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ } };
})();
