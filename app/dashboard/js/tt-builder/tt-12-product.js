// TikTok campaign builder, part 2b: the product. Picking one fills the website link, the words and the button on every ad that is still empty
// (the same rule as Meta's builder), and the video Library opens on that product's videos. Products come from the same table Meta uses.
(function () {
  const T = window.TTB;
  T.products = null; // null = loading, [] = none
  T.loadProducts = async function () {
    try { T.products = (await sbQuery("products", "is_active=eq.true&select=id,product_name,landing_page_url,ad_primary_text,ad_headline,ad_cta_type&order=product_name.asc")) || []; } catch (e) { T.products = []; }
  };
  // fill what is empty on one ad from the product
  T.fillFromProduct = function (ad) {
    const p = T.product(); if (!p) return;
    if (!ad.url && p.landing_page_url) ad.url = p.landing_page_url;
    if (!ad.text.trim()) ad.text = String(p.ad_primary_text || p.ad_headline || "").slice(0, 100);
    if (p.ad_cta_type && T.CTAS.some((c) => c[0] === p.ad_cta_type) && ad.cta === "SHOP_NOW") ad.cta = p.ad_cta_type;
  };
  T.setProduct = function (id) { T.D.productId = id || ""; for (const g of T.D.groups) for (const a of g.ads) T.fillFromProduct(a); };
})();
