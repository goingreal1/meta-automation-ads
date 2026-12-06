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

  async function load() {
    return (await sbQuery("platform_connections", "select=id,platform,external_user_name,status,ad_accounts,profiles,last_synced_at,last_error,default_ad_account_id,default_profile_id,default_pixel_id,capi_mode,capi_last_event_at,capi_last_status,capi_last_error,capi_sent_count&platform=eq.snapchat&order=connected_at.desc").catch(() => [])) || [];
  }


  // What Revora uses by default for this Snapchat login (picked automatically on connect) and how purchases are sent back to Snapchat.
  function defaultsHtml(c) {
    const accts = c.ad_accounts || [];
    if (!accts.length) return "";
    const a = accts.find((x) => x.id === c.default_ad_account_id) || accts[0];
    const prof = (c.profiles || []).find((p) => p.id === c.default_profile_id);
    const pix = (a.pixels || []).find((p) => p.id === c.default_pixel_id);
    const when = c.capi_last_event_at ? new Date(c.capi_last_event_at).toLocaleString() : "";
    const status = c.capi_last_status === "error" ? `<small style="color:#b91c1c">Last problem: ${esc(c.capi_last_error || "unknown")}</small>`
      : c.capi_last_event_at ? `<small>Last purchase sent ${esc(when)} · ${Number(c.capi_sent_count || 0)} sent so far</small>` : "<small>No purchase sent to Snapchat yet.</small>";
    return `<div style="margin-top:8px;display:grid;gap:6px">
      <small><b>Used by default</b></small>
      <select class="sx-btn" data-snap="default" data-id="${esc(c.id)}">${accts.map((x) => `<option value="${esc(x.id)}" ${x.id === a.id ? "selected" : ""}>${esc(x.name)} (${esc(x.currency || "")}${x.status ? ", " + esc(x.status) : ""})</option>`).join("")}</select>
      <small>Profile: ${prof ? esc(prof.name) : "<span style=\"color:#b45309\">none found for this account</span>"} · Pixel: ${pix ? esc(pix.name || pix.id) : "<span style=\"color:#b45309\">none yet. Create one in Snap Ads Manager, then press Refresh</span>"}</small>
      <small><b>Send purchases to Snapchat</b> (Conversions API, automatic, nothing to set up)</small>
      <select class="sx-btn" data-snap="capi" data-id="${esc(c.id)}" ${pix ? "" : "disabled"}>
        <option value="attributed" ${c.capi_mode === "attributed" || !c.capi_mode ? "selected" : ""}>Only orders that came from a Snapchat ad (recommended)</option>
        <option value="all" ${c.capi_mode === "all" ? "selected" : ""}>Every order</option>
        <option value="off" ${c.capi_mode === "off" ? "selected" : ""}>Off</option></select>
      ${status}</div>`;
  }
  function bindDefaults(root, repaint) {
    root.querySelectorAll('[data-snap="default"]').forEach((sel) => sel.addEventListener("change", async () => {
      sel.disabled = true;
      try { await call("snap/defaults", { connection_id: sel.dataset.id, ad_account_id: sel.value }); toast("Default Snapchat ad account saved."); } catch (err) { toast(err.message, "err"); }
      repaint();
    }));
    root.querySelectorAll('[data-snap="capi"]').forEach((sel) => sel.addEventListener("change", async () => {
      sel.disabled = true;
      try { await call("snap/defaults", { connection_id: sel.dataset.id, capi_mode: sel.value }); toast("Saved."); } catch (err) { toast(err.message, "err"); }
      repaint();
    }));
  }

  // ── Results: what the Snapchat campaigns made from Revora are doing (spend, clicks, purchases), read live from Snapchat through the AWS service ──
  const RANGES = [["today", "Today"], ["yesterday", "Yesterday"], ["last_7_days", "7 days"], ["last_30_days", "30 days"]];
  const num = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
  const STATUS = { active: ["Running", "#047857"], scheduled: ["Scheduled", "#1d4ed8"], paused: ["Paused", "#b45309"], created: ["Created", "#475569"] };
  function resultsHtml(j, range) {
    const tabs = RANGES.map(([k, l]) => `<button type="button" class="sx-btn${k === range ? " primary" : ""}" data-snap-range="${k}">${l}</button>`).join("");
    const head = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><b>Snapchat results</b><span style="display:flex;gap:6px;flex-wrap:wrap">${tabs}</span></div>`;
    const camps = j.campaigns || [];
    if (!camps.length) return head + "<small>No Snapchat campaigns launched from Revora yet. Start one with + New campaign, then Snapchat.</small>";
    const totals = (j.totals || []).map((t) => `<div style="margin-bottom:6px"><b>${esc(num(t.spend))} ${esc(t.currency || "")}</b> spent · ${num(t.clicks)} click${t.clicks === 1 ? "" : "s"} · ${num(t.impressions)} seen${t.purchases ? ` · <b>${num(t.purchases)} purchase${t.purchases === 1 ? "" : "s"}</b>` : ""}${t.cost_per_purchase ? ` · ${esc(num(t.cost_per_purchase))} ${esc(t.currency || "")} each` : ""}${t.roas ? ` · ROAS <b>${esc(String(t.roas))}x</b>` : ""}</div>`).join("");
    const list = camps.map((c) => {
      const st = STATUS[c.status] || [c.status || "", "#475569"];
      const when = c.status === "scheduled" && c.starts ? ` · starts ${esc(new Date(c.starts).toLocaleString())}` : "";
      const line = c.error ? `<small style="color:#b45309">Could not read results: ${esc(c.error)}</small>`
        : `<small>${esc(num(c.spend))} ${esc(c.currency || "")} spent · ${num(c.impressions)} seen · ${num(c.clicks)} click${c.clicks === 1 ? "" : "s"}${c.ctr != null ? ` (${esc(String(c.ctr))}%)` : ""}${c.purchases ? ` · ${num(c.purchases)} purchase${c.purchases === 1 ? "" : "s"}${c.cost_per_purchase ? ` at ${esc(num(c.cost_per_purchase))} each` : ""}` : ""}${c.sign_ups ? ` · ${num(c.sign_ups)} sign-up${c.sign_ups === 1 ? "" : "s"}` : ""}${c.roas ? ` · ROAS ${esc(String(c.roas))}x` : ""}</small>`;
      return `<div style="padding:8px 0;border-top:1px solid var(--border,#e5e7eb)"><b>${esc(c.name)}</b> <span style="font-size:11px;color:${st[1]}">${esc(st[0])}${when}</span><br>${line}</div>`;
    }).join("");
    return head + totals + list + `<small style="display:block;margin-top:8px;color:var(--muted,#64748b)">${esc(j.note || "")}</small>`;
  }
  async function paintResults(host, range) {
    if (!host) return;
    range = range || "last_7_days";
    host.innerHTML = '<small>Loading Snapchat results…</small>';
    try {
      const j = await call("snap/stats", { range });
      host.innerHTML = resultsHtml(j, range);
      host.querySelectorAll("[data-snap-range]").forEach((b) => b.addEventListener("click", () => paintResults(host, b.dataset.snapRange)));
    } catch (err) { host.innerHTML = `<small style="color:#b45309">Could not load Snapchat results: ${esc(err.message)}</small>`; }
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
          ${defaultsHtml(c)}
        </div>
        <div style="display:flex;gap:8px">
          <button type="button" class="sx-btn" data-snap="refresh" data-id="${esc(c.id)}">Refresh</button>
          <button type="button" class="sx-btn danger" data-snap="disconnect" data-id="${esc(c.id)}">Disconnect</button>
        </div></div>`;
    }).join("");
    return `<div class="sx-card" id="sxSnapCard">
      <div class="sx-card-h"><b>Snapchat Ads</b><span>${on ? "Launch from Revora to Snapchat. Pay Snapchat the way you already set up there." : "Log in with Snapchat to launch ads from Revora."}</span></div>
      ${rows}
      ${on ? '<div data-snap-results style="padding:4px 16px 12px"></div>' : ""}
      <div style="padding:12px 16px"><button type="button" class="sx-btn primary" data-snap="connect" ${ready ? "" : "disabled title=\"Not switched on yet\""}>${on ? "Connect another Snapchat login" : "Connect Snapchat"}</button></div>
    </div>`;
  }

  async function paint(host) {
    const conns = await load();
    host.innerHTML = card(conns);
    bindDefaults(host, () => paint(host));
    if (conns.length) paintResults(host.querySelector("[data-snap-results]"));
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
        ${defaultsHtml(c)}
        <button type="button" class="adx-btn" data-snap="refresh" data-id="${esc(c.id)}">Refresh</button>
        <button type="button" class="adx-btn ghost" data-snap="disconnect" data-id="${esc(c.id)}">Disconnect</button></div>`;
    };
    root.innerHTML = `<div class="adx-intro"><b>Run ads on Snapchat</b><p>Log in with Snapchat once. You pay Snapchat the way you already set up there, and Revora launches the ads.</p></div>
      ${conns.map(one).join("")}
      ${conns.length ? '<div class="adx-opt" data-snap-results></div>' : ""}
      <div class="adx-opt"><button type="button" class="adx-btn" data-snap="connect" ${ready ? "" : "disabled"}>${conns.length ? "Connect another Snapchat login" : "Connect Snapchat"}</button>
        ${ready ? "" : '<p class="adx-help">Not switched on yet.</p>'}</div>`;
    bindDefaults(root, () => window.adxSnap(root));
    if (conns.length) paintResults(root.querySelector("[data-snap-results]"));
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
