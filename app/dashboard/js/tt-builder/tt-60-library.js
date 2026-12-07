// TikTok campaign builder, part 8: "Library". Picks a video the person already uploaded to Revora (creative_assets), so it is not uploaded
// again. Opens on the product chosen in step 1. The chosen video's address is sent to TikTok, which fetches it from there.
(function () {
  const T = window.TTB, esc = T.esc;
  let assets = null, q = "", prod = "";
  const shown = () => (assets || []).filter((a) => (!prod || a.product_id === prod) && (!q || [a.display_name, a.file_name, a.headline, a.primary_text].some((t) => String(t || "").toLowerCase().includes(q))));
  const name = (a) => a.display_name || a.file_name || "Video";
  const grid = () => { const m = document.getElementById("ttbLibGrid"); if (!m) return;
    if (assets === null) { m.innerHTML = `<p class="ttb-empty">Loading your videos…</p>`; return; }
    const l = shown();
    m.innerHTML = l.length ? l.map((a) => `<button type="button" class="ttb-asset" data-use="${esc(a.id)}"><video src="${esc(a.public_url)}#t=0.5" muted preload="metadata" playsinline></video><b>${esc(name(a))}</b>${a.headline ? `<small>${esc(a.headline)}</small>` : ""}</button>`).join("")
      : `<p class="ttb-empty">${assets.length ? "No videos match. Try another product or search." : "You have no videos yet. Close this and upload one."}</p>`; };
  T.openLibrary = async function () {
    document.getElementById("ttbLib")?.remove(); q = ""; prod = T.D.productId || "";
    const el = document.createElement("div"); el.id = "ttbLib"; el.className = "ttb-lib";
    el.innerHTML = `<div class="ttb-libwin"><div class="ttb-libh"><b>Choose a video</b><button type="button" class="ttb-x" data-libclose aria-label="Close">✕</button></div>
      <div class="ttb-libbar"><input type="search" placeholder="Search your videos" data-libq><select data-libp><option value="">All products</option>${(T.products || []).map((p) => `<option value="${esc(p.id)}"${p.id === prod ? " selected" : ""}>${esc(p.product_name)}</option>`).join("")}</select></div>
      <div class="ttb-libgrid" id="ttbLibGrid"></div></div>`;
    document.querySelector("#ttbOverlay .ttb-win").appendChild(el);
    el.addEventListener("click", (e) => {
      if (e.target === el || e.target.closest("[data-libclose]")) return el.remove();
      const u = e.target.closest("[data-use]"); if (!u) return;
      const a = assets.find((x) => x.id === u.dataset.use), ad = T.A(); if (!a) return;
      Object.assign(ad, { file: null, libUrl: a.public_url, fileUrl: a.public_url, fileName: name(a) });
      if (!ad.text.trim() && a.primary_text) ad.text = String(a.primary_text).slice(0, 100);
      el.remove(); T.afterPick("");
    });
    el.addEventListener("input", (e) => { if (e.target.matches("[data-libq]")) { q = e.target.value.trim().toLowerCase(); grid(); } });
    el.addEventListener("change", (e) => { if (e.target.matches("[data-libp]")) { prod = e.target.value; grid(); } });
    grid();
    if (assets === null) {
      try { assets = ((await sbQuery("creative_assets", "select=id,asset_type,public_url,file_name,display_name,product_id,primary_text,headline&asset_type=eq.video&order=uploaded_at.desc&limit=200&or=(uploaded_by.is.null,uploaded_by.neq.ai_chat)")) || []).filter((a) => a.public_url); } catch (e) { assets = []; }
      grid();
    }
  };
})();
