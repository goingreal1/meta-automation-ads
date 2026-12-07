// Multi-platform builder, part 2: what the person's platform logins hold (ad accounts, pixels, the profiles ads run as) and their products.
// Read through the shared helper in 60-platforms.js (bvPlatData), so nothing new is asked of TikTok or Snapchat while the builder is open.
(function () {
  const M = window.MPB;
  const CODE = { t: "tt", s: "snap" }; // Meta (m) is read from accountsList below
  M.rows = { m: [], t: [], s: [] }; // one row per ad account: { c: connection, a: account, profiles, profile, pixel, configured }
  M.load = async function () {
    const all = typeof window.bvPlatData === "function" ? await window.bvPlatData() : [];
    for (const k of Object.keys(CODE)) M.rows[k] = all.filter((r) => r.plat === CODE[k]);
    // Meta ad accounts come from the dashboard's own list (the Meta builder uses the same one)
    const dg = (v) => String(v || "").replace(/\D/g, "");
    M.rows.m = (typeof accountsList !== "undefined" ? accountsList || [] : []).map((a) => {
      const pg = dg(a.fb_page_id), px = dg(a.meta_pixel_id);
      return { c: { id: a.id }, a: { id: a.id, name: a.name || "Meta account", currency: a.currency || "NGN", pixels: px ? [{ id: px, name: a.pixel_name || "Dataset " + px }] : [], pages: pg ? [{ id: pg, name: a.fb_page_name || "Page " + pg }] : [] },
        profiles: pg ? [{ id: pg, name: a.fb_page_name || "Page " + pg }] : [], profile: pg ? { id: pg } : null, pixel: px ? { id: px } : null, configured: !!(pg && px) };
    });
    M.fixAll();
  };
  M.connected = (k) => (M.rows[k] || []).length > 0;
  M.row = (k) => (M.rows[k] || []).find((r) => r.a.id === M.D.acct[k]) || null;
  M.pixels = (k) => (M.row(k) ? M.row(k).a.pixels || [] : []);
  M.profiles = (k) => (M.row(k) ? M.row(k).profiles || [] : []);
  M.cur = (k) => (M.row(k) && M.row(k).a.currency) || "";
  // keep the chosen account, and what belongs to it (pixel, profile), valid
  M.fix = function (k) {
    const D = M.D, rows = M.rows[k] || []; if (!rows.length) return;
    if (!rows.find((r) => r.a.id === D.acct[k])) D.acct[k] = (rows.find((r) => r.configured) || rows[0]).a.id;
    const r = M.row(k), o = D.ov[k], px = M.pixels(k).map((p) => p.id), pr = M.profiles(k).map((p) => p.id), pf = { m: "page", t: "identity", s: "profile" }[k];
    if (!px.includes(o.pixel)) o.pixel = (r.pixel && r.pixel.id) || px[0] || "";
    if (!pr.includes(o[pf])) o[pf] = (r.profile && r.profile.id) || pr[0] || "";
  };
  M.fixAll = () => { for (const k of ["m", ...Object.keys(CODE)]) M.fix(k); };
  M.money = (k, v) => (M.cur(k) ? M.cur(k) + " " : "") + Number(String(v).replace(/,/g, "") || 0).toLocaleString("en-US");
  M.num = (v) => Number(String(v == null ? "" : v).replace(/,/g, "")) || 0;

  // products: the same table the Meta builder uses. Picking one fills the link, text and headline that are still empty.
  M.products = null;
  M.loadProducts = async function () {
    try { M.products = (await sbQuery("products", "is_active=eq.true&select=id,product_name,landing_page_url,ad_primary_text,ad_headline,ad_cta_type&order=product_name.asc")) || []; } catch (e) { M.products = []; }
  };
  M.setProduct = function (id) {
    const D = M.D, p = (M.products || []).find((x) => x.id === id); D.productId = id || ""; if (!p) return;
    if (!D.url && p.landing_page_url) D.url = p.landing_page_url;
    if (!D.text.trim() && (p.ad_primary_text || p.ad_headline)) D.text = String(p.ad_primary_text || p.ad_headline).slice(0, 100);
    if (!D.headline.trim() && p.ad_headline) D.headline = String(p.ad_headline).slice(0, 34);
    if (p.ad_cta_type && M.CTAS.some((c) => c[0] === p.ad_cta_type) && D.cta === "SHOP_NOW") D.cta = p.ad_cta_type;
  };
})();
