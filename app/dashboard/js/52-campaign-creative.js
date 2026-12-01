// Revora dashboard: CAMPAIGN BUILDER CREATIVE. The "Choose a creative" window, uploads (with the whole-image fit from
// 08-ad-detail-previews-ads-manager.js), Meta's preview, and how a chosen creative looks on the Ad screen.

const bcPicker = { assets: [], tab: "all", q: "", product: "", chosen: null, posts: null, busy: "" };
const BC_PICKER_TABS = [["all", "All"], ["video", "Videos"], ["image", "Pictures"], ["carousel", "Carousels"], ["post", "Page posts and Post ID"]];
const bcKind = (a) => (a.asset_type === "video" ? "Video" : a.asset_type === "carousel" ? `Carousel, ${(a.carousel_cards || []).length} cards` : a.asset_type === "post" ? "Page post" : "Picture");
const bcAssetName = (a) => a.display_name || a.file_name || "Creative";
const bcFileUrls = new WeakMap(); // one preview address per file, so redrawing does not reload it
const bcFileUrl = (file) => { if (!bcFileUrls.has(file)) bcFileUrls.set(file, URL.createObjectURL(file)); return bcFileUrls.get(file); };

function bcAssetMedia(a, cls) {
  const src = a.asset_type === "carousel" ? (a.carousel_cards || [])[0]?.image_url || a.public_url : a.public_url;
  if (a.asset_type === "video") return `<video class="${cls}" src="${escH(src)}#t=0.5" muted preload="metadata" playsinline></video>`;
  if (!src || /facebook\.com/.test(src)) return `<div class="${cls} cb-nopic">${escH(bcKind(a))}</div>`;
  return `<img class="${cls}" src="${escH(src)}" alt="" loading="lazy">`;
}
function bcMediaHtml(ad, cls) {
  if (ad.file) return ad.file.type.startsWith("video/") ? `<video class="${cls}" src="${bcFileUrl(ad.file)}" muted controls playsinline></video>` : `<img class="${cls}" src="${bcFileUrl(ad.file)}" alt="">`;
  return ad.reuse ? bcAssetMedia(ad.reuse, cls) : "";
}
function bcChosenHtml(ad) {
  if (!ad.file && !ad.reuse) return `<div class="cb-none" ondragover="event.preventDefault()" ondrop="event.preventDefault();bcUseFile(event.dataTransfer.files[0])">No creative chosen yet. Choose one from your vault, upload one, or use a post. You can also drop a file here.</div>`;
  const name = ad.file ? ad.file.name : bcAssetName(ad.reuse);
  const note = ad.file ? `New upload, ${(ad.file.size / 1048576).toFixed(1)} MB` : `${bcKind(ad.reuse)}, from your vault`;
  const fit = !ad.fit || !ad.file ? "" : ad.file === ad.fit.fitted
    ? `<div class="bv-fitnote">✓ Your image is ${ad.fit.from}, taller or wider than Meta shows in Feed, so it was fitted so Meta shows <b>all</b> of it. <a onclick="bcUseVersion('orig')">Use my original instead</a></div>`
    : `<div class="bv-fitnote warn">⚠ Using your original (${ad.fit.from}). Meta will crop it in Feed. <a onclick="bcUseVersion('fitted')">Fit the whole image</a></div>`;
  return `<div class="cb-chosen">${bcMediaHtml(ad, "cb-thumb")}<div><b>${escH(name)}</b><small>${escH(note)}</small></div><button type="button" class="cb-btn" onclick="bcOpenPicker()">Change</button><button type="button" class="cb-btn" onclick="bcRemoveCreative()">Remove</button></div>${fit}`;
}

