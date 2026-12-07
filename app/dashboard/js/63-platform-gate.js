// Revora dashboard: "Where do you want to launch?" Each platform has its own campaign builder, so this screen only sends the person to the right one:
// Meta and Snapchat open the objective screen and the builder in 50-campaign-builder.js, TikTok opens its own builder (tt-builder/).
(function () {
  const PLATFORMS = [
    ["meta", "Meta", "Facebook and Instagram", ["Sales, leads, traffic and messages", "Pick audiences, placements and a product"]],
    ["tiktok", "TikTok", "TikTok For You feed", ["Sales, traffic, leads, video views and reach", "Upload a video or pick one from your library"]],
    ["snapchat", "Snapchat", "Snapchat Ads", ["Traffic, sales and leads", "Tall 9:16 video or picture"]],
  ];
  const conn = async (platform) => !!((await sbQuery("platform_connections", `select=id&platform=eq.${platform}&status=eq.active&limit=1`).catch(() => []) || []).length);

  window.bvOpenPlatformGate = async function () {
    document.getElementById("bvObjectiveGateOverlay")?.remove();
    const overlay = document.createElement("div");
    overlay.id = "bvObjectiveGateOverlay"; overlay.className = "bv-overlay pg-ov";
    document.body.appendChild(overlay);
    const draw = (on) => {
      const card = ([key, name, sub, points]) => {
        const state = key === "meta" ? true : on[key], ready = state === true;
        return `<button type="button" class="pg-card${ready ? "" : " off"}" ${ready ? `onclick="bvPickPlatforms('${key}')"` : "disabled"}>
          <span class="pg-top">${window.bvLogo(key, 52)}<span class="pg-chip ${state === null ? "wait" : ready ? "ok" : "no"}">${state === null ? "Checking…" : ready ? "Connected" : "Not connected"}</span></span>
          <b>${name}</b><span class="pg-sub">${sub}</span>
          <ul>${points.map((x) => `<li>${x}</li>`).join("")}</ul>
          <span class="pg-go">${ready ? `Start a ${name} campaign →` : "Connect it in Settings, then Ad accounts"}</span></button>`;
      };
      overlay.innerHTML = `<div class="pg-win" role="dialog" aria-label="Where do you want to launch?"><button type="button" class="pg-x" aria-label="Close" onclick="this.closest('.bv-overlay').remove()">✕</button>
        <h2>Where do you want to launch?</h2><p>Each platform has its own campaign builder, made for how that platform works.</p>
        <div class="pg-grid">${PLATFORMS.map(card).join("")}</div>${window.MPB ? `<button type="button" class="pg-multi" onclick="MPB.open()"><b>Launch on more than one platform</b><span>Set the goal, audience, budget and videos once, then run on TikTok and Snapchat together</span><i>Start →</i></button>` : ""}</div>`;
    };
    const on = { snapchat: null, tiktok: null };
    draw(on);
    for (const k of ["snapchat", "tiktok"]) conn(k === "snapchat" ? "snapchat" : "tiktok").then((v) => { on[k] = v; if (k === "snapchat") window.__bvSnapConnected = v; if (document.body.contains(overlay)) draw(on); });
  };
  window.bvPickPlatforms = function (key) {
    if (key === "tiktok" && window.TTB) return window.TTB.open(); // TikTok has its own builder (app/dashboard/js/tt-builder/)
    bvOpenObjectiveGateModal([key]);
  };
})();
