// Revora dashboard, part 04 of 23: ADMIN OVERVIEW: the whole company at a glance (no ad-account context; each buyer's ads are their own) · QUICK ACTION HANDLERS · TAB: CREATIVE VAULT



// ── QUICK ACTION HANDLERS ─────────────────────────────────────────────────────
async function triggerMetrics() {
  const btn = document.getElementById("btnPull");
  const res = document.getElementById("actionResult");
  if (!btn) return;
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Pulling…';
  try {
    const r = await sbFn("pull-meta-metrics", { ad_account_id: activeAccountId });
    if (res) res.innerHTML = r.error
      ? `<div class="msg err">❌ ${r.error}</div>`
      : `<div class="msg ok">✅ Metrics updated. ${r.processed ?? ""} ad sets processed.</div>`;
    if (!r.error) setTimeout(render, 1200);
  } catch(e) {
    if (res) res.innerHTML = `<div class="msg err">❌ ${e.message}</div>`;
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = "📊 Pull Meta Metrics"; }
  }
}

// Pulls every real campaign/ad set/ad directly from Meta and writes them into
// this dashboard's tables -- the only thing that makes campaigns launched
// straight in Ads Manager (not through this dashboard) show up here at all.
// There was no button calling this anywhere before; it only ever ran when
// triggered directly against the API.
async function triggerStructureSync() {
  const btn = document.getElementById("btnStructSync");
  const res = document.getElementById("actionResult");
  if (!btn) return;
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Syncing…';
  try {
    const r = await sbFn("sync-meta-structure", {});
    if (res) res.innerHTML = r.error
      ? `<div class="msg err">❌ Sync failed: ${r.error}</div>`
      : `<div class="msg ok">✅ Synced from Meta: ${r.summary?.campaigns ?? 0} campaigns, ${r.summary?.ad_sets ?? 0} ad sets, ${r.summary?.ads ?? 0} ads.${r.summary?.errors?.length ? ` (${r.summary.errors.length} account error(s), check console)` : ""}</div>`;
    if (r.summary?.errors?.length) console.warn("sync-meta-structure errors:", r.summary.errors);
    setTimeout(render, 1200);
  } catch(e) {
    if (res) res.innerHTML = `<div class="msg err">❌ ${e.message}</div>`;
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = "☁️ Sync from Meta"; }
  }
}

async function triggerSync() {
  const btn = document.getElementById("btnSync");
  const res = document.getElementById("actionResult");
  if (!btn) return;
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Syncing…';
  try {
    const r = await sbFn("sync-meta-audiences", { ad_account_id: activeAccountId });
    if (res) res.innerHTML = r.error
      ? `<div class="msg err">❌ Sync failed: ${r.error}</div>`
      : `<div class="msg ok">✅ Audiences synced to Meta successfully.</div>`;
  } catch(e) {
    if (res) res.innerHTML = `<div class="msg err">❌ ${e.message}</div>`;
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = "🔄 Sync Audiences"; }
  }
}

// ── TAB: CREATIVE VAULT ───────────────────────────────────────────────────────
async function renderVault(el) {
  const assets = await sbQuery("creative_assets", "select=*,products(product_name)&order=uploaded_at.desc&limit=100&or=(uploaded_by.is.null,uploaded_by.neq.ai_chat)");
  const all    = assets?.length ?? 0;
  const untest = (assets||[]).filter(a => ["untested","pending_test"].includes(a.test_status ?? a.status)).length;
  const test   = (assets||[]).filter(a => ["testing","active"].includes(a.test_status ?? a.status)).length;
  const wins   = (assets||[]).filter(a => ["winner","winning"].includes(a.test_status ?? a.status)).length;

  el.innerHTML = `
    <div class="sh"><div class="sh-title">Creative Vault</div></div>

    <div class="g4" style="margin-bottom:18px;">
      <div class="kc"><div class="kc-lbl">Total</div><div class="kc-val">${all}</div><div class="kc-sub">in vault</div></div>
      <div class="kc"><div class="kc-lbl">Untested</div><div class="kc-val">${untest}</div><div class="kc-sub">ready to queue</div></div>
      <div class="kc"><div class="kc-lbl">Testing</div><div class="kc-val w">${test}</div><div class="kc-sub">live now</div></div>
      <div class="kc"><div class="kc-lbl">Winners</div><div class="kc-val a">${wins}</div><div class="kc-sub">proven</div></div>
    </div>

    <div class="panel">
      <div class="ph"><div class="ph-title">Launch a campaign</div></div>
      <div style="font-size:12px;color:var(--muted);margin:-4px 0 14px;line-height:1.5;">
        Build a Campaign → Ad Set → Ad in one guided flow, Meta Ads Manager-style — pick what you're promoting, set targeting and budget, add the creative, then review and launch.
      </div>
      <button type="button" class="btn btn-a" style="width:auto;padding:10px 22px;" onclick="bvOpenObjectiveGateModal()">+ New Campaign</button>
      <button type="button" class="btn btn-g" style="width:auto;padding:10px 18px;margin-left:8px;" onclick="bvOpenDraftsModal()">📝 Drafts</button>
    </div>

    <div class="panel">
      <div class="ph">
        <div class="ph-title">All creatives</div>
        <div class="ph-count">${all} total</div>
      </div>
      ${!all ? `<div class="empty"><div class="empty-ico">🎨</div>No creatives uploaded yet.</div>` : `
      <div class="tbl-wrap"><table>
        <tr><th>File</th><th>Product</th><th>Status</th><th>Uploaded</th></tr>
        ${assets.map(a => `<tr class="bv-clickable-row" onclick="bvShowCreativeDetail('${a.id}')">
          <td class="s n" style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${a.file_name ?? a.asset_name ?? "—"}</td>
          <td class="n">${a.products?.product_name ?? "—"}</td>
          <td><span class="pill ${(a.test_status ?? a.status ?? "untested").replace(/ /g,"_")}">${(a.test_status ?? a.status ?? "untested").replace(/_/g," ")}</span></td>
          <td>${ago(a.uploaded_at)}</td>
        </tr>`).join("")}
      </table></div>`}
    </div>`;

  window.bvVaultAssetsCache = assets || [];
}
