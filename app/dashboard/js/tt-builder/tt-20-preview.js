// TikTok campaign builder, part 3 of 7: the phone preview on the right. Shows the ad the way it will look: the video, the TikTok account, the
// text and the button. Redrawn on its own while typing, so the form never loses its place.
(function () {
  const T = window.TTB, esc = T.esc;
  const word = () => (T.CTAS.find((c) => c[0] === T.D.cta) || T.CTAS[0])[1];
  T.previewHtml = function () {
    const D = T.A(), p = T.profiles().find((x) => x.id === D.identity);
    const who = p ? (p.username ? "@" + p.username.replace(/^@/, "") : p.name) : "Your TikTok account";
    const media = D.fileUrl ? `<video src="${esc(D.fileUrl)}" muted loop playsinline autoplay></video>` : `<div class="ttb-ph-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><span>Your video shows here</span></div>`;
    return `<div class="ttb-phone"><div class="ttb-screen">${media}
      <div class="ttb-ph-top"><span>Following</span><b>For You</b></div>
      <div class="ttb-ph-side"><i></i><i></i><i></i><i></i></div>
      <div class="ttb-ph-info"><b>${esc(who)}</b><small class="ttb-ph-ad">Sponsored</small><p>${D.text ? esc(D.text) : "Your ad text shows here"}</p>
        <span class="ttb-ph-cta">${esc(word())}</span></div></div></div>
      <p class="ttb-ph-note">Preview. TikTok may crop it slightly.</p>`;
  };
  T.drawPreview = () => { const el = document.getElementById("ttbPreview"); if (el) el.innerHTML = T.previewHtml(); };
})();
