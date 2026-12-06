// Ad platforms beyond Meta (Snapchat now, TikTok when approved), shown under Settings > Ad accounts.
// Talks to the AWS Lambda "revora-ads" (URL in /rv/ads-url.js) with the person's Revora login.
// Supabase only holds the connection rows (platform_connections); the Snapchat login tokens never reach the browser.
(function () {
  const esc = (s) => (typeof escH === "function" ? escH(s) : String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const toast = (m, kind) => { if (typeof bvToast === "function") bvToast(m, kind || ""); };

  async function call(route, body) {
    const base = window.REVORA_ADS_URL;
    if (!base) throw new Error("Snapchat is not switched on yet.");
    const { data } = await supabaseClient.auth.getSession();
    const r = await fetch(base + route.replace(/^\//, ""), {
      method: "POST",
      headers: { Authorization: "Bearer " + (data.session?.access_token || ""), "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Something went wrong (" + r.status + ").");
    return j;
  }
  window.bvPlatformCall = call; // the campaign builder uses the same helper later

  // Opens Ads Manager (its own web address) in a new tab, already signed in. The tab is opened first (a tap is needed to be allowed to open it),
  // then pointed at Ads Manager with a one-time code that it swaps for its own session. If anything fails, the tab still opens and shows the log in page.
  window.bvOpenAdsManager = async function () {
    const AM_URL = "https://dash.revoracrm.app/ads-manager"; // ads-manager.revoracrm.app once its DNS record exists
    const w = window.open("about:blank", "_blank");
    try {
      const j = await call("auth/handoff", {});
      const url = AM_URL + "#h=" + encodeURIComponent(j.token_hash);
      if (w) { w.opener = null; w.location.href = url; } else window.open(url, "_blank", "noopener");
    } catch (err) {
      if (w) { w.opener = null; w.location.href = AM_URL; } else window.open(AM_URL, "_blank", "noopener");
    }
  };

  async function load() {
    return (await sbQuery("platform_connections", "select=id,platform,external_user_name,status,ad_accounts,profiles,last_synced_at,last_error,default_ad_account_id,default_profile_id,default_pixel_id,capi_mode,capi_last_event_at,capi_last_status,capi_last_error,capi_sent_count&platform=eq.snapchat&order=connected_at.desc").catch(() => [])) || [];
  }


  const billingHtml = (a) => ((a.billing && a.billing.issues) || []).map((i) => `<small style="color:#b45309">⚠ ${esc(i.text)}</small>`).join("");
  function card(conns) {
    const on = conns.length > 0;
    const ready = !!window.REVORA_ADS_URL;
    const rows = conns.map((c) => {
      const accts = c.ad_accounts || [];
      const profiles = c.profiles || [];
      return `<div class="sx-found-row" style="align-items:flex-start;gap:12px;flex-wrap:wrap">
        <div style="min-width:220px;flex:1">
          <b>${esc(c.external_user_name || "Snapchat user")}</b>
          <small>${c.status === "active" ? "Connected" : "Needs attention: " + esc(c.last_error || "reconnect")}</small>
          ${accts.length ? accts.map((a) => `<small>${esc(a.name)} · ${esc(a.currency || "")} · ${esc(a.status || "")}</small>${billingHtml(a)}`).join("")
            : "<small>No ad accounts found on this Snapchat login. Create one in Snap Ads Manager, then press Refresh.</small>"}
          ${accts.length && !profiles.length ? "<small style=\"color:#b45309\">No Snapchat Public Profile found. Snapchat needs one on every ad. Create it in Snapchat, then press Refresh.</small>" : ""}
        </div>
        <div style="display:flex;gap:8px">
          <button type="button" class="sx-btn" data-snap="refresh" data-id="${esc(c.id)}">Refresh</button>
          <button type="button" class="sx-btn danger" data-snap="disconnect" data-id="${esc(c.id)}">Disconnect</button>
        </div></div>`;
    }).join("");
    return `<div class="sx-card" id="sxSnapCard">
      <div class="sx-card-h"><b>Snapchat Ads</b><span>${on ? "Launch from Revora to Snapchat. Pay Snapchat the way you already set up there." : "Log in with Snapchat to launch ads from Revora."}</span></div>
      ${rows}
      <div style="padding:12px 16px"><button type="button" class="sx-btn" onclick="bvOpenAdsManager()" style="margin-right:8px">Open Ads Manager</button><button type="button" class="sx-btn primary" data-snap="connect" ${ready ? "" : "disabled title=\"Not switched on yet\""}>${on ? "Connect another Snapchat login" : "Connect Snapchat"}</button></div>
    </div>`;
  }

  async function paint(host) {
    const conns = await load();
    host.innerHTML = card(conns);
    host.querySelector('[data-snap="connect"]')?.addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "Opening Snapchat…";
      try { const { url } = await call("snap/start"); location.href = url; }
      catch (err) { toast(err.message, "err"); b.disabled = false; b.textContent = "Connect Snapchat"; }
    });
    host.querySelectorAll('[data-snap="refresh"]').forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Refreshing…";
      try { await call("snap/refresh", { connection_id: b.dataset.id }); toast("Snapchat ad accounts updated."); } catch (err) { toast(err.message, "err"); }
      paint(host);
    }));
    host.querySelectorAll('[data-snap="disconnect"]').forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Disconnect this Snapchat login from Revora? Ads already running on Snapchat keep running.")) return;
      b.disabled = true;
      try { await call("snap/disconnect", { connection_id: b.dataset.id }); toast("Snapchat disconnected."); } catch (err) { toast(err.message, "err"); }
      paint(host);
    }));
  }

  // Called by the Settings > Ad accounts screen (49-settings-redesign.js) once its host element exists.
  window.bvSnapPaint = function (host) { if (host) paint(host).catch((e) => console.warn("snapchat card:", e)); };

  // Phone version: the "Snapchat" tile on Settings > Ad accounts opens this screen (see renderAdx in 01-core-auth-phone-screens.js).
  window.adxSnap = async function (root) {
    root.innerHTML = '<div class="empty"><div class="spin" style="width:18px;height:18px;border-width:2px;"></div></div>';
    const conns = await load();
    const ready = !!window.REVORA_ADS_URL;
    const one = (c) => {
      const accts = c.ad_accounts || [], profiles = c.profiles || [];
      return `<div class="adx-opt"><h3>${esc(c.external_user_name || "Snapchat user")}</h3>
        <p class="adx-help">${c.status === "active" ? "Connected." : "Needs attention: " + esc(c.last_error || "reconnect")}</p>
        ${accts.length ? accts.map((a) => `<div class="adx-found"><div><b>${esc(a.name)}</b><small>${esc(a.currency || "")} · ${esc(a.status || "")}</small>${billingHtml(a)}</div></div>`).join("")
          : '<p class="adx-help">No ad accounts found on this Snapchat login. Create one in Snap Ads Manager, then tap Refresh.</p>'}
        ${accts.length && !profiles.length ? '<div class="adx-note">No Snapchat Public Profile found. Snapchat needs one on every ad. Create it in Snapchat, then tap Refresh.</div>' : ""}
        <button type="button" class="adx-btn" data-snap="refresh" data-id="${esc(c.id)}">Refresh</button>
        <button type="button" class="adx-btn ghost" data-snap="disconnect" data-id="${esc(c.id)}">Disconnect</button></div>`;
    };
    root.innerHTML = `<div class="adx-intro"><b>Run ads on Snapchat</b><p>Log in with Snapchat once. You pay Snapchat the way you already set up there, and Revora launches the ads.</p></div>
      ${conns.map(one).join("")}
      <div class="adx-opt"><button type="button" class="adx-btn ghost" onclick="bvOpenAdsManager()">Open Ads Manager</button> <button type="button" class="adx-btn" data-snap="connect" ${ready ? "" : "disabled"}>${conns.length ? "Connect another Snapchat login" : "Connect Snapchat"}</button>
        ${ready ? "" : '<p class="adx-help">Not switched on yet.</p>'}</div>`;
    root.querySelector('[data-snap="connect"]')?.addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "Opening Snapchat…";
      try { const { url } = await call("snap/start"); location.href = url; }
      catch (err) { toast(err.message, "err"); b.disabled = false; b.textContent = "Connect Snapchat"; }
    });
    root.querySelectorAll('[data-snap="refresh"]').forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Refreshing…";
      try { await call("snap/refresh", { connection_id: b.dataset.id }); toast("Snapchat ad accounts updated."); } catch (err) { toast(err.message, "err"); }
      window.adxSnap(root);
    }));
    root.querySelectorAll('[data-snap="disconnect"]').forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Disconnect this Snapchat login from Revora? Ads already running on Snapchat keep running.")) return;
      b.disabled = true;
      try { await call("snap/disconnect", { connection_id: b.dataset.id }); toast("Snapchat disconnected."); } catch (err) { toast(err.message, "err"); }
      window.adxSnap(root);
    }));
  };
})();
