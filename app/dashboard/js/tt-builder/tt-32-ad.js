// TikTok campaign builder, part 5c: step 3, Ad (who it runs as, the video, the words and the link).
(function () {
  const T = window.TTB, esc = T.esc;
  T.steps = T.steps || [];
  const MAX_MB = 500;
  T.setFile = function (f) {
    const D = T.D;
    if (D.fileUrl) URL.revokeObjectURL(D.fileUrl);
    if (!f) { D.file = null; D.fileUrl = ""; D.fileName = ""; return ""; }
    if (!/^video\//.test(f.type)) return "Choose a video file (MP4 or MOV).";
    if (f.size > MAX_MB * 1048576) return `That video is over ${MAX_MB} MB.`;
    D.file = f; D.fileUrl = URL.createObjectURL(f); D.fileName = f.name; return "";
  };
  T.steps[2] = {
    html() {
      const D = T.D, profs = T.profiles();
      const who = T.card("Identity", profs.length
        ? T.field("TikTok account", T.select("identity", profs.map((p) => [p.id, p.name + (p.username ? " (@" + p.username.replace(/^@/, "") + ")" : "")])), "Your ad shows as this account.")
        : T.warn("This ad account has no TikTok account to run ads as. Link one in TikTok Ads Manager, then press Refresh in Settings."));
      const media = T.card("Creative", D.fileName
        ? `<div class="ttb-file"><b>${esc(D.fileName)}</b><small>${(D.file ? D.file.size / 1048576 : 0).toFixed(1)} MB</small><button type="button" class="ttb-link" data-act="drop">Remove</button></div>`
        : `<label class="ttb-drop"><input type="file" id="ttbFile" accept="video/*" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5m0 0l-4 4m4-4l4 4M5 19h14"/></svg><b>Upload video</b><small>Tall 9:16 works best. MP4 or MOV, up to ${MAX_MB} MB.</small></label>`);
      const words = T.card("Text and link",
        T.field(`Ad text (${D.text.length} / 100)`, T.input("text", { max: 100, ph: "What do you want people to know?" }))
        + `<div class="ttb-2">${T.field("Button", T.select("cta", T.CTAS))}${D.goal === "video" || D.goal === "reach" ? "" : T.field("Website link", T.input("url", { ph: "https://", type: "url" }))}</div>`);
      return who + media + words;
    },
    problem() {
      const D = T.D, noLink = D.goal === "video" || D.goal === "reach";
      if (!T.profiles().find((p) => p.id === D.identity)) return "Choose the TikTok account the ad runs as.";
      if (!D.file) return "Add a video.";
      if (!D.text.trim()) return "Write the ad text.";
      if (!noLink && !/^https:\/\/\S+\.\S+/i.test(D.url.trim())) return "Add your website link, starting with https://";
      return "";
    },
  };
})();
