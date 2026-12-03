// Revora dashboard: Settings → Integrations. Webhooks (Revora sends events out) and API keys (other tools send things in).
// All writes go through database functions that check the owner/admin role; the secrets are shown once and never stored in the browser.
(function () {
  "use strict";
  const EV = [
    ["order.created", "New order"], ["order.confirmed", "Order confirmed"], ["order.delivered", "Order delivered"],
    ["order.cancelled", "Order cancelled"], ["order.returned", "Order returned"], ["lead.created", "New lead"], ["payment.received", "Payment received"],
  ];
  const LABEL = Object.fromEntries(EV);
  const API = () => "https://api.revoracrm.app/v1";
  const esc = (s) => (typeof escH === "function" ? escH(s) : String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const when = (t) => (t ? (typeof ago === "function" ? ago(t) : new Date(t).toLocaleString()) : "never");
  const host = (u) => { try { const x = new URL(u); return x.host + (x.pathname.length > 1 ? x.pathname.slice(0, 18) + (x.pathname.length > 18 ? "…" : "") : ""); } catch (_) { return u; } };
  const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); bvToast(ok || "Copied"); } catch (_) { bvToast("Could not copy. Select it and copy by hand.", "err"); } };
  const msg = (el, t, ok) => { if (el) el.innerHTML = t ? `<div class="msg ${ok ? "ok" : "err"}" style="display:block;">${esc(t)}</div>` : ""; };

  let state = { eps: [], keys: [], dels: [] };

  function health(ep) {
    if (!ep.active) return ["Off", "#8a93a5"];
    const last = state.dels.find((d) => d.endpoint_id === ep.id);
    if (!last) return ["Waiting for the first event", "#8a93a5"];
    if (last.status === "ok") return ["Working", "#1a9e75"];
    if (last.status === "failed") return ["Failing", "#d93025"];
    return ["Retrying", "#e8890c"];
  }

  function webhookCard() {
    const rows = state.eps.map((ep) => {
      const [t, c] = health(ep);
      const last = state.dels.filter((d) => d.endpoint_id === ep.id).slice(0, 5);
      return `<div class="ig-row" data-id="${ep.id}" style="border:1px solid var(--border,#e3e7ee);border-radius:12px;padding:12px 14px;margin-bottom:10px;">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <b style="font-size:13px;word-break:break-all;flex:1;min-width:160px;" title="${esc(ep.url)}">${esc(host(ep.url))}</b>
          <span style="font-size:11px;font-weight:700;color:${c};">● ${esc(t)}</span>
        </div>
        <div style="margin:8px 0;display:flex;gap:6px;flex-wrap:wrap;">${(ep.events || []).map((e) => `<span style="font-size:11px;background:var(--accentBg,#eaf3ff);color:var(--accent,#1f5fe0);padding:2px 8px;border-radius:99px;">${esc(LABEL[e] || e)}</span>`).join("")}</div>
        ${ep.disabled_reason ? `<div style="font-size:11.5px;color:#d93025;margin-bottom:8px;">${esc(ep.disabled_reason)}</div>` : ""}
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-g ig-test" style="padding:4px 10px;font-size:11px;">Send a test</button>
          <button type="button" class="btn btn-g ig-edit" style="padding:4px 10px;font-size:11px;">Change events</button>
          <button type="button" class="btn btn-g ig-toggle" style="padding:4px 10px;font-size:11px;">${ep.active ? "Pause" : "Turn on"}</button>
          <button type="button" class="btn btn-g ig-secret" style="padding:4px 10px;font-size:11px;">New secret</button>
          <button type="button" class="btn btn-g ig-del" style="padding:4px 10px;font-size:11px;">Delete</button>
        </div>
        ${last.length ? `<div style="margin-top:10px;font-size:11.5px;color:var(--muted);"><b>Recent</b>${last.map((d) => `<div>${esc(LABEL[d.event] || d.event)} · ${d.status === "ok" ? "delivered" : d.status === "failed" ? "failed" : d.status === "sent" ? "sending" : "will retry"}${d.last_error ? " (" + esc(d.last_error) + ")" : ""} · ${esc(when(d.created_at))}</div>`).join("")}</div>` : ""}
      </div>`;
    }).join("");
    return `<div class="ph"><div class="ph-title">Send events to other apps</div><div class="ph-count">${state.eps.length ? state.eps.length + " webhook" + (state.eps.length === 1 ? "" : "s") : "none yet"}</div></div>
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;">Revora sends a message to a web address whenever something happens: a new order, a delivery, a lead or a payment. Paste a webhook address from Zapier, Make or n8n and your orders can flow into Google Sheets, Slack, email or any app you use.</div>
      ${rows}
      <button type="button" class="btn btn-a" id="igAddHook" style="width:auto;">Add a webhook</button>`;
  }

  function keyCard() {
    const rows = state.keys.map((k) => `<tr data-id="${k.id}"><td class="s"><b>${esc(k.name)}</b></td><td><code>${esc(k.prefix)}…</code></td><td>${esc(when(k.last_used_at))}</td>
      <td><button type="button" class="btn btn-g ig-revoke" style="padding:3px 9px;font-size:10px;">Revoke</button></td></tr>`).join("");
    const base = API();
    return `<div class="ph"><div class="ph-title">API keys</div><div class="ph-count">${state.keys.length ? state.keys.length + " active" : "none yet"}</div></div>
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;">A key lets another tool send orders and leads into Revora, or read them out. Treat it like a password: anyone who has it can use it. Keys are shown once, when you create them.</div>
      ${state.keys.length ? `<div class="tbl-wrap"><table><tr><th>Name</th><th>Key</th><th>Last used</th><th></th></tr>${rows}</table></div>` : ""}
      <form id="igKeyForm" style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;"><input id="igKeyName" required maxlength="60" placeholder="Name it, e.g. Zapier or My CRM" style="flex:1;min-width:180px;"><button class="btn btn-a" type="submit" style="width:auto;">Create key</button></form>
      <div id="igKeyMsg"></div>
      <details style="margin-top:14px;"><summary style="cursor:pointer;font-size:12.5px;font-weight:600;">How to use a key</summary>
        <div style="font-size:11.5px;color:var(--muted);margin:8px 0;">Send the key in the <code>Authorization</code> header. Examples:</div>
        <pre style="background:#0f172a;color:#e2e8f0;padding:12px;border-radius:10px;font-size:11px;overflow:auto;white-space:pre-wrap;word-break:break-all;">curl ${esc(base)}/orders \\
  -H "Authorization: Bearer YOUR_KEY"

curl -X POST ${esc(base)}/orders \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"customer_name":"Ada Obi","customer_phone":"08031234567","product_name":"Herbal tea","order_value_naira":15000}'</pre>
        <div style="font-size:11.5px;"><a href="/developers" target="_blank" rel="noopener">Read the full API guide</a></div>
      </details>`;
  }

  function sheetEvents(selected) {
    return EV.map(([v, l]) => `<label style="display:flex;gap:8px;align-items:center;font-size:13px;padding:5px 0;"><input type="checkbox" class="ig-ev" value="${v}" ${selected.includes(v) ? "checked" : ""}> ${esc(l)}</label>`).join("");
  }
  const picked = (root) => [...root.querySelectorAll(".ig-ev:checked")].map((i) => i.value);

  function secretSheet(secret, intro) {
    const ov = bvOpenSheet("igSecret", `<div style="padding:18px;">
      <h3 style="margin:0 0 6px;">${esc(intro)}</h3>
      <p style="font-size:12.5px;color:var(--muted);margin:0 0 10px;">This is your signing secret. Revora uses it to sign every message, so your app can check it really came from Revora. You only need it if you verify signatures. Zapier, Make and n8n do not need it. It will not be shown again.</p>
      <code id="igSecretBox" style="display:block;padding:10px;background:var(--card2,#f3f5f9);border-radius:8px;word-break:break-all;font-size:12px;">${esc(secret)}</code>
      <div style="display:flex;gap:8px;margin-top:12px;"><button type="button" class="btn btn-a" id="igSecretCopy" style="width:auto;">Copy</button><button type="button" class="btn btn-g" data-sheet-close style="width:auto;">Done</button></div></div>`, 480);
    ov.querySelector("#igSecretCopy").onclick = () => copy(secret, "Secret copied");
    ov.querySelector("[data-sheet-close]").onclick = () => bvCloseSheet("igSecret");
  }

  function keySheet(key) {
    const ov = bvOpenSheet("igKey", `<div style="padding:18px;">
      <h3 style="margin:0 0 6px;">Your new API key</h3>
      <p style="font-size:12.5px;color:var(--muted);margin:0 0 10px;">Copy it now and keep it somewhere safe. For your security it will not be shown again. If you lose it, revoke it and create a new one.</p>
      <code style="display:block;padding:10px;background:var(--card2,#f3f5f9);border-radius:8px;word-break:break-all;font-size:12px;">${esc(key)}</code>
      <div style="display:flex;gap:8px;margin-top:12px;"><button type="button" class="btn btn-a" id="igKeyCopy" style="width:auto;">Copy key</button><button type="button" class="btn btn-g" data-sheet-close style="width:auto;">Done</button></div></div>`, 480);
    ov.querySelector("#igKeyCopy").onclick = () => copy(key, "Key copied");
    ov.querySelector("[data-sheet-close]").onclick = () => bvCloseSheet("igKey");
  }

  function hookSheet(ep) {
    const editing = !!ep;
    const ov = bvOpenSheet("igHook", `<form id="igHookForm" style="padding:18px;" autocomplete="off">
      <h3 style="margin:0 0 4px;">${editing ? "Change events" : "Add a webhook"}</h3>
      <p style="font-size:12px;color:var(--muted);margin:0 0 12px;">${editing ? esc(ep.url) : "Paste the address your other app gave you. In Zapier, use the \"Webhooks by Zapier\" trigger and copy its URL."}</p>
      ${editing ? "" : `<div class="field"><label>Webhook address</label><input id="igUrl" required placeholder="https://hooks.zapier.com/hooks/catch/..." maxlength="500"></div>`}
      <div style="font-size:12px;font-weight:600;margin:6px 0 2px;">Send me a message when</div>
      ${sheetEvents(editing ? ep.events || [] : ["order.created"])}
      <div id="igHookMsg"></div>
      <div style="display:flex;gap:8px;margin-top:12px;"><button type="submit" class="btn btn-a" id="igHookSave" style="width:auto;">${editing ? "Save" : "Add webhook"}</button><button type="button" class="btn btn-g" data-sheet-close style="width:auto;">Cancel</button></div></form>`, 460);
    ov.querySelector("[data-sheet-close]").onclick = () => bvCloseSheet("igHook");
    ov.querySelector("#igHookForm").onsubmit = async (e) => {
      e.preventDefault();
      const m = ov.querySelector("#igHookMsg"), b = ov.querySelector("#igHookSave");
      const events = picked(ov);
      if (!events.length) return msg(m, "Pick at least one event.");
      b.disabled = true;
      const r = editing
        ? await supabaseClient.rpc("rv_webhook_set", { p_id: ep.id, p_events: events })
        : await supabaseClient.rpc("rv_webhook_create", { p_url: ov.querySelector("#igUrl").value, p_events: events });
      b.disabled = false;
      if (r.error) return msg(m, r.error.message);
      bvCloseSheet("igHook");
      await render();
      if (!editing && r.data?.secret) secretSheet(r.data.secret, "Webhook added");
      else bvToast("Saved");
    };
  }

  function wire(el) {
    el.querySelector("#igAddHook")?.addEventListener("click", () => hookSheet(null));
    el.querySelectorAll(".ig-row").forEach((row) => {
      const ep = state.eps.find((x) => x.id === row.dataset.id); if (!ep) return;
      row.querySelector(".ig-edit").onclick = () => hookSheet(ep);
      row.querySelector(".ig-test").onclick = async (ev) => {
        ev.target.disabled = true;
        const r = await supabaseClient.rpc("rv_webhook_test", { p_id: ep.id });
        ev.target.disabled = false;
        if (r.error) return bvToast(r.error.message, "err");
        bvToast("Test sent. Check your other app in a few seconds.");
        setTimeout(render, 6000);
      };
      row.querySelector(".ig-toggle").onclick = async () => {
        const r = await supabaseClient.rpc("rv_webhook_set", { p_id: ep.id, p_active: !ep.active });
        if (r.error) return bvToast(r.error.message, "err");
        render();
      };
      row.querySelector(".ig-secret").onclick = async () => {
        if (!confirm("Make a new signing secret? The old one stops working right away.")) return;
        const r = await supabaseClient.rpc("rv_webhook_rotate", { p_id: ep.id });
        if (r.error) return bvToast(r.error.message, "err");
        secretSheet(r.data, "New signing secret");
      };
      row.querySelector(".ig-del").onclick = async () => {
        if (!confirm("Delete this webhook? Revora stops sending events to it.")) return;
        const r = await supabaseClient.rpc("rv_webhook_delete", { p_id: ep.id });
        if (r.error) return bvToast(r.error.message, "err");
        render();
      };
    });
    el.querySelectorAll(".ig-revoke").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Revoke this key? Anything using it stops working right away.")) return;
      const r = await supabaseClient.rpc("rv_apikey_revoke", { p_id: b.closest("tr").dataset.id });
      if (r.error) return bvToast(r.error.message, "err");
      render();
    }));
    const kf = el.querySelector("#igKeyForm");
    if (kf) kf.onsubmit = async (e) => {
      e.preventDefault();
      const m = el.querySelector("#igKeyMsg");
      const r = await supabaseClient.rpc("rv_apikey_create", { p_name: el.querySelector("#igKeyName").value });
      if (r.error) return msg(m, r.error.message);
      await render();
      keySheet(r.data.key);
    };
  }

  async function render() {
    const el = document.getElementById("integrationsPanel"); if (!el) return;
    const [eps, keys, dels] = await Promise.all([
      sbQuery("webhook_endpoints", "select=id,url,events,description,active,consecutive_failures,disabled_reason,created_at&order=created_at.asc").catch(() => []),
      sbQuery("api_keys", "select=id,name,prefix,last_used_at,created_at&revoked_at=is.null&order=created_at.desc").catch(() => []),
      sbQuery("webhook_deliveries", "select=id,endpoint_id,event,status,attempts,last_status,last_error,created_at&order=created_at.desc&limit=60").catch(() => []),
    ]);
    state = { eps: eps || [], keys: keys || [], dels: dels || [] };
    const el2 = document.getElementById("integrationsPanel"); if (!el2) return;
    el2.innerHTML = `<div class="ig-wrap"><div class="ig-card" style="margin-bottom:22px;">${webhookCard()}</div><div class="ig-card">${keyCard()}</div></div>`;
    wire(el2);
  }

  window.bvRenderIntegrations = render;
})();
