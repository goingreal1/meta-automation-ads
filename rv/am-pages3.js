/* Revora Ads Manager: Creative. Every picture and video saved for each product (the same library the Revora dashboard uses).
   Read-only here: uploading and editing the words stays where the product is set up, with a link to it. */
(function () {
  const AM = window.AM, S = AM.S, esc = AM.esc, ic = AM.ic, sb = AM.sb;
  const st = { rows: null, loading: false, error: "", product: "all", kind: "image", q: "", open: null };
  const STATUS = { untested: ["mut", "Not tested"], pending_test: ["mut", "Waiting to test"], testing: ["warn", "Testing"], active: ["warn", "Testing"], winner: ["ok", "Winner"], winning: ["ok", "Winner"], loser: ["bad", "Not working"], paused: ["mut", "Paused"] };
  const stat = (r) => STATUS[String(r.test_status || "untested")] || ["mut", String(r.test_status || "Not tested").replace(/_/g, " ")];
  const kindOf = (r) => (r.carousel_cards && r.carousel_cards.length ? "carousel" : r.asset_type === "video" ? "video" : "image");
  const ago = (t) => { const s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000); return s < 3600 ? Math.max(1, Math.floor(s / 60)) + " min ago" : s < 86400 ? Math.floor(s / 3600) + " h ago" : Math.floor(s / 86400) + " days ago"; };

  async function load(force) {
    if (st.loading || (st.rows && !force)) return;
    st.loading = true; st.error = "";
    const { data, error } = await sb.from("creative_assets")
      .select("id,product_id,asset_type,public_url,file_name,display_name,test_status,uploaded_at,headline,primary_text,description,cta_type,carousel_cards,products(product_name)")
      .or("uploaded_by.is.null,uploaded_by.neq.ai_chat").order("uploaded_at", { ascending: false }).limit(300);
    st.loading = false;
    if (error) st.error = error.message; else st.rows = data || [];
    if (S.page === "creative") AM.draw();
  }
  const prev = AM.onPage;
  AM.onPage = (p) => { if (prev) prev(p); if (p === "creative") load(); };

  const thumb = (r) => {
    const url = r.public_url || (r.carousel_cards && r.carousel_cards[0] && (r.carousel_cards[0].image_url || r.carousel_cards[0].url)) || "";
    if (!url) return `<div class="cr-ph">${ic("img")}</div>`;
    return kindOf(r) === "video" ? `<video src="${esc(url)}#t=0.5" preload="metadata" muted playsinline></video>` : `<img src="${esc(url)}" alt="" loading="lazy">`;
  };
  const name = (r) => r.display_name || r.headline || String(r.file_name || "Untitled").replace(/\.[a-z0-9]+$/i, "");

  AM.pages.creative = function () {
    if (st.error) return `<section class="card" style="padding:24px"><h2 class="h3">Could not load your creatives</h2><p class="hint" style="margin:6px 0 0">${esc(st.error)}</p></section>`;
    if (!st.rows) return `<div class="cr-grid">${"<div class=\"skel\" style=\"height:220px\"></div>".repeat(6)}</div>`;
    const prods = [...new Map(st.rows.filter((r) => r.product_id).map((r) => [r.product_id, (r.products && r.products.product_name) || "Product"])).entries()];
    const q = st.q.trim().toLowerCase();
    const list = st.rows.filter((r) => (st.kind === "all" || kindOf(r) === st.kind) && (st.product === "all" || r.product_id === st.product) && (!q || (name(r) + " " + ((r.products && r.products.product_name) || "") + " " + (r.headline || "")).toLowerCase().includes(q)));
    const groups = new Map();
    list.forEach((r) => { const k = r.product_id || "none"; if (!groups.has(k)) groups.set(k, { name: (r.products && r.products.product_name) || "No product yet", rows: [] }); groups.get(k).rows.push(r); });
    const card = (r) => { const [c, t] = stat(r); return `<button type="button" class="cr-card" data-cr="${esc(r.id)}"><span class="cr-img">${thumb(r)}${kindOf(r) !== "image" ? `<i class="cr-tag">${kindOf(r) === "video" ? "Video" : "Carousel"}</i>` : ""}</span><span class="cr-meta"><b>${esc(name(r))}</b><span class="hint">${esc(ago(r.uploaded_at))}</span><span class="pill ${c}">${esc(t)}</span></span></button>`; };
    const kinds = [["image", "Pictures"], ["video", "Videos"], ["carousel", "Carousels"], ["all", "All"]];
    const body = groups.size ? [...groups.values()].map((g) => `<section class="cr-group"><h3 class="h3">${esc(g.name)} <span class="hint">${g.rows.length}</span></h3><div class="cr-grid">${g.rows.map(card).join("")}</div></section>`).join("")
      : `<section class="card" style="padding:28px"><h2 class="h3">${st.rows.length ? "Nothing matches" : "No creatives yet"}</h2><p class="hint" style="margin:6px 0 14px">${st.rows.length ? "Try another product or filter." : "Add pictures to a product in your Revora dashboard and they show up here."}</p>${st.rows.length ? "" : `<a class="btn pri" href="${AM.DASH}" target="_blank" rel="noopener">Open Revora</a>`}</section>`;
    const open = st.open && st.rows.find((r) => r.id === st.open);
    return `<div class="bar" style="margin-bottom:14px">
      <input class="search" id="crq" placeholder="Search creatives" value="${esc(st.q)}" aria-label="Search creatives">
      <select class="sel-s" id="crp" aria-label="Product"><option value="all">All products</option>${prods.map(([id, n]) => `<option value="${esc(id)}"${st.product === id ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
      <span class="sp"></span>${kinds.map(([k, l]) => `<button type="button" class="btn sm${st.kind === k ? " pri" : ""}" data-crk="${k}">${l}</button>`).join("")}
      <a class="btn sm" href="${AM.DASH}" target="_blank" rel="noopener" title="Upload and edit creatives where the product is set up">${ic("plus")}Add</a></div>${body}${open ? drawer(open) : ""}`;
  };

  function drawer(r) {
    const [c, t] = stat(r), url = r.public_url || "";
    const media = url ? (kindOf(r) === "video" ? `<video src="${esc(url)}" controls playsinline style="width:100%;border-radius:12px;background:#000"></video>` : `<img src="${esc(url)}" alt="" style="width:100%;border-radius:12px">`) : "";
    const row = (l, v) => v ? `<div style="margin-top:12px"><div class="hint">${l}</div><div style="margin-top:2px;white-space:pre-wrap">${esc(v)}</div></div>` : "";
    return `<div class="ov4" data-crclose></div><aside class="drawer" role="dialog" aria-label="${esc(name(r))}"><div style="display:flex;align-items:flex-start;gap:12px"><div style="flex:1"><h2>${esc(name(r))}</h2><div class="hint" style="margin-top:4px">${esc((r.products && r.products.product_name) || "No product")} · ${esc(ago(r.uploaded_at))}</div></div><button type="button" class="btn sm" data-crclose>Close</button></div>
      <div style="margin:14px 0"><span class="pill ${c}">${esc(t)}</span></div>${media}${row("Headline", r.headline)}${row("Main text", r.primary_text)}${row("Description", r.description)}${row("Button", r.cta_type && String(r.cta_type).replace(/_/g, " ").toLowerCase())}
      <div style="margin-top:18px"><a class="btn" href="${AM.DASH}" target="_blank" rel="noopener">Edit in Revora</a></div></aside>`;
  }

  AM.onClick((e) => {
    const t = e.target;
    if (t.closest("[data-crclose]")) { st.open = null; AM.draw(); return true; }
    const k = t.closest("[data-crk]"); if (k) { st.kind = k.dataset.crk; AM.draw(); return true; }
    const c = t.closest("[data-cr]"); if (c) { st.open = c.dataset.cr; AM.draw(); return true; }
    return false;
  });
  AM.onChange((e) => {
    if (e.target.id === "crp") { st.product = e.target.value; AM.draw(); return true; }
    return false;
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "crq") return;
    st.q = e.target.value; const pos = e.target.selectionStart; AM.draw();
    const n = document.getElementById("crq"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) { /* ignore */ } }
  });
})();
