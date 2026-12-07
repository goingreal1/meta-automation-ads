/* Ads Manager: Accounts, Pages, Datasets & pixels (the approved design). Drawn here, not in a frame: no Settings screens are loaded.
   One shared model (every ad account of every platform, every login, every Page or profile, every dataset or pixel) feeds three screens.
   The last copy is kept on this device so the screens open at once; the database is read behind the scenes. */
(function () {
  const AM = window.AM; if (!AM) return;
  const S = AM.S, esc = AM.esc, sb = AM.sb;
  const PL = { meta: "Meta", snap: "Snapchat", tt: "TikTok" }, FULL = { meta: "Facebook", snap: "Snapchat", tt: "TikTok" };
  const ORDER = ["meta", "tt", "snap"];
  const art = (n, w) => (window.RvArt && window.RvArt[n] ? window.RvArt[n](w) : "");
  const digits = (v) => String(v || "").replace(/\D/g, "");
  const M = { loaded: false, loading: false, err: "", buyers: [], buyer: null, mconns: [], macc: [], conns: { snap: [], tt: [] }, sites: null, ev: {}, open: {}, bal: {}, found: "", q: "", busy: new Set() };
  const SYM = { NGN: "₦", USD: "$", GBP: "£", EUR: "€", GHS: "GH₵", KES: "KSh " };
  const money = (n, cur) => (SYM[cur] || (cur ? cur + " " : "")) + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const ago = (t) => { if (!t) return "never"; const m = Math.round((Date.now() - new Date(t).getTime()) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; };

  // ---------- calls ----------
  const fn = async (name, body) => {
    const r = await fetch(AM.SUPA_URL + "/functions/v1/" + name, { method: "POST", headers: { Authorization: "Bearer " + (await AM.token()), apikey: AM.ANON, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false || j.error) throw new Error(j.error || "Something went wrong (" + r.status + ").");
    return j;
  };
  const MCOLS = "id,nickname,name,status,meta_ad_account_id,fb_page_id,fb_page_name,ig_username,whatsapp_number,meta_pixel_id,pixel_name,balance_naira,billing_mode,meta_connection_id,connected_via,media_buyer_id,currency,auto_pause_low_balance";
  const PCOLS = "id,platform,status,external_user_name,ad_accounts,profiles,default_ad_account_id,default_profile_id,default_pixel_id,capi_mode,capi_last_event_at,capi_sent_count,last_synced_at";

  // ---------- the saved copy ----------
  const KEY = () => "am_acx|" + (AM.user ? AM.user.id : "");
  const keep = () => { try { localStorage.setItem(KEY(), JSON.stringify({ at: Date.now(), m: { buyers: M.buyers, buyer: M.buyer, mconns: M.mconns, macc: M.macc, conns: M.conns } })); } catch (_) { /* no storage */ } };
  const restore = () => { try { const h = JSON.parse(localStorage.getItem(KEY())); if (h && h.m && Array.isArray(h.m.macc)) { Object.assign(M, h.m, { loaded: true }); return true; } } catch (_) { /* nothing saved */ } return false; };

  async function ensureBuyer() {
    if (M.buyers.length) return;
    const name = String((AM.user && (AM.user.name || (AM.user.email || "").split("@")[0])) || "Me").trim() || "Me";
    const base = (name.replace(/[^A-Za-z0-9]/g, "").slice(0, 12) || "ME").toUpperCase();
    for (let i = 0; i < 6; i++) { // buyer codes are unique across Revora: a taken code gets a number and is tried again
      const { error } = await sb.from("media_buyers").insert({ name, code: i ? base + Math.floor(100 + Math.random() * 9000) : base });
      if (!error || error.code !== "23505") { if (error) return; break; }
    }
    const r = await sb.from("media_buyers").select("id,name,code").order("code");
    M.buyers = r.data || [];
  }
  async function load(force) {
    if (M.loading || (M.loaded && !force && M.fresh && Date.now() - M.fresh < 60000)) return;
    M.loading = true; M.err = "";
    try {
      const [a, mc, by, sn, tk] = await Promise.all([
        sb.from("ad_accounts").select(MCOLS).order("nickname"),
        sb.from("meta_connections_public").select("id,media_buyer_id,fb_user_id,fb_user_name,status,discovered_ad_accounts,connected_at").eq("status", "active").order("connected_at", { ascending: false }),
        sb.from("media_buyers").select("id,name,code").order("code"),
        sb.from("platform_connections").select(PCOLS).eq("platform", "snapchat").in("status", ["active", "error"]),
        sb.from("platform_connections").select(PCOLS).eq("platform", "tiktok").in("status", ["active", "error"]),
      ]);
      if (a.error) throw new Error(a.error.message);
      M.macc = a.data || []; M.mconns = mc.error ? [] : mc.data || []; M.buyers = by.error ? [] : by.data || [];
      M.conns = { snap: sn.data || [], tt: tk.data || [] };
      await ensureBuyer();
      if (!M.buyer || !M.buyers.some((b) => b.id === M.buyer)) M.buyer = M.buyers[0] ? M.buyers[0].id : null;
      M.loaded = true; M.fresh = Date.now(); keep();
    } catch (e) { M.err = e.message || "Could not load your accounts."; }
    M.loading = false;
    if (inScope()) AM.draw();
  }
  const inScope = () => ["accounts", "pages", "pixels"].includes(S.page);

  // ---------- one list of everything ----------
  // The login an ad account runs on: its own, or (after the same Facebook profile logged in again) the newer one that can see it.
  const connOf = (a) => M.mconns.find((x) => x.id === a.meta_connection_id) || M.mconns.find((x) => (x.discovered_ad_accounts || []).some((d) => String(d.account_id) === digits(a.meta_ad_account_id)));
  const readOnly = (a) => {
    const c = connOf(a); if (!c) return false;
    const d = (c.discovered_ad_accounts || []).find((x) => String(x.account_id) === digits(a.meta_ad_account_id));
    return !!(d && Array.isArray(d.user_tasks) && !d.user_tasks.some((t) => t === "ADVERTISE" || t === "MANAGE"));
  };
  function platRows() {
    const out = [], seen = new Set();
    for (const k of ["snap", "tt"]) for (const c of M.conns[k]) for (const a of c.ad_accounts || []) {
      const key = k + a.id; if (seen.has(key)) continue; seen.add(key);
      const profs = (c.profiles || []).filter((p) => k === "tt" ? String(p.org_id) === String(a.id) : !a.org_id || !p.org_id || p.org_id === a.org_id);
      const profile = profs.find((p) => p.id === c.default_profile_id) || profs[0] || null;
      const px = a.pixels || [];
      const pixel = px.find((x) => x.id === c.default_pixel_id) || (k === "tt" ? px.find((x) => x.active) : null) || px[0] || null;
      const bad = k === "snap" ? ((a.billing && a.billing.issues) || []) : [];
      const bill = k === "tt" && AM.ttBilling ? AM.ttBilling(a) : null;
      const issues = [];
      if (c.status !== "active") issues.push("Disconnected");
      if (!profile || !pixel) issues.push("Needs setup");
      if (k === "snap" && bad.some((i) => i.code !== "no_pixel")) issues.push("Billing issue");
      if (k === "tt" && pixel && pixel.active === false) issues.push("No events");
      const funds = a.balance && a.balance.available != null ? Number(a.balance.available) : null;
      out.push({ p: k, id: String(a.id), name: a.name || FULL[k] + " ad account", sub: String(a.id), cur: a.currency || "", via: c.external_user_name || FULL[k] + " user", conn: c, a, profiles: profs, profile, pixel, pixels: px, issues, funds, bill, note: bad.length ? bad[0].text : "" });
    }
    return out;
  }
  function metaRows() {
    return M.macc.map((a) => {
      const c = connOf(a), issues = [];
      if (a.status && a.status !== "active") issues.push("Disconnected");
      if (!a.fb_page_id || !a.meta_pixel_id) issues.push("Needs setup");
      if (readOnly(a)) issues.push("Read-only");
      return { p: "meta", id: a.id, name: a.nickname || a.name || "Ad account", sub: a.meta_ad_account_id || "", cur: a.currency || "NGN", via: c ? c.fb_user_name || "Facebook login" : a.connected_via === "oauth" ? "Facebook login (ended)" : "Shared with Revora", a, issues, funds: a.balance_naira != null ? Number(a.balance_naira) : null };
    });
  }
  const allRows = () => [...metaRows(), ...platRows()];
  const rowsOf = (k) => allRows().filter((r) => r.p === k);

  // ---------- small parts ----------
  const logo = (k, n) => (AM.logo ? AM.logo(k, n) : "");
  const dot = (tone, t) => `<span class="ax-c"><i class="ax-dot ${tone}"></i>${esc(t)}</span>`;
  const IC = {
    acc: '<path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6"/>', ok: '<path d="M5 12l5 5 9-10"/>', need: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 17h.01"/>', bal: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/>',
    pg: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>', link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>', ig: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.5"/>',
    ev: '<path d="M5 21V10M12 21V4M19 21v-7"/>', px: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', chev: '<path d="M6 9l6 6 6-6"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ""}</svg>`;
  const stat = (k, c, n, label, tone) => `<div><b class="${tone || ""}"><span class="ax-ico ${c}">${svg(k)}</span>${n}</b><span>${esc(label)}</span></div>`;
  const hero = (title, sub, art_, btns) => `<div class="ax-hero"><div><h2>${title}</h2><p>${sub}</p><div class="ax-bt">${btns}</div></div>${art_}</div>`;
  const grp = (k, count, noun, goodN, badLabel, head, body) => {
    const open = M.open[k] !== false;
    return `<section class="ax-grp${open ? " open" : ""}"><button type="button" class="ax-gh" data-ax="grp:${k}" aria-expanded="${open}">${logo(k, 50)}<b>${PL[k]}</b><em>${count} ${count === 1 ? noun[0] : noun[1]}</em>
      <span class="ax-r"><i class="ax-dot ${goodN === count ? "ok" : "warn"}"></i>${goodN === count ? goodN + " ready" : count - goodN + " " + badLabel}<span class="ax-chev">${svg("chev")}</span></span></button>${open ? `<div class="ax-tw">${head}${body}</div>` : ""}</section>`;
  };
  const table = (cols, rows) => `<table class="ax-tb"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}<th></th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
  const td = (cols, i, html) => `<td data-l="${esc(cols[i] || "")}">${html}</td>`;
  const row = (cols, cells, btn) => `<tr>${cells.map((c, i) => i === 0 ? `<td>${c}</td>` : td(cols, i, c)).join("")}<td class="ax-act">${btn}</td></tr>`;
  const who = (name, sub) => `<b>${esc(name)}</b><small>${esc(sub)}</small>`;
  const btnM = (txt, act, primary) => `<button type="button" class="ax-mg${primary ? " p" : ""}" data-ax="${act}">${txt}</button>`;
  const loadingBox = (t) => `<div class="ax-note">${esc(t)}</div>`;
  const expandBar = (title) => `<div class="ax-sh"><h3>${title}</h3><a role="button" data-ax="all:1">Expand all</a><a role="button" data-ax="all:0">Collapse all</a></div>`;
  const stale = () => (M.err && !M.loaded ? `<div class="ax-err"><b>Could not load your accounts</b><p>${esc(M.err)}</p><button type="button" class="ax-b1" data-ax="reload">Try again</button></div>` : "");

  // ================= ACCOUNTS =================
  const loginRows = (k) => {
    if (k === "meta") return M.mconns.map((c) => ({ id: c.id, name: c.fb_user_name || "Facebook user", n: M.macc.filter((a) => connOf(a) === c).length, found: (c.discovered_ad_accounts || []).length, bad: false }));
    return M.conns[k].map((c) => ({ id: c.id, name: c.external_user_name || FULL[k] + " user", n: (c.ad_accounts || []).length, bad: c.status !== "active" }));
  };
  function cardsHtml() {
    const buyerPick = M.buyers.length > 1 ? `<label class="ax-pick">Connecting for <select data-axs="buyer">${M.buyers.map((b) => `<option value="${b.id}"${b.id === M.buyer ? " selected" : ""}>${esc(b.name)} [${esc(b.code)}]</option>`).join("")}</select></label>` : "";
    const one = (k) => {
      const ls = loginRows(k), n = rowsOf(k).length, noun = FULL[k] === "Facebook" ? "Facebook" : FULL[k];
      const list = ls.map((l) => `<div class="ax-lgn"><span class="ax-av">${esc((l.name || "?").charAt(0).toUpperCase())}</span><div><b>${esc(l.name)}</b><small>${l.bad ? "Needs attention · connect again" : l.n + (l.n === 1 ? " ad account" : " ad accounts") + " · connected"}${k === "meta" && l.found > l.n ? " · " + (l.found - l.n) + " more found" : ""}</small></div>
        <span class="ax-lact">${k === "meta" ? `<a role="button" data-ax="choose:${l.id}">Choose accounts</a>` : ""}<a role="button" data-ax="refresh:${k}:${l.id}">Refresh</a><a role="button" class="rd" data-ax="disc:${k}:${l.id}">Disconnect</a></span></div>`).join("");
      const hint = { meta: "Another Facebook profile with its own ad accounts? Log in with it here.", snap: "Use a different Snapchat login to add more.", tt: "Each TikTok login brings its own ad accounts." }[k];
      return `<div class="ax-pc"><div class="ax-h">${logo(k, 66)}<div><h3>${FULL[k]}</h3><small>${ls.length ? ls.length + (ls.length === 1 ? " login" : " logins") + " · " + n + (n === 1 ? " ad account" : " ad accounts") : "Not connected"}</small></div></div>
        ${ls.length ? `<div class="ax-lgs">${list}</div>` : `<div class="ax-st"><i class="ax-dot"></i>Not connected</div>`}
        <div class="ax-bt"><button type="button" class="ax-b2" data-ax="connect:${k}"${k === "meta" && !M.buyer ? " disabled" : ""}>＋ ${ls.length ? "Connect another account" : "Connect " + FULL[k]}</button></div><div class="ax-hint">${hint}</div></div>`;
    };
    return buyerPick + `<div class="ax-cards">${ORDER.map(one).join("")}</div>`;
  }
  function summaryHtml(rows) {
    const ok = rows.filter((r) => !r.issues.length).length, bal = {};
    rows.forEach((r) => { if (r.funds != null && r.funds > 0) { const c = r.cur || "?"; bal[c] = (bal[c] || 0) + r.funds; } });
    const bh = Object.keys(bal).length ? Object.entries(bal).map(([c, v]) => money(v, c)).join(" · ") : "₦0";
    return `<section class="ax-strip">${stat("acc", "b", rows.length, "Ad accounts")}${stat("ok", "g", ok, "Ready for ads", "ok")}${stat("need", "o", rows.length - ok, "Need setup", "warn")}${stat("bal", "p", esc(bh), "Total balance")}</section>`;
  }
  const statusCell = (r) => { const top = ["Disconnected", "Needs setup", "Billing issue", "No events", "Read-only"].find((i) => r.issues.includes(i)); return top ? dot(top === "Read-only" ? "none" : "warn", top) : dot("ok", "Ready"); };
  const COLS = { meta: ["Ad account", "Page", "Dataset", "Balance", "Status"], tt: ["Ad account", "Profile", "Pixel", "Balance", "Status"], snap: ["Ad account", "Profile", "Pixel", "Billing", "Status"] };
  function acctGroup(k) {
    const rs = rowsOf(k); if (!rs.length) return "";
    const cols = COLS[k], good = rs.filter((r) => !r.issues.length).length;
    const trs = rs.map((r, i) => {
      let c2, c3, c4;
      if (k === "meta") { c2 = r.a.fb_page_id ? dot("ok", r.a.fb_page_name || r.a.fb_page_id) : dot("warn", "Choose a Page"); c3 = r.a.meta_pixel_id ? dot("ok", r.a.pixel_name || r.a.meta_pixel_id) : dot("warn", "Choose a dataset"); c4 = r.funds != null ? esc(money(r.funds, "NGN")) : "Not reported"; }
      else { c2 = r.profile ? dot("ok", r.profile.name || r.profile.id) : dot("warn", "Not chosen"); c3 = r.pixel ? dot("ok", r.pixel.name || r.pixel.id) : dot("warn", "Not chosen");
        c4 = k === "tt" ? (r.bill && r.bill.mode === "card" ? "Card billing" : r.funds != null ? esc(money(r.funds, r.cur)) : "Not reported") : r.note ? dot("warn", "Needs attention") : dot("ok", "OK"); }
      return row(cols, [`${who(r.name, r.sub + " · via " + r.via)}`, c2, c3, c4, statusCell(r)], btnM(r.issues.length ? "Finish" : "Manage", `manage:${k}:${r.id}`, !!r.issues.length));
    });
    return grp(k, rs.length, ["account", "accounts"], good, "need setup", "", table(cols, trs));
  }
  AM.pages.accounts = function () {
    const rows = allRows();
    const empty = !rows.length && M.loaded ? `<div class="ax-empty">${art("plug", 220)}<h3>No ad accounts yet</h3><p>Connect Facebook, TikTok or Snapchat above, then choose the ad accounts to use.</p></div>` : "";
    return `<div class="ax-wrap">${hero("Accounts", "Connect a platform, then pick the ad accounts to use. Everything you run ads on, in one place.", art("accounts", 360), `<button type="button" class="ax-b2" data-ax="connect:meta"${M.buyer ? "" : " disabled"}>＋ Connect another account</button><button type="button" class="ax-b1" data-ax="refreshAll">Refresh all</button>`)}
      ${stale()}${cardsHtml()}${summaryHtml(rows)}${expandBar("Your ad accounts")}${ORDER.map(acctGroup).join("")}${empty}${!M.loaded && !M.err ? loadingBox("Getting your accounts…") : ""}</div>`;
  };

  // ================= PAGES =================
  function pageModel() {
    const meta = new Map();
    M.macc.forEach((a) => { if (!a.fb_page_id) return; const e = meta.get(a.fb_page_id) || { id: a.fb_page_id, name: a.fb_page_name || a.fb_page_id, ig: a.ig_username || "", accts: [] }; if (!e.ig && a.ig_username) e.ig = a.ig_username; e.accts.push(a); meta.set(a.fb_page_id, e); });
    const noPage = M.macc.filter((a) => !a.fb_page_id);
    const prof = (k) => { const m = new Map(); rowsOf(k).forEach((r) => (r.profiles || []).forEach((p) => { const e = m.get(p.id) || { id: p.id, name: p.name || p.id, user: p.username || "", biz: p.org_name || "", accts: [], conn: r.conn }; if (r.profile && r.profile.id === p.id) e.accts.push(r); m.set(p.id, e); })); return [...m.values()]; };
    return { meta: [...meta.values()], noPage, tt: prof("tt"), snap: prof("snap") };
  }
  AM.pages.pages = function () {
    const m = pageModel(), nMeta = m.meta.length, total = nMeta + m.tt.length + m.snap.length;
    const used = m.meta.length + m.tt.filter((p) => p.accts.length).length + m.snap.filter((p) => p.accts.length).length;
    const noIg = m.meta.filter((p) => !p.ig).length;
    const cards = `<div class="ax-cards">
      <div class="ax-pc"><div class="ax-h">${logo("meta", 66)}<div><h3>Facebook Pages</h3><small>from your Facebook logins</small></div></div><div class="ax-st"><i class="ax-dot ${nMeta ? "ok" : ""}"></i>${nMeta} ${nMeta === 1 ? "Page" : "Pages"}${nMeta ? " · " + (nMeta - noIg) + " with Instagram" : ""}</div><div class="ax-bt"><button type="button" class="ax-b1" data-ax="reload">Refresh</button></div></div>
      <div class="ax-pc"><div class="ax-h">${logo("tt", 66)}<div><h3>TikTok profiles</h3><small>${esc((M.conns.tt[0] && M.conns.tt[0].external_user_name) || "Not connected")}</small></div></div><div class="ax-st"><i class="ax-dot ${m.tt.length ? "ok" : ""}"></i>${m.tt.length} ${m.tt.length === 1 ? "profile" : "profiles"}</div><div class="ax-bt"><button type="button" class="ax-b1" data-ax="reload">Refresh</button></div></div>
      <div class="ax-pc"><div class="ax-h">${logo("snap", 66)}<div><h3>Snapchat profiles</h3><small>${esc((M.conns.snap[0] && M.conns.snap[0].external_user_name) || "Not connected")}</small></div></div><div class="ax-st"><i class="ax-dot ${m.snap.length ? "ok" : ""}"></i>${m.snap.length} public ${m.snap.length === 1 ? "profile" : "profiles"}</div><div class="ax-bt"><button type="button" class="ax-b1" data-ax="reload">Refresh</button></div></div></div>`;
    const strip = `<section class="ax-strip">${stat("pg", "b", total, "Pages and profiles")}${stat("link", "g", used, "In use by an ad account", "ok")}${stat("need", "o", m.noPage.length, "Ad accounts without a Page", "warn")}${stat("ig", "o", noIg, "Pages missing Instagram", "warn")}</section>`;
    const C1 = ["Page", "Instagram", "Used by", "Status"], C2 = ["Profile", "Business", "Used by", "Status"];
    const metaRowsHtml = m.meta.map((p) => row(C1, [who(p.name, "Page " + p.id), p.ig ? dot("ok", "@" + p.ig) : dot("warn", "Not linked"), esc(p.accts.map((a) => a.nickname || a.name).join(", ")), p.ig ? dot("ok", "Ready") : dot("warn", "No Instagram")], btnM("Manage", `manage:meta:${p.accts[0].id}`)))
      .concat(m.noPage.map((a) => row(C1, [who(a.nickname || a.name || "Ad account", "No Page chosen"), dot("none", "—"), esc(a.nickname || a.name || ""), dot("warn", "Needs a Page")], btnM("Choose a Page", `manage:meta:${a.id}`, true))));
    const metaGroup = metaRowsHtml.length ? grp("meta", m.meta.length + m.noPage.length, ["Page", "Pages"], m.meta.length, "need attention", "", table(C1, metaRowsHtml)) : "";
    const prow = (k) => (p) => row(C2, [who(p.name, p.user ? "@" + p.user : "Public profile"), esc(p.biz || "—"), p.accts.length ? esc(p.accts.map((r) => r.name).join(", ")) : "—", p.accts.length ? dot("ok", "Ready") : dot("none", "Not used")], p.accts[0] ? btnM("Manage", `manage:${k}:${p.accts[0].id}`) : "");
    const ttGroup = m.tt.length ? grp("tt", m.tt.length, ["profile", "profiles"], m.tt.filter((p) => p.accts.length).length, "not in use", "", table(C2, m.tt.map(prow("tt")))) : "";
    const snGroup = m.snap.length ? grp("snap", m.snap.length, ["profile", "profiles"], m.snap.filter((p) => p.accts.length).length, "not in use", "", table(C2, m.snap.map(prow("snap")))) : "";
    const empty = M.loaded && !total && !m.noPage.length ? `<div class="ax-empty">${art("frame", 220)}<h3>No Pages yet</h3><p>Connect Facebook, TikTok or Snapchat under Accounts. Their Pages and profiles show here.</p><button type="button" class="ax-b2" data-p="accounts">Go to Accounts</button></div>` : "";
    return `<div class="ax-wrap">${hero("Pages", "The Page or profile your ads run as. Choose one for each ad account, with its Instagram.", art("pages", 360), `<button type="button" class="ax-b2" data-p="accounts">＋ Connect another account</button><button type="button" class="ax-b1" data-ax="reload">Refresh</button>`)}
      ${stale()}${cards}${strip}${expandBar("Your Pages")}${metaGroup}${ttGroup}${snGroup}${empty}${!M.loaded && !M.err ? loadingBox("Getting your Pages…") : ""}</div>`;
  };

  // ================= DATASETS & PIXELS =================
  async function loadEv(a, force) {
    if (!a || (M.ev[a.id] && !force)) return;
    M.ev[a.id] = { loading: true };
    try { const r = await fn("events-manager", { action: "overview", ad_account_id: a.id, days: 7 }); M.ev[a.id] = { r, at: Date.now() }; }
    catch (e) { M.ev[a.id] = { err: e.message }; }
    if (S.page === "pixels") AM.draw();
  }
  async function loadSites() {
    if (M.sites) return;
    M.sites = { loading: true };
    const { data, error } = await sb.from("sites").select("id,name,slug,status,settings").order("created_at", { ascending: false });
    M.sites = error ? { error: error.message } : { rows: data || [] };
    if (S.page === "pixels") AM.draw();
  }
  function dsModel() {
    const meta = new Map();
    M.macc.forEach((a) => { if (!a.meta_pixel_id) return; const e = meta.get(a.meta_pixel_id) || { id: a.meta_pixel_id, name: a.pixel_name || a.meta_pixel_id, accts: [] }; e.accts.push(a); meta.set(a.meta_pixel_id, e); });
    const noDs = M.macc.filter((a) => !a.meta_pixel_id);
    const plat = (k) => { const m = new Map(); rowsOf(k).forEach((r) => (r.pixels || []).forEach((p) => { const e = m.get(p.id) || { id: p.id, name: p.name || p.id, active: p.active, accts: [] }; if (r.pixel && r.pixel.id === p.id) e.accts.push(r); m.set(p.id, e); })); return [...m.values()]; };
    return { meta: [...meta.values()], noDs, tt: plat("tt"), snap: plat("snap") };
  }
  const evOf = (d) => { // numbers for one Meta dataset from its Event Manager answer
    const first = d.accts[0], e = M.ev[first.id];
    if (!e) return null; if (e.loading) return { loading: true }; if (e.err) return { err: e.err };
    const p = (e.r.pixels || []).find((x) => String(x.id) === String(d.id)); if (!p) return { none: true };
    const total = Object.values(p.events || {}).reduce((t, n) => t + n, 0), m = p.methods || {}, srv = m.server || m.SERVER || 0, brw = m.browser || m.BROWSER || 0;
    return { total, purchases: (p.events || {}).Purchase || 0, srv, brw, last: p.last_fired_time };
  };
  AM.pages.pixels = function () {
    const m = dsModel(), sitesNote = M.sites;
    const evs = m.meta.map(evOf);
    const metaOn = m.meta.filter((d, i) => evs[i] && evs[i].total > 0).length, ttOn = m.tt.filter((d) => d.active).length;
    const totalN = m.meta.length + m.tt.length + m.snap.length, on = metaOn + ttOn;
    const evTotal = evs.reduce((t, e) => t + ((e && e.total) || 0), 0);
    const cards = `<div class="ax-cards">
      <div class="ax-pc"><div class="ax-h">${logo("meta", 66)}<div><h3>Meta datasets</h3><small>from your Facebook logins</small></div></div><div class="ax-st"><i class="ax-dot ${m.meta.length ? "ok" : ""}"></i>${m.meta.length} ${m.meta.length === 1 ? "dataset" : "datasets"}${m.meta.length ? " · " + metaOn + " receiving events" : ""}</div><div class="ax-bt"><button type="button" class="ax-b1" data-ax="reloadEv">Refresh</button></div></div>
      <div class="ax-pc"><div class="ax-h">${logo("tt", 66)}<div><h3>TikTok pixels</h3><small>${esc((M.conns.tt[0] && M.conns.tt[0].external_user_name) || "Not connected")}</small></div></div><div class="ax-st"><i class="ax-dot ${ttOn ? "ok" : m.tt.length ? "warn" : ""}"></i>${m.tt.length} ${m.tt.length === 1 ? "pixel" : "pixels"}${m.tt.length ? " · " + ttOn + " receiving events" : ""}</div><div class="ax-bt"><button type="button" class="ax-b1" data-ax="reload">Refresh</button></div></div>
      <div class="ax-pc"><div class="ax-h">${logo("snap", 66)}<div><h3>Snapchat pixels</h3><small>${esc((M.conns.snap[0] && M.conns.snap[0].external_user_name) || "Not connected")}</small></div></div><div class="ax-st"><i class="ax-dot ${m.snap.length ? "ok" : "warn"}"></i>${m.snap.length ? m.snap.length + (m.snap.length === 1 ? " pixel" : " pixels") : "No pixel yet"}</div><div class="ax-bt"><button type="button" class="ax-b1" data-ax="reload">Refresh</button>${m.snap.length ? "" : `<a class="ax-b2" href="https://ads.snapchat.com/" target="_blank" rel="noopener">How to create one</a>`}</div></div></div>`;
    const strip = `<section class="ax-strip">${stat("px", "b", totalN, "Datasets and pixels")}${stat("ok", "g", on, "Receiving events", "ok")}${stat("need", "o", m.meta.length - metaOn + (m.tt.length - ttOn) + m.noDs.length, "No events or none yet", "warn")}${stat("ev", "p", evTotal.toLocaleString("en-US"), "Meta events, last 7 days")}</section>`;
    const C1 = ["Dataset", "Used by", "Purchases, 7 days", "Last event", "Status"];
    const metaRowsHtml = m.meta.map((d, i) => { const e = evs[i];
      const pur = !e ? "—" : e.loading ? "Loading…" : e.err ? "Could not read" : e.none ? "0" : e.purchases + (e.srv + e.brw ? ` <small>· ${Math.round(e.brw * 100 / (e.srv + e.brw))}% browser, ${Math.round(e.srv * 100 / (e.srv + e.brw))}% server</small>` : "");
      const last = !e || e.loading ? "—" : e.err ? "—" : e.last ? ago(e.last) : "Never";
      const stt = !e || e.loading ? dot("none", "Checking…") : e.err || e.none ? dot("none", "Not reported") : e.total > 0 ? dot("ok", "Receiving events") : dot("warn", "No events yet");
      return row(C1, [who(d.name, "Dataset " + d.id), esc(d.accts.map((a) => a.nickname || a.name).join(", ")), pur, last, stt], btnM(e && e.total === 0 ? "Set up" : "Manage", `manage:meta:${d.accts[0].id}`, !!(e && e.total === 0))); })
      .concat(m.noDs.map((a) => row(C1, [who(a.nickname || a.name || "Ad account", "No dataset chosen"), esc(a.nickname || a.name || ""), "—", "—", dot("warn", "Needs a dataset")], btnM("Choose a dataset", `manage:meta:${a.id}`, true))));
    const metaGroup = metaRowsHtml.length ? grp("meta", m.meta.length + m.noDs.length, ["dataset", "datasets"], metaOn, "need attention", "", table(C1, metaRowsHtml)) : "";
    const C2 = ["Pixel", "Used by", "Events", "Status"];
    const prow = (k) => (d) => row(C2, [who(d.name, "Pixel " + d.id), d.accts.length ? esc(d.accts.map((r) => r.name).join(", ")) : "—", d.active === true ? "Receiving" : d.active === false ? "None yet" : "Not reported", d.active === true ? dot("ok", "Receiving events") : d.active === false ? dot("warn", "No events yet") : dot("none", "Not reported")], d.accts[0] ? btnM("Manage", `manage:${k}:${d.accts[0].id}`) : "");
    const ttGroup = m.tt.length ? grp("tt", m.tt.length, ["pixel", "pixels"], ttOn, "no events yet", "", table(C2, m.tt.map(prow("tt")))) : "";
    const snGroup = m.snap.length ? grp("snap", m.snap.length, ["pixel", "pixels"], m.snap.length, "need attention", "", table(C2, m.snap.map(prow("snap")))) : M.loaded && M.conns.snap.length ? `<section class="ax-grp open"><div class="ax-gh static">${logo("snap", 50)}<b>Snapchat</b><em>no pixel</em><span class="ax-r"><i class="ax-dot warn"></i>needs a pixel</span></div>
      <div class="ax-snapart">${art("pixel", 220)}<div><b>No Snap pixel yet</b><small>Create one in Snap Ads Manager, then press Refresh here and it appears.</small></div><a class="ax-mg" href="https://ads.snapchat.com/" target="_blank" rel="noopener">How to create one</a></div></section>` : "";
    // websites: the Snap pixel switch and how orders are matched (the two controls that exist today)
    const c = M.conns.snap[0], hasSnapPx = m.snap.length > 0;
    const sitesHtml = !sitesNote || sitesNote.loading ? loadingBox("Loading your websites…") : sitesNote.error ? `<div class="ax-err"><b>Could not load your websites</b><p>${esc(sitesNote.error)}</p></div>` : !sitesNote.rows.length ? `<div class="ax-note">No websites yet. Build one and the switch for it shows here.</div>`
      : `<section class="ax-grp open"><div class="ax-tw">${table(["Website", "Snapchat pixel on the page"], sitesNote.rows.map((s) => { const on = !!(s.settings && s.settings.snap_pixel); return row(["Website", "Snapchat pixel on the page"], [who(s.name, s.slug + ".revoracrm.app"), `<button type="button" class="ax-sw${on ? " on" : ""}" role="switch" aria-checked="${on}" data-ax="site:${s.id}"${hasSnapPx ? "" : " disabled"}></button>${hasSnapPx ? "" : " <small>needs a Snap pixel</small>"}`], ""); }))}</div></section>`;
    const capi = c ? `<section class="ax-grp open"><div class="ax-capi"><div><b>Match orders to Snapchat ads</b><small>Orders that came from a Snapchat ad are also sent from the server, and Snapchat counts each once. ${c.capi_sent_count ? c.capi_sent_count + " sent so far." : "None sent yet."}</small></div>
      <select data-axs="capi" aria-label="Match orders"${hasSnapPx ? "" : " disabled"}>${[["attributed", "Only orders from a Snapchat ad (recommended)"], ["all", "Every order"], ["off", "Off"]].map((o) => `<option value="${o[0]}"${(c.capi_mode || "attributed") === o[0] ? " selected" : ""}>${o[1]}</option>`).join("")}</select></div></section>` : "";
    return `<div class="ax-wrap">${hero("Datasets &amp; pixels", "What counts your orders and sales on each platform, so every platform knows which ad worked.", art("datasets", 360), `<button type="button" class="ax-b1" data-ax="reloadEv">Refresh</button>`)}
      ${stale()}${cards}${strip}${expandBar("Your datasets and pixels")}${metaGroup}${ttGroup}${snGroup}
      <div class="ax-sh" style="margin-top:30px"><h3>Your websites</h3></div>${sitesHtml}${capi}${!M.loaded && !M.err ? loadingBox("Getting your datasets…") : ""}</div>`;
  };

  // ================= side panel =================
  let lastFocus = null;
  function closePanel() { document.getElementById("axPanel")?.remove(); document.removeEventListener("keydown", onKey); lastFocus && lastFocus.focus && lastFocus.focus(); }
  const onKey = (e) => { if (e.key === "Escape") closePanel(); };
  function openPanel(title, sub, bodyHtml, footHtml, wide) {
    document.getElementById("axPanel")?.remove(); lastFocus = document.activeElement;
    const w = document.createElement("div"); w.id = "axPanel"; w.className = "ax-pw";
    w.innerHTML = `<aside class="ax-panel${wide ? " wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="ax-ph"><div><h2>${esc(title)}</h2><small>${esc(sub || "")}</small></div><button type="button" class="ax-x" aria-label="Close" data-ax="close">${svg("x")}</button></div><div class="ax-pb">${bodyHtml}</div>${footHtml ? `<div class="ax-pf">${footHtml}</div>` : ""}</aside>`;
    document.body.appendChild(w); document.addEventListener("keydown", onKey);
    w.addEventListener("click", (e) => { if (e.target === w) closePanel(); });
    const x = w.querySelector(".ax-x"); if (x) x.focus();
    return w;
  }
  const step = (n, done, title, sub, ctl) => `<div class="ax-step${done ? " done" : ""}"><span class="ax-num">${done ? svg("ok") : n}</span><div><b>${title}</b><small>${sub}</small>${ctl || ""}</div></div>`;
  const opts = (items, cur, ph, flag) => `<option value="">${ph}</option>` + items.map((p) => `<option value="${esc(p.id)}"${String(p.id) === String(cur) ? " selected" : ""}>${esc(p.name || p.id)}${flag && p.active === false ? " (no events yet)" : ""}</option>`).join("");

  async function manageMeta(id) {
    const a = M.macc.find((x) => x.id === id); if (!a) return;
    const w = openPanel(a.nickname || a.name || "Ad account", "Meta · " + (a.currency || "NGN"), `<div class="ax-assets" aria-live="polite"><div class="ax-note">Getting your Pages and datasets from Meta…</div></div>
      <details class="ax-adv"><summary>Advanced settings</summary><div class="ax-opt"><div><b>Switch off ads when the balance is low</b><small>For prepaid accounts. Below ₦50 ads switch off; at ₦1,000 or more they come back on.</small></div><button type="button" class="ax-sw${a.auto_pause_low_balance ? " on" : ""}" role="switch" aria-checked="${!!a.auto_pause_low_balance}" data-ax="guard:${a.id}"></button></div></details>
      <div class="ax-danger"><b>Danger zone</b><small>Ads already running keep running on Meta.</small><button type="button" class="ax-b3" data-ax="remove:${a.id}">Remove this ad account</button></div>`,
      `<button type="button" class="ax-b1" data-ax="close">Cancel</button><button type="button" class="ax-b2" data-ax="save:${a.id}" disabled>Save</button>`);
    const host = w.querySelector(".ax-assets"), save = w.querySelector('[data-ax^="save:"]');
    let r;
    try { r = await fn("verify-ad-account-connection", { ad_account_id: a.id }); } catch (e) { r = { error: e.message }; }
    if (!w.isConnected) return;
    if (!r || r.error) { host.innerHTML = `<div class="ax-err"><b>We could not get your Pages and datasets</b><p>${esc((r && r.error) || "Please try again.")}</p><button type="button" class="ax-b1" data-ax="manage:meta:${a.id}">Try again</button></div>`; return; }
    const pages = r.pages || [], pixels = r.pixels || [], cp = a.fb_page_id, cx = a.meta_pixel_id;
    const sel = (items, cur, ph) => { let o = opts(items, cur, ph); if (cur && !items.some((p) => String(p.id) === String(cur))) o += `<option value="${esc(cur)}" selected>${esc(cur)} (not found on this ad account)</option>`; return o; };
    host.innerHTML = `<div class="ax-steps">${step(1, !!cp, "Facebook Page", cp ? esc(a.fb_page_name || cp) : pages.length ? "The Page your ads run as" : "Meta listed no Page for this ad account", `<select class="ax-sel" data-axs="page" aria-label="Facebook Page">${sel(pages, cp, "Choose…")}</select>`)}
      ${step(2, !!cx, "Dataset (pixel)", cx ? esc(a.pixel_name || cx) : "Count orders from your website", `<select class="ax-sel" data-axs="pixel" aria-label="Dataset">${sel(pixels, cx, "Choose…")}</select>${pixels.length ? "" : `<button type="button" class="ax-b2 sm" data-ax="mkds:${a.id}">Create dataset</button>`}`)}
      ${step(3, !!a.whatsapp_number, "WhatsApp number", a.whatsapp_number ? esc(a.whatsapp_number) : "Optional. Taken from the Page you choose.", "")}</div>`;
    save.disabled = false; save._r = r;
  }
  function managePlat(k, id) {
    const r = rowsOf(k).find((x) => x.id === String(id)); if (!r) return;
    const tt = k === "tt", billUrl = tt ? "https://ads.tiktok.com/i18n/billing" : "https://ads.snapchat.com/", pxUrl = tt ? "https://ads.tiktok.com/i18n/events_manager" : "https://ads.snapchat.com/";
    const bill = tt ? (r.bill && r.bill.mode === "card" ? ["ok", "Card billing", "TikTok charges your card as ads run."] : r.bill && r.bill.mode === "prepaid" ? r.bill.empty ? ["todo", "Balance empty", "Top up in TikTok so ads keep showing."] : ["ok", "Prepaid balance", "Current balance " + money(r.bill.balance, r.cur) + "."] : ["none", "Not reported", "TikTok does not show how this account pays. Ads are not blocked either way."]) : (r.note ? ["todo", "Billing", "Add a payment method in Snapchat"] : ["ok", "Billing", "Payment method on file"]);
    const w = openPanel(r.name, FULL[k] + " · " + (r.cur || ""), `<div class="ax-steps">
      ${step(1, !!r.profile, tt ? "Identity" : "Public profile", r.profile ? esc(r.profile.name || r.profile.id) : tt ? "The account your ads appear as" : "The profile your ads run as", `<select class="ax-sel" data-axs="profile" aria-label="Profile">${opts(r.profiles, r.profile && r.profile.id, r.profiles.length ? "Choose…" : "None found: press Refresh")}</select>`)}
      ${step(2, !!r.pixel, "Pixel", r.pixel ? esc(r.pixel.name || r.pixel.id) : "Count orders from your website", `<select class="ax-sel" data-axs="pixel" aria-label="Pixel">${opts(r.pixels, r.pixel && r.pixel.id, r.pixels.length ? "Choose…" : "None found: press Refresh", true)}</select>${r.pixels.length ? "" : `<a class="ax-b2 sm" href="${pxUrl}" target="_blank" rel="noopener">Create pixel</a>`}`)}
      ${step(3, bill[0] === "ok", bill[1], esc(bill[2]), bill[0] === "ok" ? "" : `<a class="ax-b2 sm" href="${billUrl}" target="_blank" rel="noopener">Open ${FULL[k]} billing</a>`)}
      <button type="button" class="ax-link" data-ax="prefresh:${k}:${r.conn.id}">Refresh from ${FULL[k]}</button></div>`,
      `<button type="button" class="ax-b1" data-ax="close">Cancel</button><button type="button" class="ax-b2" data-ax="psave:${k}:${r.conn.id}:${r.id}">Save</button>`);
    return w;
  }
  function chooser(connId) {
    const c = M.mconns.find((x) => x.id === connId); if (!c) return;
    const have = new Set(M.macc.map((a) => digits(a.meta_ad_account_id)));
    const list = (c.discovered_ad_accounts || []).map((d) => ({ id: String(d.account_id), name: d.name || String(d.account_id), sub: (d.business_name ? d.business_name + " · " : "") + "act_" + d.account_id, have: have.has(String(d.account_id)), ro: Array.isArray(d.user_tasks) && !d.user_tasks.some((t) => t === "ADVERTISE" || t === "MANAGE") }));
    const q = M.q.toLowerCase(), shown = list.filter((d) => !q || (d.name + " " + d.id).toLowerCase().includes(q));
    const body = `<div class="ax-note">Found on ${esc(c.fb_user_name || "this Facebook login")}. Pick the ad accounts to add to Revora.</div><input type="search" class="ax-q" placeholder="Search" value="${esc(M.q)}" data-axs="q" aria-label="Search found ad accounts"><div class="ax-dl">${shown.map((d) => `<label class="ax-dr${d.have ? " have" : ""}"><input type="checkbox" value="${esc(d.id)}" ${d.have ? "checked disabled" : ""}><div><b>${esc(d.name)}</b><small>${esc(d.sub)}${d.ro ? " · read-only" : ""}</small></div>${d.have ? '<span class="ax-pill">Added</span>' : ""}</label>`).join("") || '<div class="ax-note">Nothing found.</div>'}</div>`;
    const w = document.getElementById("axPanel");
    if (w && w.dataset.conn === connId) { w.querySelector(".ax-pb").innerHTML = body; const q2 = w.querySelector(".ax-q"); q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); return; }
    const p = openPanel("Choose ad accounts", FULL.meta + " login", body, `<button type="button" class="ax-b1" data-ax="close">Cancel</button><button type="button" class="ax-b2" data-ax="addsel:${connId}">Add selected</button>`, true);
    p.dataset.conn = connId;
  }

  // ================= actions =================
  const toast = (t) => AM.toast && AM.toast(t);
  async function connect(k) {
    try {
      if (k === "meta") { if (!M.buyer) { toast("No media buyer is set up for you yet. Ask the owner to add you."); return; } location.href = AM.SUPA_URL + "/functions/v1/meta-oauth-start?media_buyer_id=" + encodeURIComponent(M.buyer) + "&access_token=" + encodeURIComponent(await AM.token()); return; }
      const j = await AM.ads((k === "snap" ? "snap/" : "tiktok/") + "start"); if (j && j.url) location.href = j.url;
    } catch (e) { toast(e.message); }
  }
  async function disconnect(k, id) {
    const l = loginRows(k).find((x) => x.id === id);
    if (!confirm(`Disconnect ${l ? l.name : FULL[k]} from Revora? ${k === "meta" ? "Ad accounts added through this login stop working until you connect again. " : ""}Ads already running on ${FULL[k]} keep running.`)) return;
    try {
      if (k === "meta") { const { error } = await sb.from("meta_connections").update({ status: "revoked" }).eq("id", id); if (error) throw error; }
      else await AM.ads((k === "snap" ? "snap/" : "tiktok/") + "disconnect", { connection_id: id });
      toast(FULL[k] + " login disconnected."); await load(true); AM.loadAccounts && AM.loadAccounts().then(() => AM.draw());
    } catch (e) { toast(e.message || String(e)); }
  }
  async function refreshLogin(k, id) {
    try {
      if (k === "meta") { M.macc.forEach((a) => { if (a.meta_connection_id === id) AM.meta({ action: "balances", ad_account_id: a.id }).catch(() => {}); }); toast("Meta balances are updating."); }
      else { await AM.ads((k === "snap" ? "snap/" : "tiktok/") + "refresh", { connection_id: id }); toast(FULL[k] + " ad accounts updated."); }
      await load(true); AM.loadAccounts && AM.loadAccounts();
    } catch (e) { toast(e.message || String(e)); }
  }
  AM.onClick((e) => {
    const el = e.target.closest("[data-ax]"); if (!el) return false;
    const [a, x, y, z] = el.dataset.ax.split(":");
    if (el.disabled) return true;
    switch (a) {
      case "grp": M.open[x] = M.open[x] === false; AM.draw(); break;
      case "all": ORDER.forEach((k) => { M.open[k] = x === "1"; }); AM.draw(); break;
      case "reload": load(true).then(() => AM.loadAccounts && AM.loadAccounts()); break;
      case "reloadEv": M.ev = {}; load(true); break;
      case "refreshAll": load(true).then(() => AM.loadAccounts && AM.loadAccounts()); toast("Refreshing your accounts."); break;
      case "connect": connect(x); break;
      case "disc": disconnect(x, y); break;
      case "refresh": refreshLogin(x, y); break;
      case "choose": M.q = ""; chooser(x); break;
      case "manage": if (x === "meta") manageMeta(y); else managePlat(x, y); break;
      case "close": closePanel(); break;
      case "guard": guard(el, x); break;
      case "remove": removeAcct(x); break;
      case "mkds": mkds(el, x); break;
      case "save": saveMeta(el, x); break;
      case "psave": savePlat(el, x, y, z); break;
      case "prefresh": platRefresh(el, x, y); break;
      case "addsel": addSelected(el, x); break;
      case "site": toggleSite(x); break;
      default: return false;
    }
    return true;
  });
  AM.onChange((e) => {
    const s = e.target.closest && e.target.closest("[data-axs]"); if (!s) return false;
    const k = s.dataset.axs;
    if (k === "buyer") { M.buyer = s.value; keep(); AM.draw(); }
    else if (k === "capi") { const c = M.conns.snap[0]; if (!c) return true; s.disabled = true; AM.ads("snap/defaults", { connection_id: c.id, capi_mode: s.value }).then(() => { c.capi_mode = s.value; toast("Saved."); }).catch((err) => toast(err.message)).finally(() => { s.disabled = false; }); }
    return true;
  });
  document.addEventListener("input", (e) => { const q = e.target.closest && e.target.closest('[data-axs="q"]'); if (!q) return; M.q = q.value; const p = document.getElementById("axPanel"); if (p && p.dataset.conn) chooser(p.dataset.conn); });

  async function guard(el, id) {
    const a = M.macc.find((x) => x.id === id), on = !(a && a.auto_pause_low_balance);
    el.classList.toggle("on", on); el.setAttribute("aria-checked", String(on));
    try { await AM.meta({ action: "set_balance_guard", ad_account_id: id, enabled: on }); if (a) a.auto_pause_low_balance = on; keep(); toast(on ? "On: campaigns switch off when the balance is below ₦50 and back on at ₦1,000." : "Off: Revora will not switch your campaigns off for a low balance."); }
    catch (err) { el.classList.toggle("on", !on); el.setAttribute("aria-checked", String(!on)); toast("Couldn't save: " + err.message); }
  }
  async function removeAcct(id) {
    if (!confirm("Remove this ad account from Revora? Its numbers stay but are not updated. Ads already running keep running on Meta.")) return;
    const { error } = await sb.from("ad_accounts").delete().eq("id", id);
    if (error) { toast("Couldn't remove: " + error.message); return; }
    closePanel(); toast("Ad account removed."); await load(true); AM.loadAccounts && AM.loadAccounts().then(() => AM.draw());
  }
  async function mkds(el, id) {
    el.disabled = true; el.textContent = "Creating…";
    try { const r = await fn("events-manager", { action: "create_dataset", ad_account_id: id }); toast(r.existing ? "Dataset linked." : "Dataset created."); await load(true); manageMeta(id); }
    catch (err) { toast(err.message); el.disabled = false; el.textContent = "Create dataset"; }
  }
  async function saveMeta(el, id) {
    const w = document.getElementById("axPanel"), r = el._r; if (!w || !r) return;
    const pageId = w.querySelector('[data-axs="page"]').value || null, pixelId = w.querySelector('[data-axs="pixel"]').value || null;
    const patch = { connection_verified_at: new Date().toISOString() };
    const page = (r.pages || []).find((p) => p.id === pageId), pixel = (r.pixels || []).find((p) => p.id === pixelId);
    if (page || !pageId) Object.assign(patch, { fb_page_id: pageId, fb_page_name: page ? page.name : null, whatsapp_number: page ? page.whatsapp_number || null : null });
    if (pixel || !pixelId) Object.assign(patch, { meta_pixel_id: pixelId, pixel_name: pixel ? pixel.name : null });
    el.disabled = true; el.textContent = "Saving…";
    const { error } = await sb.from("ad_accounts").update(patch).eq("id", id);
    if (error) { el.disabled = false; el.textContent = "Save"; toast("Couldn't save: " + error.message); return; }
    closePanel(); toast("Saved."); M.ev = {}; await load(true); AM.loadAccounts && AM.loadAccounts().then(() => AM.draw());
  }
  async function savePlat(el, k, connId, acctId) {
    const w = document.getElementById("axPanel"); if (!w) return;
    el.disabled = true; el.textContent = "Saving…";
    try { await AM.ads((k === "snap" ? "snap/" : "tiktok/") + "defaults", { connection_id: connId, ad_account_id: acctId, profile_id: w.querySelector('[data-axs="profile"]').value || null, pixel_id: w.querySelector('[data-axs="pixel"]').value || null }); closePanel(); toast("Saved."); await load(true); }
    catch (err) { el.disabled = false; el.textContent = "Save"; toast("Couldn't save: " + err.message); }
  }
  async function platRefresh(el, k, connId) {
    el.disabled = true; el.textContent = "Refreshing…";
    try { await AM.ads((k === "snap" ? "snap/" : "tiktok/") + "refresh", { connection_id: connId }); toast(FULL[k] + " updated."); closePanel(); await load(true); }
    catch (err) { toast(err.message); el.disabled = false; el.textContent = "Refresh from " + FULL[k]; }
  }
  async function addSelected(el, connId) {
    const w = document.getElementById("axPanel"), c = M.mconns.find((x) => x.id === connId); if (!w || !c) return;
    const ids = [...w.querySelectorAll('.ax-dl input:checked:not(:disabled)')].map((i) => i.value); if (!ids.length) { toast("Pick at least one ad account."); return; }
    const found = c.discovered_ad_accounts || [];
    const rows = ids.map((id) => { const d = found.find((x) => String(x.account_id) === id) || {}; return { user_id: AM.user.id, media_buyer_id: c.media_buyer_id, name: d.name || id, nickname: d.name || id, meta_ad_account_id: id, status: "active", meta_connection_id: c.id, connected_via: "oauth" }; });
    el.disabled = true; el.textContent = "Adding…";
    const { error } = await sb.from("ad_accounts").insert(rows);
    if (error) { el.disabled = false; el.textContent = "Add selected"; toast("Could not add: " + error.message); return; }
    closePanel(); toast(rows.length + (rows.length === 1 ? " ad account added." : " ad accounts added.") + " Choose each one's Page and dataset next."); await load(true); AM.loadAccounts && AM.loadAccounts().then(() => AM.draw());
  }
  function toggleSite(id) {
    const row_ = M.sites && M.sites.rows && M.sites.rows.find((x) => x.id === id);
    if (!row_ || M.busy.has(id)) return;
    const was = row_.settings || {}, on = !was.snap_pixel;
    M.busy.add(id); row_.settings = { ...was, snap_pixel: on }; AM.draw();
    sb.from("sites").update({ settings: { ...was, snap_pixel: on } }).eq("id", id).then(({ error }) => { M.busy.delete(id); if (error) { row_.settings = was; toast("Could not save that. " + error.message); } else toast(on ? "Snap pixel is on for " + row_.name + "." : "Snap pixel is off for " + row_.name + "."); AM.draw(); });
  }

  // ================= hooks =================
  const prevAfter = AM.afterDraw;
  AM.afterDraw = () => { if (prevAfter) prevAfter(); };
  const prevPage = AM.onPage;
  let noteDone = false;
  AM.onPage = (p) => {
    if (prevPage) prevPage(p);
    if (!noteDone) { // coming back from Facebook, TikTok or Snapchat: the dashboard hands the outcome over in the address
      noteDone = true;
      try { const q = new URLSearchParams(location.search), n = q.get("am_note"); if (n) { history.replaceState(null, "", location.pathname + location.hash); toast(n.slice(0, 300)); M.fresh = 0; } } catch (_) { /* no note */ }
    }
    if (!["accounts", "pages", "pixels"].includes(p)) return;
    if (!M.loaded) restore();
    if (M.loaded) AM.draw();
    load(false);
    if (p === "pixels") { loadSites(); M.macc.forEach((a) => { if (a.meta_pixel_id) loadEv(a); }); }
  };
  AM.acctModel = M;
  AM.acctReload = () => load(true);
})();
