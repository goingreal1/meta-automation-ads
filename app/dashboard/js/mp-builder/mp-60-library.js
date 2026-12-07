// Multi-platform builder, part 8: "Library". Picks videos the person already uploaded to Revora (creative_assets), so they are not uploaded again.
// Opens on the product chosen in step 2. Several videos can be ticked before pressing Add.
(function () {
  const M = window.MPB, esc = M.esc;
  let assets = null, q = "", prod = "", chosen = new Set();
  const name = (a) => a.display_name || a.file_name || "Video";
  const shown = () => (assets || []).filter((a) => (!prod || a.product_id === prod) && (!q || [a.display_name, a.file_name, a.headline, a.primary_text].some((t) => String(t || "").toLowerCase().includes(q))));
  const grid = () => { const m = document.getElementById("mpbLibGrid"); if (!m) return;
    if (assets === null) { m.innerHTML = `<p class="ttb-empty">Loading your videos…</p>`; return; }
    const l = shown();
    m.innerHTML = l.length ? l.map((a) => `<button type="button" class="ttb-asset${chosen.has(a.id) ? " on" : ""}" data-use="${esc(a.id)}"><video src="${esc(a.public_url)}#t=0.5" muted preload="metadata" playsinline></video><b>${esc(name(a))}</b></button>`).join("") : `<p class="ttb-empty">${assets.length ? "No videos match. Try another product or search." : "You have no videos yet. Close this and upload one."}</p>`;
    const n = document.getElementById("mpbLibAdd"); if (n) n.textContent = chosen.size ? "Add " + chosen.size + " video" + (chosen.size === 1 ? "" : "s") : "Add"; };
  M.openLibrary = async function () {
    document.getElementById("mpbLib")?.remove(); q = ""; prod = M.D.productId || ""; chosen = new Set();
    const el = document.createElement("div"); el.id = "mpbLib"; el.className = "ttb-lib";
    el.innerHTML = `<div class="ttb-libwin"><div class="ttb-libh"><b>Choose videos</b><button type="button" class="ttb-x" data-libclose aria-label="Close">✕</button></div>
      <div class="ttb-libbar"><input type="search" placeholder="Search your videos" data-libq><select data-libp><option value="">All products</option>${(M.products || []).map((p) => `<option value="${esc(p.id)}"${p.id === prod ? " selected" : ""}>${esc(p.product_name)}</option>`).join("")}</select><button type="button" class="ttb-btn pri" id="mpbLibAdd" data-libadd>Add</button></div>
      <div class="ttb-libgrid" id="mpbLibGrid"></div></div>`;
    document.querySelector("#mpbOverlay .ttb-win").appendChild(el);
    el.addEventListener("click", (e) => {
      if (e.target === el || e.target.closest("[data-libclose]")) return el.remove();
      if (e.target.closest("[data-libadd]")) {
        for (const a of assets.filter((x) => chosen.has(x.id))) if (M.D.vids.length < 20 && !M.D.vids.some((v) => v.libUrl === a.public_url)) { { const v = M.newVid({ libUrl: a.public_url, fileUrl: a.public_url, fileName: name(a) }); M.fillCopy(v, { text: a.primary_text, head: a.headline }); if (!v.m.text.trim()) M.fillCopy(v, M.productCopy()); M.D.vids.push(v); M.D.ai = M.D.vids.length - 1; } }
        el.remove(); M.afterPick(""); return;
      }
      const u = e.target.closest("[data-use]"); if (!u) return;
      chosen.has(u.dataset.use) ? chosen.delete(u.dataset.use) : chosen.add(u.dataset.use); grid();
    });
    el.addEventListener("input", (e) => { if (e.target.matches("[data-libq]")) { q = e.target.value.trim().toLowerCase(); grid(); } });
    el.addEventListener("change", (e) => { if (e.target.matches("[data-libp]")) { prod = e.target.value; grid(); } });
    grid();
    if (assets === null) {
      try { assets = (await sbQuery("creative_assets", "select=id,asset_type,public_url,file_name,display_name,product_id,primary_text,headline&asset_type=eq.video&order=uploaded_at.desc&limit=200&or=(uploaded_by.is.null,uploaded_by.neq.ai_chat)")) || []; } catch (_) { assets = []; }
      grid();
    }
  };
})();
