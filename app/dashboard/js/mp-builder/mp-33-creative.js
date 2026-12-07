// Multi-platform builder, screen 3: ADS. One video is one ad. Each ad has its own name and the words each ticked platform needs: Meta long text, TikTok up to 100
// characters, Snapchat a 34 character headline. A video from this computer is uploaded once at launch (mp-50-launch.js); a Library video is already in storage.
(function () {
  const M = window.MPB, esc = M.esc;
  M.fn = M.fn || {};
  const MAXV = 20, MAXB = 200 * 1024 * 1024;
  // fill the words that are still empty from a product or a Library video (never overwrites what the person typed)
  M.fillCopy = function (v, src) {
    if (!src) return;
    const text = String(src.text || "").trim(), head = String(src.head || "").trim();
    if (!v.m.text.trim() && text) v.m.text = text.slice(0, 500);
    if (!v.m.head.trim() && head) v.m.head = head.slice(0, 40);
    if (!v.t.trim() && (text || head)) v.t = (text || head).slice(0, 100);
    if (!v.s.trim() && head) v.s = head.slice(0, 34);
  };
  M.productCopy = () => { const p = M.product(); return p ? { text: p.ad_primary_text || p.ad_headline, head: p.ad_headline } : null; };
  M.addFile = function (file) {
    if (!file) return "";
    if (!/^video\/(mp4|quicktime|webm)$/.test(file.type)) return "Use a video file (MP4, MOV or WebM). Pictures are coming soon.";
    if (file.size > MAXB) return "That video is over 200 MB. Use a smaller one.";
    if (M.D.vids.length >= MAXV) return "You can add up to " + MAXV + " videos.";
    const v = M.newVid({ file, fileUrl: URL.createObjectURL(file), fileName: file.name }); M.fillCopy(v, M.productCopy()); M.D.vids.push(v); M.D.ai = M.D.vids.length - 1; return "";
  };
  M.removeVid = function (id) { const v = M.D.vids.find((x) => x.id === id); if (v && v.file && v.fileUrl && !M.D.vids.some((x) => x !== v && x.fileUrl === v.fileUrl)) URL.revokeObjectURL(v.fileUrl); M.D.vids = M.D.vids.filter((x) => x.id !== id); M.D.ai = Math.max(0, Math.min(M.D.ai, M.D.vids.length - 1)); };
  M.fn.pickAd = (d) => { M.D.ai = Number(d.i); };
  M.fn.dupAd = () => { const v = M.D.vids[M.D.ai]; if (!v || M.D.vids.length >= MAXV) return; const c = M.newVid({ ...JSON.parse(JSON.stringify({ m: v.m, t: v.t, s: v.s })), file: v.file, fileUrl: v.fileUrl, fileName: v.fileName, libUrl: v.libUrl, uploaded: v.uploaded, name: M.adName(v, M.D.ai) + " (copy)" }); M.D.vids.splice(M.D.ai + 1, 0, c); M.D.ai++; };
  M.fn.copyT = () => { const v = M.D.vids[M.D.ai]; if (v) v.t = v.m.text.trim().slice(0, 100); };
  const key = (k) => "vids." + M.D.ai + "." + k;
  M.steps[2] = {
    html() {
      const D = M.D, p = M.picked(), v = D.vids[D.ai], snap = p.includes("s");
      const drop = `<div class="ttb-pick"><label class="ttb-drop"><svg viewBox="0 0 24 24"><path d="M12 16V5m0 0l-4 4m4-4l4 4M5 19h14"/></svg><b>Upload a video</b><small>Tall 9:16 video works everywhere${snap ? " (Snapchat needs it, at least 3 seconds)" : ""}.</small><input type="file" id="mpbFile" accept="video/mp4,video/quicktime,video/webm" multiple hidden></label><button type="button" class="ttb-drop" data-act="library"><b>Choose from Library</b><small>Videos you already uploaded to Revora.</small></button></div>`;
      if (!v) return M.card("Your ads", drop, "Each video is one ad. You write the words for each platform next.");
      const list = D.vids.map((x, n) => `<button type="button" class="mp-li${n === D.ai ? " on" : ""}" data-fn="pickAd" data-i="${n}"><b>${esc(M.adName(x, n))}</b><small>${esc(x.fileName || "Video")}</small></button>`).join("");
      const meta = p.includes("m") ? `<div class="mp-col wide"><h5>${M.logo("m", 22)} Meta <small>about 125 characters shows best, up to 500</small></h5>
        ${M.field("Primary text " , M.area(key("m.text"), { max: 500, rows: 6, ph: "Tell people what you offer and why they should tap" }), M.cnt(key("m.text"), 500))}
        <div class="mp-two">${M.field("Headline", M.input(key("m.head"), { max: 40 }), M.cnt(key("m.head"), 40))}${M.field("Description (optional)", M.input(key("m.desc"), { max: 30 }), M.cnt(key("m.desc"), 30))}</div></div>` : "";
      const tt = p.includes("t") ? `<div class="mp-col"><h5>${M.logo("t", 22)} TikTok</h5>${M.field("Ad text", M.area(key("t"), { max: 100, rows: 3, ph: "Short and clear, up to 100 characters" }), M.cnt(key("t"), 100))}${p.includes("m") ? `<button type="button" class="ttb-link" data-fn="copyT">Copy the first 100 characters of the Meta text</button>` : ""}</div>` : "";
      const sn = snap ? `<div class="mp-col"><h5>${M.logo("s", 22)} Snapchat</h5>${M.field("Headline", M.input(key("s"), { max: 34 }), M.cnt(key("s"), 34))}<small class="mp-hint">It must be different from the brand name.</small></div>` : "";
      return `<div class="mp-split"><div class="mp-lst">${list}<label class="ttb-btn pri" style="display:block;text-align:center;margin-top:8px;cursor:pointer">+ Upload video<input type="file" id="mpbFile" accept="video/mp4,video/quicktime,video/webm" multiple hidden></label><button type="button" class="ttb-btn" data-act="library" style="width:100%;margin-top:6px">From Library</button></div>
        <section class="ttb-card mp-edit"><div class="mp-eh"><b>${esc(M.adName(v, D.ai))}</b><span class="sp"></span><button type="button" class="ttb-btn" data-fn="dupAd"${D.vids.length >= MAXV ? " disabled" : ""}>⧉ Duplicate</button><button type="button" class="ttb-btn" data-rmv="${esc(v.id)}">Remove</button></div>
        <div class="mp-adtop"><video src="${esc(v.fileUrl || v.libUrl)}#t=0.5" muted preload="metadata" playsinline></video><div>${M.field("Ad name", M.input(key("name"), { ph: "Ad " + (D.ai + 1) }))}${M.field("Button (all platforms)", M.select("cta", M.CTAS))}<p class="ttb-note">Every ad set runs all your ads. Write the words each platform needs; only the platforms you ticked are shown.</p></div></div>
        ${meta}<div class="mp-two">${tt}${sn}</div></section></div>`;
    },
    problem() {
      const D = M.D, p = M.picked();
      if (!M.hasVid()) return "Add at least one video.";
      for (const [i, v] of D.vids.entries()) {
        const n = M.adName(v, i) + ": ";
        if (p.includes("m") && !v.m.text.trim()) return n + "write the Meta text.";
        if (p.includes("t") && !v.t.trim()) return n + "write the TikTok text (up to 100 characters).";
        if (p.includes("s") && !v.s.trim()) return n + "write the Snapchat headline (up to 34 characters).";
      }
      return "";
    },
  };
})();
