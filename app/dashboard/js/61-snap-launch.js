// Launch an ad on Snapchat from Revora. Opened from Settings > Ad accounts > Snapchat ("Launch an ad").
// The picture or video comes from the creative vault. Pictures are fitted onto Snapchat's tall 9:16 screen here in the browser,
// then the AWS "revora-ads" Lambda builds the media, creative, campaign, ad squad and ad on Snapchat in the ad account's own currency.
(function () {
  const esc = (s) => (typeof escH === "function" ? escH(s) : String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const COUNTRIES = [["ng", "Nigeria"], ["gh", "Ghana"], ["ke", "Kenya"], ["za", "South Africa"], ["us", "United States"], ["gb", "United Kingdom"], ["ca", "Canada"], ["ae", "United Arab Emirates"], ["sa", "Saudi Arabia"], ["eg", "Egypt"]];
  const CTAS = [["SHOP_NOW", "Shop now"], ["ORDER_NOW", "Order now"], ["LEARN_MORE", "Learn more"], ["SIGN_UP", "Sign up"], ["BOOK_NOW", "Book now"], ["GET_NOW", "Get now"]];
  const S = { conns: [], assets: [], pick: null, busy: false };
  const ok = (a) => String(a.status || "").toUpperCase() === "ACTIVE";

  // A tall 9:16 canvas (1080x1920): the picture sits whole in the middle over a soft blurred copy of itself.
  async function fitTall(blob, name) {
    const bmp = await createImageBitmap(blob);
    const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d");
    const t = document.createElement("canvas"); t.width = 18; t.height = 32;
    const tg = t.getContext("2d"); tg.imageSmoothingQuality = "high";
    const cover = Math.max(t.width / bmp.width, t.height / bmp.height);
    tg.drawImage(bmp, (t.width - bmp.width * cover) / 2, (t.height - bmp.height * cover) / 2, bmp.width * cover, bmp.height * cover);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(t, 0, 0, W, H); g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(0, 0, W, H);
    const k = Math.min(W / bmp.width, H / bmp.height), w = bmp.width * k, h = bmp.height * k;
    g.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
    bmp.close?.();
    const out = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.9));
    return new File([out], name.replace(/\.[^.]+$/, "") + "-snap.jpg", { type: "image/jpeg" });
  }
  function videoShape(url) {
    return new Promise((res) => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => res({ w: v.videoWidth, h: v.videoHeight, d: v.duration }); v.onerror = () => res(null); v.src = url; });
  }

  async function loadAssets() {
    const rows = await sbQuery("creative_assets", "select=id,file_name,display_name,asset_type,public_url,headline,product_id&order=uploaded_at.desc&limit=200&or=(uploaded_by.is.null,uploaded_by.neq.ai_chat)").catch(() => []);
    const seen = new Set();
    return (rows || []).filter((a) => ["image", "video"].includes(a.asset_type || "image") && a.public_url && !/facebook\.com/.test(a.public_url) && !seen.has(a.public_url) && seen.add(a.public_url));
  }

  function draw(box) {
    const live = S.conns.filter((c) => c.status === "active");
    const accts = live.flatMap((c) => (c.ad_accounts || []).map((a) => ({ ...a, conn: c })));
    const first = accts.find(ok) || accts[0];
    box.innerHTML = `<button class="bv-modal-close" data-sheet-close onclick="bvCloseSheet('bvSnapLaunch')">✕</button>
      <div class="ph-title" style="margin-bottom:6px;">Launch on Snapchat</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">Budgets are in your Snapchat ad account's own currency. Nothing is spent unless the ad account is active with a payment method.</div>
      <div class="field"><label>Snapchat ad account</label><select id="slAcct">${accts.map((a) => `<option value="${esc(a.id)}" ${a.id === first?.id ? "selected" : ""}>${esc(a.name)} · ${esc(a.currency)} · ${esc(a.status)}</option>`).join("")}</select><div id="slAcctNote" style="font-size:11.5px;margin-top:4px;color:var(--muted)"></div></div>
      <div class="field"><label>Public Profile (shown on the ad)</label><select id="slProf"></select></div>
      <div class="field"><label>Picture or video</label><div id="slAssets" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;max-height:210px;overflow:auto;">${S.assets.length ? S.assets.map((a) => `<button type="button" data-asset="${esc(a.id)}" style="border:2px solid ${S.pick?.id === a.id ? "var(--accent,#0071e3)" : "var(--border)"};border-radius:10px;padding:0;overflow:hidden;background:none;aspect-ratio:1;position:relative">${a.asset_type === "video" ? `<video src="${esc(a.public_url)}#t=0.5" muted preload="metadata" playsinline style="width:100%;height:100%;object-fit:cover"></video>` : `<img src="${esc(a.public_url)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">`}</button>`).join("") : '<div style="grid-column:1/-1;font-size:12px;color:var(--muted)">No pictures or videos in your vault yet. Upload one in a campaign first.</div>'}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:4px;">Pictures are fitted onto Snapchat's tall screen for you. Videos must already be tall (9:16), up to 32 MB.</div></div>
      <div class="field"><label>Name</label><input id="slName" maxlength="100" placeholder="e.g. Honjek, June"></div>
      <div class="field"><label>Headline <small style="color:var(--muted)">(up to 34 characters)</small></label><input id="slHead" maxlength="34"></div>
      <div class="field"><label>Website link</label><input id="slUrl" inputmode="url" placeholder="https://…"></div>
      <div style="display:flex;gap:10px"><div class="field" style="flex:1"><label>Button</label><select id="slCta">${CTAS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></div>
        <div class="field" style="flex:1"><label>Daily budget <span id="slCur"></span></label><input id="slBudget" inputmode="decimal" placeholder="5"></div></div>
      <div class="field"><label>Goal</label><select id="slGoal"></select></div>
      <div style="display:flex;gap:10px"><div class="field" style="flex:2"><label>Country</label><select id="slCountry">${COUNTRIES.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></div>
        <div class="field" style="flex:1"><label>Age from</label><input id="slMin" inputmode="numeric" value="18"></div><div class="field" style="flex:1"><label>to</label><input id="slMax" inputmode="numeric" value="50"></div></div>
      <div class="field"><label>People</label><select id="slGender"><option value="">Everyone</option><option value="FEMALE">Women</option><option value="MALE">Men</option></select></div>
      <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:6px 0 12px"><input type="checkbox" id="slPaused" checked> Create it switched off, so I can check it first</label>
      <button type="button" class="btn btn-a" id="slGo" style="width:100%">Create on Snapchat</button>
      <div id="slMsg" style="margin-top:10px"></div>`;
    const sync = () => {
      const a = accts.find((x) => x.id === box.querySelector("#slAcct").value); if (!a) return;
      const prof = (a.conn.profiles || []).filter((p) => p.org_id === a.org_id);
      box.querySelector("#slProf").innerHTML = (prof.length ? prof : []).map((p) => `<option value="${esc(p.id)}">${esc(p.name)}${p.snap_user_name ? " (@" + esc(p.snap_user_name) + ")" : ""}</option>`).join("") || '<option value="">No Public Profile on this account</option>';
      box.querySelector("#slCur").textContent = "(" + (a.currency || "") + ", min 5)";
      const px = a.pixels || [];
      box.querySelector("#slGoal").innerHTML = '<option value="traffic">Website visits</option>' + (px.length ? '<option value="sales">Sales (purchases)</option><option value="leads">Sign-ups</option>' : "");
      box.querySelector("#slAcctNote").innerHTML = ok(a) ? (px.length ? "" : "No Snap Pixel on this account yet, so only Website visits is offered.") : `<span style="color:#b45309">This ad account is ${esc(a.status || "not active")}. It can be created here but will not run until Snapchat activates it and a payment method is added.</span>`;
    };
    box.querySelector("#slAcct").onchange = sync; sync();
    box.querySelectorAll("[data-asset]").forEach((b) => b.onclick = () => { S.pick = S.assets.find((a) => a.id === b.dataset.asset); draw(box); });
    box.querySelector("#slGo").onclick = () => go(box, accts);
  }

  async function go(box, accts) {
    const q = (id) => box.querySelector("#" + id), msg = q("slMsg"), btn = q("slGo");
    const say = (t, kind) => { msg.innerHTML = `<div class="msg ${kind || "err"}">${esc(t)}</div>`; };
    const a = accts.find((x) => x.id === q("slAcct").value);
    if (!a) return say("Choose a Snapchat ad account.");
    if (!q("slProf").value) return say("This ad account has no Snapchat Public Profile. Create one in Snapchat, then press Refresh in Settings.");
    if (!S.pick) return say("Choose a picture or video.");
    if (!q("slName").value.trim() || !q("slHead").value.trim() || !/^https:\/\//i.test(q("slUrl").value.trim())) return say("Fill in the name, the headline and a website link starting with https://");
    const budget = Number(String(q("slBudget").value).replace(/,/g, ""));
    if (!(budget >= 5)) return say(`The daily budget must be at least 5 ${a.currency}.`);
    const paused = q("slPaused").checked;
    if (!paused && !confirm(`Start now and spend up to ${budget} ${a.currency} per day on Snapchat?`)) return;
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>'; msg.innerHTML = "";
    try {
      let url = S.pick.public_url;
      if (S.pick.asset_type === "video") {
        const v = await videoShape(url);
        if (!v || Math.abs(v.w / v.h - 9 / 16) > 0.03 || v.d < 3) throw new Error("Snapchat needs a tall 9:16 video of at least 3 seconds. Use a picture, or a video shot tall.");
      } else {
        const blob = await (await fetch(url)).blob();
        url = await window.rvUpload(supabaseClient, "snap-fit", await fitTall(blob, S.pick.file_name || "ad"));
      }
      const r = await window.bvPlatformCall("snap/launch", {
        connection_id: a.conn.id, ad_account_id: a.id, profile_id: q("slProf").value, name: q("slName").value.trim(), headline: q("slHead").value.trim(),
        url: q("slUrl").value.trim(), media_url: url, cta: q("slCta").value, daily_budget: budget, goal: q("slGoal").value, countries: [q("slCountry").value],
        min_age: Number(q("slMin").value) || 18, max_age: Number(q("slMax").value) || 50, gender: q("slGender").value || null, paused,
      });
      say(paused ? "Created on Snapchat, switched off. Check it in Snapchat Ads Manager, then switch it on." : "Created on Snapchat and switched on. Snapchat reviews new ads before they start.", "ok");
      btn.textContent = "Done";
    } catch (e) { say(e.message); btn.disabled = false; btn.textContent = "Create on Snapchat"; }
  }

  window.bvSnapLaunch = async function () {
    const ov = bvOpenSheet("bvSnapLaunch", '<div class="empty"><span class="spin"></span></div>', 560);
    const box = ov.querySelector(".bv-modal");
    try {
      S.conns = (await sbQuery("platform_connections", "select=id,status,ad_accounts,profiles&platform=eq.snapchat&order=connected_at.desc")) || [];
      if (!S.conns.some((c) => c.status === "active" && (c.ad_accounts || []).length)) { box.innerHTML = '<button class="bv-modal-close" data-sheet-close onclick="bvCloseSheet(\'bvSnapLaunch\')">✕</button><div class="ph-title">Launch on Snapchat</div><p style="color:var(--muted)">Connect Snapchat first in Settings, then Ad accounts.</p>'; return; }
      S.assets = await loadAssets(); S.pick = null;
      draw(box);
    } catch (e) { box.innerHTML = `<div class="msg err">${esc(e.message || e)}</div>`; }
  };
})();
