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
      <div class="sx-card-h"><b class="sx-bl">${window.bvLogo("snap", 26)}Snapchat Ads</b><span>${on ? "Launch from Revora to Snapchat. Pay Snapchat the way you already set up there." : "Log in with Snapchat to launch ads from Revora."}</span></div>
      ${rows}
      <div style="padding:12px 16px"><button type="button" class="sx-btn primary" data-snap="connect" ${ready ? "" : "disabled title=\"Not switched on yet\""}>${on ? "Connect another Snapchat login" : "Connect Snapchat"}</button></div>
    </div>`;
  }

  async function paint(host) {
    const conns = await load();
    host.innerHTML = card(conns);
    host.querySelector('[data-snap="connect"]')?.addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "Opening Snapchat…";
      try { const { url } = await call("snap/start"); (window.top || window).location.href = url; }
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
      try { const { url } = await call("snap/start"); (window.top || window).location.href = url; }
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
      <div class="sx-card-h"><b class="sx-bl">${window.bvLogo("tt", 26)}TikTok Ads</b><span>${on ? "Your TikTok ad accounts are connected to Revora." : "Log in with TikTok to connect your ad accounts."}</span></div>
      ${rows}
      <div style="padding:12px 16px"><button type="button" class="sx-btn primary" data-tt="connect">${on ? "Connect another TikTok login" : "Connect TikTok"}</button></div>
    </div>`;
  }
  async function paintTT(host) {
    host.innerHTML = ttCard(await loadTT());
    host.querySelector('[data-tt="connect"]')?.addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "Opening TikTok…";
      try { const { url } = await call("tiktok/start"); (window.top || window).location.href = url; }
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
  // Platform logos (small inline marks on their brand colours), used on the Ad accounts and Pages and datasets screens.
  const LOGO = {
    meta: ["#1877f2", '<path fill="#fff" d="M13.6 21v-7.2h2.4l.4-2.9h-2.8V9.1c0-.8.2-1.4 1.4-1.4h1.5V5.1c-.3 0-1.1-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.1H8.2v2.9h2.4V21z"/>'],
    tt: ["#000", '<path fill="#25f4ee" d="M16.1 3.4h-2.8v12.3a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V10a5.3 5.3 0 1 0 4.5 5.3V9a6.6 6.6 0 0 0 3.8 1.2V7.4a3.9 3.9 0 0 1-3.8-4z" transform="translate(-.7 .6)"/><path fill="#fe2c55" d="M16.1 3.4h-2.8v12.3a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V10a5.3 5.3 0 1 0 4.5 5.3V9a6.6 6.6 0 0 0 3.8 1.2V7.4a3.9 3.9 0 0 1-3.8-4z" transform="translate(.7 -.6)"/><path fill="#fff" d="M16.1 3.4h-2.8v12.3a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V10a5.3 5.3 0 1 0 4.5 5.3V9a6.6 6.6 0 0 0 3.8 1.2V7.4a3.9 3.9 0 0 1-3.8-4z"/>'],
    snap: ["#fffc00", '<path fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round" d="M12 3.6c-2.5 0-4.2 1.9-4.2 4.4v2c-.6.3-1.3.4-1.9.4.4.9 1.3 1.3 2.1 1.5-.5 1.5-1.5 2.3-2.9 2.6.8.5 1.8.5 2.6.7.3.5.6 1.1 1.2 1.1.8 0 1.4-.7 3.1-.7s2.3.7 3.1.7c.6 0 .9-.6 1.2-1.1.8-.2 1.8-.2 2.6-.7-1.4-.3-2.4-1.1-2.9-2.6.8-.2 1.7-.6 2.1-1.5-.6 0-1.3-.1-1.9-.4V8c0-2.5-1.7-4.4-4.2-4.4z"/>'],
  };
  window.bvLogo = function (plat, px) {
    const k = plat === "snapchat" ? "snap" : plat === "tiktok" ? "tt" : plat === "facebook" ? "meta" : plat, l = LOGO[k] || LOGO.meta, n = px || 34;
    return `<span class="sx-logo" style="width:${n}px;height:${n}px;border-radius:${Math.round(n * 0.3)}px;background:${l[0]}" aria-hidden="true"><svg viewBox="0 0 24 24" width="${Math.round(n * 0.72)}" height="${Math.round(n * 0.72)}">${l[1]}</svg></span>`;
  };

  // Snapchat and TikTok ad accounts with what each one uses, for Settings > Ad accounts and > Pages and datasets. An account that sits on two
  // logins is listed once. Each row: { plat, c (connection), a (ad account), profiles, profile, pixel, funds, configured, events, note }.
  // How a TikTok ad account pays, from what TikTok reports: prepaid when it ever held a balance, card (postpaid) when it has spent without one.
  // TikTok does not name the payment method, so when neither is true the answer is "unknown" and nothing is blocked either way.
  window.bvTtBilling = function (a) {
    const b = (a && a.balance) || {}, avail = b.available != null ? Number(b.available) : null;
    const prepaid = Number(b.cash) > 0 || Number(b.grant) > 0 || !!b.first_recharge_time || !!b.latest_recharge_time || avail > 0;
    if (prepaid) return { mode: "prepaid", balance: avail, empty: avail === 0 };
    if (Number(a && a.spent_lifetime) > 0) return { mode: "card", balance: avail, empty: false };
    return { mode: "unknown", balance: avail, empty: false };
  };
  window.bvPlatConns = async () => ({ snap: await load(), tt: await loadTT() });
  window.bvPlatData = async function () {
    const [snaps, tts] = await Promise.all([load(), loadTT()]);
    const seen = new Set(), rows = [];
    snaps.forEach((c) => (c.ad_accounts || []).forEach((a) => {
      if (seen.has("snap" + a.id)) return; seen.add("snap" + a.id);
      const profs = (c.profiles || []).filter((p) => !a.org_id || !p.org_id || p.org_id === a.org_id);
      const profile = profs.find((p) => p.id === c.default_profile_id) || profs[0] || null;
      const pixel = (a.pixels || []).find((x) => x.id === c.default_pixel_id) || (a.pixels || [])[0] || null;
      const bad = ((a.billing && a.billing.issues) || []).length;
      rows.push({ plat: "snap", c, a, profiles: profs, profile, pixel, configured: !!profile && !!pixel && !bad, events: null, note: bad ? "Billing needs attention" : "" });
    }));
    tts.forEach((c) => (c.ad_accounts || []).forEach((a) => {
      if (seen.has("tt" + a.id)) return; seen.add("tt" + a.id);
      const profs = (c.profiles || []).filter((p) => String(p.org_id) === String(a.id));
      const profile = profs.find((p) => p.id === c.default_profile_id) || profs[0] || null;
      const pixel = (a.pixels || []).find((x) => x.id === c.default_pixel_id) || (a.pixels || []).find((x) => x.active) || (a.pixels || [])[0] || null;
      const funds = a.balance && a.balance.available != null ? Number(a.balance.available) : null, bill = window.bvTtBilling(a);
      // Billing never blocks an ad account: it is ready once it has a profile and a pixel.
      rows.push({ plat: "tt", c, a, profiles: profs, profile, pixel, funds, bill, configured: !!profile && !!pixel, events: pixel ? !!pixel.active : null, note: bill.empty ? "Prepaid balance is empty" : "" });
    }));
    return rows;
  };

  // Settings > Ad accounts: the Snapchat and TikTok ad accounts as table rows, under the Meta ones (same columns). Returns { html, count, ready }.
  window.bvPlatAcctRows = async function () {
    const rows = await window.bvPlatData();
    let html = "", ok = 0;
    rows.forEach((r) => {
      const name = r.a.name || (r.plat === "tt" ? "TikTok ad account" : "Snapchat ad account");
      if (r.configured) ok++;
      html += `<tr data-plat="${r.plat}"><td><div class="sx-who">${window.bvLogo(r.plat, 38)}<div><b>${esc(name)}</b><small>${r.plat === "tt" ? "TikTok" : "Snapchat"} · ${esc(r.a.currency || "")} ${esc(r.a.status || "")}</small></div></div></td>
        <td>${r.profile ? `<span class="sx-val">${esc(r.profile.name)}</span>` : '<span class="sx-todo">No profile found</span>'}</td>
        <td>${r.pixel ? `<span class="sx-val">${esc(r.pixel.name || r.pixel.id)}</span>` : '<span class="sx-todo">No pixel yet</span>'}</td>
        <td class="num">${r.plat === "tt" && r.funds > 0 ? esc(r.funds.toLocaleString(undefined, { maximumFractionDigits: 2 }) + " " + (r.a.currency || "")) : esc(r.note)}</td>
        <td>${r.configured ? '<span class="sx-pill ok">Ready</span>' : '<span class="sx-pill todo">Needs setup</span>'}</td><td class="act"></td></tr>`;
    });
    return { html, count: rows.length, ready: ok };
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
      try { const { url } = await call("tiktok/start"); (window.top || window).location.href = url; }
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
