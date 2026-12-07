// Multi-platform builder, step 4: the videos, the words and the button, written once and used on every platform ticked.
// A video from this computer is uploaded once at launch (mp-50-launch.js); a Library video is already in Revora's storage.
(function () {
  const M = window.MPB, esc = M.esc;
  const MAXV = 20, MAXB = 200 * 1024 * 1024;
  M.addFile = function (file) {
    if (!file) return "";
    if (!/^video\/(mp4|quicktime|webm)$/.test(file.type)) return "Use a video file (MP4, MOV or WebM). Pictures are coming soon.";
    if (file.size > MAXB) return "That video is over 200 MB. Use a smaller one.";
    if (M.D.vids.length >= MAXV) return "You can add up to " + MAXV + " videos.";
    M.D.vids.push(M.newVid({ file, fileUrl: URL.createObjectURL(file), fileName: file.name })); return "";
  };
  M.removeVid = function (id) { const v = M.D.vids.find((x) => x.id === id); if (v && v.file && v.fileUrl) URL.revokeObjectURL(v.fileUrl); M.D.vids = M.D.vids.filter((x) => x.id !== id); };
  const tile = (v) => `<div class="mp-vid"><video src="${esc(v.fileUrl || v.libUrl)}#t=0.5" muted preload="metadata" playsinline></video><b>${esc(v.fileName || "Video")}</b><button type="button" class="ttb-x" data-rmv="${esc(v.id)}" aria-label="Remove">✕</button></div>`;
  M.steps[3] = {
    html() {
      const D = M.D, snap = M.picked().includes("s");
      return M.card("Videos", `<div class="ttb-pick"><label class="ttb-drop"><svg viewBox="0 0 24 24"><path d="M12 16V5m0 0l-4 4m4-4l4 4M5 19h14"/></svg><b>Upload a video</b><small>Tall 9:16 video works everywhere${snap ? " (Snapchat needs it, at least 3 seconds)" : ""}.</small><input type="file" id="mpbFile" accept="video/mp4,video/quicktime,video/webm" multiple hidden></label><button type="button" class="ttb-drop" data-act="library"><b>Choose from Library</b><small>Videos you already uploaded to Revora.</small></button></div>`
        + (D.vids.length ? `<div class="mp-vids">${D.vids.map(tile).join("")}</div><p class="ttb-note">${D.vids.length} video${D.vids.length === 1 ? "" : "s"}: each becomes one ad on every platform.</p>` : ""))
        + M.card("Text and button", M.field(`Ad text (${D.text.length} / 100)`, M.input("text", { max: 100, ph: "What you want people to know" }))
          + `<div class="mp-two">${M.field(`Headline (${D.headline.length} / 34)${snap ? "" : ", optional"}`, M.input("headline", { max: 34 }), snap ? "Snapchat shows this under the video." : "")}${M.field("Button", M.select("cta", M.CTAS))}</div>`);
    },
    problem() {
      const D = M.D;
      if (!M.hasVid()) return "Add at least one video.";
      if (!D.text.trim()) return "Write the ad text.";
      if (M.picked().includes("s") && !D.headline.trim()) return "Snapchat needs a headline (up to 34 characters).";
      return "";
    },
  };
})();