async function bcUseFile(file) {
  if (!CB || !file) return;
  if (!/^(image|video)\//.test(file.type)) { bvToast("Choose a video or a picture."); return; }
  const mine = CB, id = CB.adId;
  let fitted = null;
  if (file.type.startsWith("image/")) { try { fitted = await bvFitImage(file); } catch (e) { console.error("image fit", e); } }
  const ad = CB === mine ? bcAdById(id) : null; if (!ad) return;
  Object.assign(ad, { file: fitted || file, reuse: null, fit: fitted ? { orig: file, fitted, from: fitted.fitFrom } : null });
  bcRender(); bcChanged();
}
function bcUseVersion(which) { const ad = bcAdById(CB.adId); ad.file = ad.fit[which]; bcRender(); bcChanged(); }
function bcRemoveCreative() { Object.assign(bcAdById(CB.adId), { file: null, reuse: null, fit: null }); bcRender(); bcChanged(); }

async function bcMetaPreview() {
  const ad = bcAdById(CB.adId);
  if (!activeAccountId) { bvToast("Pick an ad account first."); return; }
  bvOpenSheet("bvPreviewOverlay", `<button class="bv-modal-close" data-sheet-close onclick="bvCloseSheet('bvPreviewOverlay')">✕</button><div class="ph-title">Preview</div><div class="empty" style="padding:30px;"><span class="spin"></span> Asking Meta to draw your ad…</div>`, 560);
  try {
    const url = ad.file.__previewUrl || await bvUploadFitted(ad.file);
    ad.file.__previewUrl = url;
    const r = await amCall({ action: "ad_preview", ad_account_id: activeAccountId, spec: { ...(CB.pageId ? { page_id: CB.pageId } : {}), image_url: url, message: ad.primary_text, headline: ad.headline, description: ad.description, destination: bcDest(), link: CB.landingUrl, cta: ad.cta_type } });
    if (!r?.ok) throw new Error(r?.error || "Meta could not draw a preview.");
    bvShowPreviewSheet(CB.campaignName, r.previews, ad.fit && ad.file === ad.fit.fitted ? "Your image was fitted so Meta shows all of it." : "", { image: url, message: ad.primary_text, cta: bcIsWa() ? "Chat on WhatsApp" : "Learn more" });
  } catch (e) {
    bvCloseSheet("bvPreviewOverlay");
    bvToast("Preview failed: " + e.message);
  }
}

// ── "Choose a creative" ──
// every launch keeps its own row for the same media and words: show each only once
function bcUniqueAssets(list) {
  const seen = new Set();
  return list.filter((a) => {
    const key = [a.asset_type, a.storage_path || a.public_url, a.primary_text || "", a.headline || ""].join("|");
    return a.public_url && !seen.has(key) && seen.add(key);
  });
}
async function bcPickerLoad() {
  bcPicker.busy = "Loading your creatives…"; bcPickerDraw();
  try {
    const rows = await sbQuery("creative_assets", "select=*&order=uploaded_at.desc&limit=300&or=(uploaded_by.is.null,uploaded_by.neq.ai_chat)");
    if (!Array.isArray(rows)) throw new Error("no list");
    bcPicker.assets = bcUniqueAssets(rows);
    bcPicker.busy = "";
  } catch (e) { console.error("creative picker", e); bcPicker.busy = "error"; }
  bcPickerDraw();
}
function bcPickerShown() {
  const q = bcPicker.q.trim().toLowerCase();
  return bcPicker.assets.filter((a) => (bcPicker.tab === "all" || (a.asset_type || "image") === bcPicker.tab) && (!bcPicker.product || a.product_id === bcPicker.product)
    && (!q || [bcAssetName(a), a.headline, a.primary_text].some((t) => String(t || "").toLowerCase().includes(q))));
}
function bcPickerGrid() {
  if (bcPicker.busy === "error") return `<div class="cb-empty">Could not load your creatives. <button type="button" class="cb-btn" onclick="bcPickerLoad()">Try again</button></div>`;
  if (bcPicker.busy) return `<div class="cb-empty"><span class="spin"></span> ${escH(bcPicker.busy)}</div>`;
  const list = bcPickerShown();
  if (!list.length) return `<div class="cb-empty">${bcPicker.assets.length ? "Nothing matches. Try another tab, product or search." : "You have no creatives yet. Tap Upload new."}</div>`;
  return list.map((a) => `<button type="button" class="cb-asset${bcPicker.chosen === a.id ? " on" : ""}" onclick="bcPickerChoose('${a.id}')" ondblclick="bcPickerChoose('${a.id}');bcPickerUse()" aria-pressed="${bcPicker.chosen === a.id}">${bcAssetMedia(a, "cb-assetpic")}<span><i></i><span><b>${escH(bcAssetName(a))}</b><small>${escH(bcKind(a))}${a.headline ? " · " + escH(a.headline) : ""}</small></span></span></button>`).join("");
}
function bcPickerPostArea() {
  if (bcPicker.tab !== "post") return "";
  const posts = bcPicker.posts;
  return `<div class="cb-postadd"><input id="cbPostId" class="cb-i" placeholder="Enter a post ID or paste the post link"><button type="button" class="cb-btn cb-primary" onclick="bcPickerAddPost(document.getElementById('cbPostId').value)">Add post</button><button type="button" class="cb-btn" onclick="bcPickerMyPosts()">Show my Page posts</button></div>`
    + (!posts ? "" : `<div class="cb-posts">${posts.length ? posts.map((p) => `<div>${p.picture ? `<img src="${escH(p.picture)}" alt="">` : "<span></span>"}<span>${escH(p.text || "(no words)")}</span><button type="button" class="cb-btn" onclick="bcPickerAddPost('${escH(p.post_id)}')">Add</button></div>`).join("") : `<p class="cb-empty">No posts found on this ad account's Page.</p>`}</div>`);
}
function bcPickerDraw() {
  const grid = document.getElementById("cbGrid"); if (!grid) return;
  grid.innerHTML = bcPickerGrid();
  document.getElementById("cbPostArea").innerHTML = bcPickerPostArea();
  document.querySelectorAll("#cbPicker [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === bcPicker.tab));
  const chosen = bcPicker.assets.find((a) => a.id === bcPicker.chosen);
  document.getElementById("cbChosenCount").textContent = chosen ? "1 chosen: " + bcAssetName(chosen) : "Nothing chosen yet";
  document.getElementById("cbUse").disabled = !chosen;
}
function bcOpenPicker(tab) {
  document.getElementById("cbPicker")?.remove();
  Object.assign(bcPicker, { tab: tab || "all", q: "", product: CB.productId || "", chosen: null, posts: null });
  const overlay = document.createElement("div");
  overlay.id = "cbPicker";
  overlay.className = "bv-overlay";
  overlay.innerHTML = `<div class="bv-modal cb-picker" role="dialog" aria-label="Choose a creative">
    <div class="cb-pickerhead"><div><b>Choose a creative</b><small>For "${escH(bcAdById(CB.adId)?.name || "this ad")}"</small></div><button type="button" class="cb-btn" onclick="bcClosePicker()" aria-label="Close">✕</button></div>
    <div class="cb-pickerbar">${BC_PICKER_TABS.map(([k, label]) => `<button type="button" class="cb-tab" data-tab="${k}" onclick="bcPicker.tab='${k}';bcPickerDraw()">${label}</button>`).join("")}
      <select class="cb-i" aria-label="Product" onchange="bcPicker.product=this.value;bcPickerDraw()"><option value="">All products</option>${CB.products.map((p) => `<option value="${escH(p.id)}" ${p.id === bcPicker.product ? "selected" : ""}>${escH(p.product_name)}</option>`).join("")}</select>
      <button type="button" class="cb-btn cb-primary" onclick="bcClosePicker();document.getElementById('cbFile').click()">Upload new</button></div>
    <div class="cb-pickersearch"><input type="search" class="cb-i" placeholder="Search your creatives" oninput="bcPicker.q=this.value;bcPickerDraw()"></div>
    <div id="cbPostArea"></div><div id="cbGrid"></div>
    <div class="cb-pickerfoot"><span id="cbChosenCount"></span><span><button type="button" class="cb-btn" onclick="bcClosePicker()">Cancel</button><button type="button" class="cb-btn cb-primary" id="cbUse" onclick="bcPickerUse()">Use this creative</button></span></div></div>`;
  document.body.appendChild(overlay);
  bcPickerDraw();
  bcPickerLoad();
}
function bcClosePicker() { document.getElementById("cbPicker")?.remove(); bcRender(); }
function bcPickerChoose(id) { bcPicker.chosen = id; bcPickerDraw(); }
// the creative's saved words fill the ad, like Meta filling them from a post
function bcPickerUse() {
  const asset = bcPicker.assets.find((a) => a.id === bcPicker.chosen), ad = bcAdById(CB.adId);
  if (!asset || !ad) return;
  Object.assign(ad, { reuse: asset, file: null, fit: null });
  for (const key of ["primary_text", "headline", "description", "cta_type"]) if (asset[key]) ad[key] = asset[key];
  bcClosePicker();
  bcChanged();
}
async function bcPickerMyPosts() {
  bcPicker.busy = "Reading your Page posts…"; bcPickerDraw();
  const r = await sbFn("ads-manager", { action: "page_posts", ad_account_id: activeAccountId, ...(CB.pageId ? { page_id: CB.pageId } : {}) }).catch((e) => ({ error: e.message }));
  bcPicker.busy = "";
  if (r?.ok) bcPicker.posts = r.posts || []; else bvToast(r?.error || "Could not read your Page posts.", "err");
  bcPickerDraw();
}
async function bcPickerAddPost(value) {
  const post = String(value || "").trim();
  if (!post) { bvToast("Enter a post ID or paste the post link.", "err"); return; }
  bcPicker.busy = "Adding the post…"; bcPickerDraw();
  const r = await sbFn("ads-manager", { action: "add_page_post", ad_account_id: activeAccountId, ...(CB.pageId ? { page_id: CB.pageId } : {}), post_id: post, ...(CB.productId ? { product_id: CB.productId } : {}) }).catch((e) => ({ error: e.message }));
  bcPicker.busy = "";
  if (!r?.ok) { bvToast(r?.error || "Meta could not read that post.", "err"); bcPickerDraw(); return; }
  Object.assign(bcPicker, { posts: null, product: "" });
  await bcPickerLoad();
  bcPickerChoose(r.creative_id);
}
