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

  // Opens Ads Manager (its own web address) in THIS tab, already signed in: a one-time code is swapped there for its own session. If the code cannot be
  // made, Ads Manager still loads and shows its log in page.
  window.bvOpenAdsManager = async function () {
    const AM_URL = location.origin + "/ads-manager"; // same address as the dashboard, so it always loads and shares the sign-in
    let url = AM_URL;
    try { const j = await call("auth/handoff", {}); url = AM_URL + "#h=" + encodeURIComponent(j.token_hash); } catch (err) { /* Ads Manager shows its log in page */ }
    location.href = url;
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
          <small>${accts.length ? accts.length + (accts.length === 1 ? " ad account is" : " ad accounts are") + " listed under Your ad accounts below." : "No ad accounts found on this Snapchat login. Create one in Snap Ads Manager, then press Refresh."}</small>
        </div>
        <div style="display:flex;gap:8px">
          <button type="button" class="sx-btn" data-snap="refresh" data-id="${esc(c.id)}">Refresh</button>
          <button type="button" class="sx-btn danger" data-snap="disconnect" data-id="${esc(c.id)}">Disconnect</button>
        </div></div>`;
    }).join("");
    return `<div class="sx-card" id="sxSnapCard">
      <div class="sx-card-h"><b>Snapchat Ads</b><span>${on ? "Launch from Revora to Snapchat. Pay Snapchat the way you already set up there." : "Log in with Snapchat to launch ads from Revora."}</span></div>
      ${rows}
      <div style="padding:12px 16px"><button type="button" class="sx-btn primary" data-snap="connect" ${ready ? "" : "disabled title=\"Not switched on yet\""}>${on ? "Connect another Snapchat login" : "Connect Snapchat"}</button></div>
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
      <div class="adx-opt"><button type="button" class="adx-btn" data-snap="connect" ${ready ? "" : "disabled"}>${conns.length ? "Connect another Snapchat login" : "Connect Snapchat"}</button>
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

  // ---- TikTok: same flow as Snapchat (log in with TikTok, pick up the ad accounts). Launch and results come after TikTok approves the app. ----
  async function loadTT() {
    return (await sbQuery("platform_connections", "select=id,platform,external_user_name,status,ad_accounts,profiles,last_synced_at,last_error&platform=eq.tiktok&order=connected_at.desc").catch(() => [])) || [];
  }
  function ttCard(conns) {
    const on = conns.length > 0;
    const seen = new Set(); // the same ad account can sit on two logins: show it once, under the newest login
    const rows = conns.map((c) => {
      const all = c.ad_accounts || [];
      const accts = all.filter((a) => !seen.has(String(a.id)));
      accts.forEach((a) => seen.add(String(a.id)));
      return `<div class="sx-found-row" style="align-items:flex-start;gap:12px;flex-wrap:wrap">
        <div style="min-width:220px;flex:1">
          <b>${esc(c.external_user_name || "TikTok user")}</b>
          <small>${c.status === "active" ? "Connected" : "Needs attention: " + esc(c.last_error || "reconnect")}</small>
          <small>${accts.length ? accts.length + (accts.length === 1 ? " ad account is" : " ad accounts are") + " listed under Your ad accounts below."
            : all.length ? "Same ad accounts as the newer login above. You can disconnect this older one."
            : "No ad accounts found on this TikTok login. Create one in TikTok Ads Manager, then press Refresh."}</small>
        </div>
        <div style="display:flex;gap:8px">
          <button type="button" class="sx-btn" data-tt="refresh" data-id="${esc(c.id)}">Refresh</button>
          <button type="button" class="sx-btn danger" data-tt="disconnect" data-id="${esc(c.id)}">Disconnect</button>
        </div></div>`;
    }).join("");
    return `<div class="sx-card" id="sxTikTokCard">
      <div class="sx-card-h"><b>TikTok Ads</b><span>${on ? "Your TikTok ad accounts are connected to Revora." : "Log in with TikTok to connect your ad accounts."}</span></div>
      ${rows}
      <div style="padding:12px 16px"><button type="button" class="sx-btn primary" data-tt="connect">${on ? "Connect another TikTok login" : "Connect TikTok"}</button></div>
    </div>`;
  }
  async function paintTT(host) {
    host.innerHTML = ttCard(await loadTT());
    host.querySelector('[data-tt="connect"]')?.addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "Opening TikTok…";
      try { const { url } = await call("tiktok/start"); location.href = url; }
      catch (err) { toast(err.message, "err"); b.disabled = false; b.textContent = "Connect TikTok"; }
    });
    host.querySelectorAll('[data-tt="refresh"]').forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Refreshing…";
      try { await call("tiktok/refresh", { connection_id: b.dataset.id }); toast("TikTok ad accounts updated."); } catch (err) { toast(err.message, "err"); }
      paintTT(host);
    }));
    host.querySelectorAll('[data-tt="disconnect"]').forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Disconnect this TikTok login from Revora? Ads already running on TikTok keep running.")) return;
      b.disabled = true;
      try { await call("tiktok/disconnect", { connection_id: b.dataset.id }); toast("TikTok disconnected."); } catch (err) { toast(err.message, "err"); }
      paintTT(host);
    }));
  }
  // Settings > Ad accounts: the Snapchat and TikTok ad accounts as table rows, under the Meta ones (same columns). An account that sits on two
  // logins is listed once. Returns { html, count, ready }.
  window.bvPlatAcctRows = async function () {
    const [snaps, tts] = await Promise.all([load(), loadTT()]);
    const seen = new Set(); let html = "", count = 0, ok = 0;
    const row = (plat, a, name, sub, page, pixel, state, note) => {
      if (seen.has(plat + a.id)) return; seen.add(plat + a.id); count++; if (state) ok++;
      html += `<tr data-plat="${plat}"><td><div class="sx-who"><span class="sx-avatar">${esc((a.name || plat).replace(/[^A-Za-z0-9 ]/g, "").trim().slice(0, 2).toUpperCase() || plat[0])}</span><div><b>${esc(name)}</b><small>${plat} · ${esc(sub)}</small></div></div></td>
        <td>${page ? `<span class="sx-val">${esc(page)}</span>` : '<span class="sx-todo">No profile found</span>'}</td>
        <td>${pixel ? `<span class="sx-val">${esc(pixel)}</span>` : '<span class="sx-todo">No pixel yet</span>'}</td>
        <td class="num">${note ? esc(note) : ""}</td>
        <td>${state ? '<span class="sx-pill ok">Ready</span>' : '<span class="sx-pill todo">Needs setup</span>'}</td><td class="act"></td></tr>`;
    };
    snaps.forEach((c) => (c.ad_accounts || []).forEach((a) => {
      const pr = (c.profiles || [])[0], px = (a.pixels || [])[0] || ((c.default_pixel_id && (a.pixels || [])) ? null : null);
      const bad = ((a.billing && a.billing.issues) || []).length;
      row("Snapchat", a, a.name || "Snapchat ad account", (a.currency || "") + " " + (a.status || ""), pr && pr.name, px && (px.name || px.id), !!pr && !bad && String(a.status || "ACTIVE").toUpperCase() === "ACTIVE", bad ? "Billing needs attention" : "");
    }));
    tts.forEach((c) => (c.ad_accounts || []).forEach((a) => {
      const pr = (c.profiles || []).find((x) => String(x.org_id) === String(a.id)), px = (a.pixels || []).find((x) => x.active) || (a.pixels || [])[0];
      const bal = a.balance && a.balance.available != null ? Number(a.balance.available).toLocaleString(undefined, { maximumFractionDigits: 2 }) + " " + (a.currency || "") : "";
      row("TikTok", a, a.name || "TikTok ad account", (a.currency || "") + " " + (a.status || ""), pr && pr.name, px && px.name, !!pr && !!px && Number(a.balance && a.balance.available) > 0, bal || "No funds yet");
    }));
    return { html, count, ready: ok };
  };

  // Pages and datasets: the Snapchat and TikTok pixels, next to the Meta datasets (what each ad account counts orders with).
  window.bvPlatPixPaint = async function (host) {
    if (!host) return;
    try {
      const [snaps, tts] = await Promise.all([load(), loadTT().then(async (r) => (r.length ? r : []))]);
      const seen = new Set(), rows = [];
      const add = (plat, c, a, pr) => {
        if (seen.has(plat + a.id)) return; seen.add(plat + a.id);
        const pxs = a.pixels || [];
        rows.push(`<tr><td><b>${esc(a.name)}</b><small style="display:block;color:var(--muted)">${plat}</small></td><td>${pr ? esc(pr.name) : '<span class="sx-none">None found</span>'}</td>
          <td>${pxs.length ? pxs.map((x) => esc(x.name || x.id) + (x.active === false ? " (no events yet)" : "")).join(", ") : '<span class="sx-none">No pixel yet</span>'}</td></tr>`);
      };
      snaps.forEach((c) => (c.ad_accounts || []).forEach((a) => add("Snapchat", c, a, (c.profiles || [])[0])));
      tts.forEach((c) => (c.ad_accounts || []).forEach((a) => add("TikTok", c, a, (c.profiles || []).find((x) => String(x.org_id) === String(a.id)))));
      if (!rows.length) { host.innerHTML = ""; return; }
      host.innerHTML = `<div class="sx-card"><div class="sx-card-h"><b>Snapchat and TikTok</b><span>The profile your ads run as and the pixel that counts orders.</span></div>
        <div class="sx-scroll"><table class="sx-table"><thead><tr><th>Ad account</th><th>Profile</th><th>Pixel</th></tr></thead><tbody>${rows.join("")}</tbody></table></div></div>`;
    } catch (e) { console.warn("platform pixels:", e); }
  };
  // Called by the Settings > Ad accounts screen (49-settings-redesign.js) once its host element exists.
  window.bvTikTokPaint = function (host) { if (host) paintTT(host).catch((e) => console.warn("tiktok card:", e)); };

  // Phone screen (Settings > Ads setup > TikTok): same card as the laptop Settings, using the phone's own look.
  window.adxTikTok = async function (root) {
    root.innerHTML = '<div class="empty"><div class="spin" style="width:18px;height:18px;border-width:2px;"></div></div>';
    const conns = await loadTT();
    const ready = !!window.REVORA_ADS_URL;
    const one = (c) => {
      const accts = c.ad_accounts || [];
      return `<div class="adx-opt"><h3>${esc(c.external_user_name || "TikTok user")}</h3>
        <p class="adx-help">${c.status === "active" ? "Connected." : "Needs attention: " + esc(c.last_error || "reconnect")}</p>
        ${accts.length ? accts.map((a) => `<div class="adx-found"><div><b>${esc(a.name)}</b><small>${esc(a.currency || "")} · ${esc(a.status || "")}</small></div></div>`).join("")
          : '<p class="adx-help">No ad accounts found on this TikTok login. Create one in TikTok Ads Manager, then tap Refresh.</p>'}
        <button type="button" class="adx-btn" data-tt="refresh" data-id="${esc(c.id)}">Refresh</button>
        <button type="button" class="adx-btn ghost" data-tt="disconnect" data-id="${esc(c.id)}">Disconnect</button></div>`;
    };
    root.innerHTML = `<div class="adx-intro"><b>Run ads on TikTok</b><p>Log in with TikTok once. You pay TikTok the way you already set up there, and Revora launches the ads.</p></div>
      ${conns.map(one).join("")}
      <div class="adx-opt"><button type="button" class="adx-btn ghost" onclick="bvOpenAdsManager()">Open Ads Manager</button> <button type="button" class="adx-btn" data-tt="connect" ${ready ? "" : "disabled"}>${conns.length ? "Connect another TikTok login" : "Connect TikTok"}</button>
        ${ready ? "" : '<p class="adx-help">Not switched on yet.</p>'}</div>`;
    root.querySelector('[data-tt="connect"]')?.addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "Opening TikTok…";
      try { const { url } = await call("tiktok/start"); location.href = url; }
      catch (err) { toast(err.message, "err"); b.disabled = false; b.textContent = "Connect TikTok"; }
    });
    root.querySelectorAll('[data-tt="refresh"]').forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Refreshing…";
      try { await call("tiktok/refresh", { connection_id: b.dataset.id }); toast("TikTok ad accounts updated."); } catch (err) { toast(err.message, "err"); }
      window.adxTikTok(root);
    }));
    root.querySelectorAll('[data-tt="disconnect"]').forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Disconnect this TikTok login from Revora? Ads already running on TikTok keep running.")) return;
      b.disabled = true;
      try { await call("tiktok/disconnect", { connection_id: b.dataset.id }); toast("TikTok disconnected."); } catch (err) { toast(err.message, "err"); }
      window.adxTikTok(root);
    }));
  };
})();
