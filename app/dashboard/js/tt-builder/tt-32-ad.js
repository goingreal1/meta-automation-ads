// TikTok campaign builder, part 5c: step 3, Ad (who it runs as, the video, the words and the link). Edits the ad open in the tree.
(function () {
  const T = window.TTB, esc = T.esc;
  T.steps = T.steps || [];
  const MAX_MB = 500;
  // a file from this computer on the open ad (the video file itself is uploaded when the campaign is created)
  T.setFile = function (f) {
    const a = T.A();
    if (!f) { a.file = null; a.fileUrl = ""; a.fileName = ""; a.libUrl = ""; return ""; }
    if (!/^video\//.test(f.type)) return "Choose a video file (MP4 or MOV).";
    if (f.size > MAX_MB * 1048576) return `That video is over ${MAX_MB} MB.`;
    Object.assign(a, { file: f, fileUrl: URL.createObjectURL(f), fileName: f.name, libUrl: "" }); return "";
  };
  T.steps[2] = {
    html() {
      const a = T.A(), g = T.G(), profs = T.profiles(), noLink = T.noLink();
      const name = T.card("Ad", T.field("Ad name", T.input("aname", { ph: T.adName(g, a), max: 200 })));
      const who = T.card("Identity", profs.length
        ? T.field("TikTok account", T.select("identity", profs.map((p) => [p.id, p.name + (p.username ? " (@" + p.username.replace(/^@/, "") + ")" : "")])), "Your ad shows as this account.")
        : T.warn("This ad account has no TikTok account to run ads as. Link one in TikTok Ads Manager, then press Refresh in Settings."));
      const size = a.file ? (a.file.size / 1048576).toFixed(1) + " MB" : "From your library";
      const media = T.card("Creative", a.fileName
        ? `<div class="ttb-file"><b>${esc(a.fileName)}</b><small>${size}</small><button type="button" class="ttb-link" data-act="drop">Remove</button></div>`
        : `<div class="ttb-pick"><label class="ttb-drop"><input type="file" id="ttbFile" accept="video/*" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5m0 0l-4 4m4-4l4 4M5 19h14"/></svg><b>Upload video</b><small>Tall 9:16 works best. Up to ${MAX_MB} MB.</small></label>
          <button type="button" class="ttb-drop" data-act="library"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M10 9.5v5l4.5-2.5z"/></svg><b>Library</b><small>${T.product() ? "Videos for " + esc(T.product().product_name) : "Videos you already uploaded"}</small></button></div>`);
      const words = T.card("Text and link",
        T.field(`Ad text (${a.text.length} / 100)`, T.input("text", { max: 100, ph: "What do you want people to know?" }))
        + `<div class="ttb-2">${T.field("Button", T.select("cta", T.CTAS))}${noLink ? "" : T.field("Website link", T.input("url", { ph: "https://", type: "url" }))}</div>`);
      return name + who + media + words;
    },
    problem() {
      const noLink = T.noLink();
      for (const g of T.D.groups) for (const a of g.ads) {
        const nm = `${T.adName(g, a)} (${T.groupName(g)})`;
        if (!T.profiles().find((p) => p.id === a.identity)) return `Choose the TikTok account ${nm} runs as.`;
        if (!T.adMedia(a)) return `${nm} needs a video.`;
        if (!a.text.trim()) return `${nm} needs ad text.`;
        if (!noLink && !/^https:\/\/\S+\.\S+/i.test(a.url.trim())) return `${nm} needs a website link starting with https://`;
      }
      return "";
    },
  };
})();
