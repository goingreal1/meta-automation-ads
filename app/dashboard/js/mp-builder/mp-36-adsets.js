// Multi-platform builder, screen 2: AD SETS. One ad set stands for every ticked platform: the same name and country, and for each platform its own age,
// its own daily budget (in its own money) and, for Meta, Automatic or Manual placements. Duplicating an ad set copies it for all platforms at once.
(function () {
  const M = window.MPB, esc = M.esc;
  M.fn = M.fn || {};
  const cur = () => M.D.sets[M.D.si] || M.D.sets[0];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  M.fn.pickSet = (d) => { M.D.si = Number(d.i); };
  M.fn.addSet = () => { const c = cur(); M.D.sets.push(M.newSet({ country: c.country, gender: c.gender })); M.D.si = M.D.sets.length - 1; };
  M.fn.dupSet = () => { const c = cur(), i = M.D.sets.indexOf(c), x = M.newSet({ ...clone(c), id: undefined, name: M.setName(c, i) + " (copy)" }); M.D.sets.splice(i + 1, 0, x); M.D.si = i + 1; };
  M.fn.rmSet = () => { if (M.D.sets.length < 2) return; M.D.sets.splice(M.D.si, 1); M.D.si = Math.max(0, M.D.si - 1); };
  M.fn.band = (d) => { const a = cur().age.t, i = a.indexOf(d.b); if (i >= 0) { if (a.length > 1) a.splice(i, 1); } else a.push(d.b); cur().age.t = M.BANDS.map((b) => b[0]).filter((b) => a.includes(b)); };
  M.fn.pm = (d) => { cur().pm = d.v === "manual" ? "manual" : "auto"; };
  M.fn.pl = (d) => {
    const c = cur(), s = new Set(c.pl);
    if (s.has(d.k)) s.delete(d.k); else s.add(d.k);
    c.pl = typeof bvPlaceNeeds === "function" && s.size ? bvPlaceNeeds([...s]).set : [...s]; // some placements need a feed placement alongside (Meta rule)
  };
  const set = (k) => "sets." + M.D.si + "." + k;
  const ageBox = (k) => {
    const P = M.P[k], head = `<h5>${M.logo(k, 22)} ${esc(P.name)}</h5>`;
    if (k === "t") return `<div class="mp-col">${head}<div class="mp-bands">${M.BANDS.map(([v, l]) => `<button type="button" class="mp-band${cur().age.t.includes(v) ? " on" : ""}" data-fn="band" data-b="${v}">${l}</button>`).join("")}</div><small class="mp-hint">TikTok uses these age groups.</small></div>`;
    const lim = k === "m" ? [18, 65, "Any age from 18 to 65."] : [13, 50, "Snapchat goes from 13 to 50."];
    return `<div class="mp-col">${head}<div class="mp-age">${M.select(set("age." + k + ".0"), M.ageOpts(lim[0], lim[1]))}<span>to</span>${M.select(set("age." + k + ".1"), M.ageOpts(lim[0], lim[1]))}</div><small class="mp-hint">${lim[2]}</small></div>`;
  };
  const placements = () => {
    const c = cur(), manual = c.pm === "manual", groups = typeof BV_PLACE_GROUPS !== "undefined" ? BV_PLACE_GROUPS : [];
    return `<div class="mp-pm"><h5>${M.logo("m", 22)} Meta placements</h5><div class="mp-seg"><button type="button" class="${manual ? "" : "on"}" data-fn="pm" data-v="auto">Automatic (recommended)</button><button type="button" class="${manual ? "on" : ""}" data-fn="pm" data-v="manual">Manual</button></div>`
      + (manual ? groups.map((g) => `<div class="mp-pg"><b>${esc(g.title)}</b>${g.items.map(([k, l]) => `<button type="button" class="mp-pick${c.pl.includes(k) ? " on" : ""}" data-fn="pl" data-k="${k}">${esc(l)}</button>`).join("")}</div>`).join("") : `<p class="ttb-note" style="margin:8px 0 0">Meta chooses where the ad shows. Pick Manual to choose the places yourself. TikTok and Snapchat have no placement choice.</p>`) + `</div>`;
  };
  M.steps[1] = {
    html() {
      const D = M.D, c = cur(), i = D.sets.indexOf(c), picked = M.picked();
      const list = D.sets.map((x, n) => `<button type="button" class="mp-li${n === D.si ? " on" : ""}" data-fn="pickSet" data-i="${n}"><b>${esc(M.setName(x, n))}</b><small>${esc((M.COUNTRIES.find((y) => y[0] === x.country) || [])[1] || x.country)}</small></button>`).join("");
      const bud = picked.map((k) => { const min = M.P[k].min(M.cur(k)), v = M.num(c.bud[k]);
        return `<div class="mp-bud">${M.logo(k, 24)}<div class="ttb-f">${M.input(set("bud." + k), { mode: "numeric", ph: String(min) })}</div><span>${esc(M.cur(k))} / day</span><small class="${v >= min ? "mp-ok" : "mp-bad"}">${v >= min ? "✓ " : ""}at least ${min.toLocaleString("en-US")}</small></div>`; }).join("");
      return `<div class="mp-split"><div class="mp-lst">${list}<button type="button" class="ttb-btn pri" data-fn="addSet" style="width:100%;margin-top:8px">+ Add ad set</button></div>
        <section class="ttb-card mp-edit"><div class="mp-eh"><b>${esc(M.setName(c, i))}</b><span class="mp-lg">${picked.map((k) => M.logo(k, 20)).join("")}</span><span class="sp"></span><button type="button" class="ttb-btn" data-fn="dupSet">⧉ Duplicate</button><button type="button" class="ttb-btn" data-fn="rmSet"${D.sets.length < 2 ? " disabled" : ""}>Remove</button></div>
        <p class="ttb-note">This ad set runs on every platform you ticked. Duplicate it and the copy is made for all of them.</p>
        <div class="mp-3">${M.field("Ad set name", M.input(set("name"), { ph: "Ad set " + (i + 1) }))}${M.field("Gender", M.select(set("gender"), M.GENDERS))}${M.field("Country", M.select(set("country"), M.COUNTRIES))}</div>
        <div class="ttb-f"><span>Age <em class="mp-em">each platform has its own</em></span></div><div class="mp-3">${picked.map(ageBox).join("")}</div>
        <div class="ttb-f" style="margin-top:14px"><span>Daily budget <em class="mp-em">each in its own money</em></span></div>${bud}
        ${picked.includes("m") ? placements() : ""}
        <div class="mp-reach" id="mpReach">${M.reachHtml ? M.reachHtml(c) : ""}</div></section></div>`;
    },
    problem() {
      const D = M.D;
      for (const [i, c] of D.sets.entries()) {
        const n = M.setName(c, i) + ": ";
        if (!c.country) return n + "choose a country.";
        for (const k of M.picked()) {
          const min = M.P[k].min(M.cur(k));
          if (!(M.num(c.bud[k]) >= min)) return n + M.P[k].name + " daily budget must be at least " + M.cur(k) + " " + min.toLocaleString("en-US") + ".";
          if (k !== "t" && Number(c.age[k][0]) >= Number(c.age[k][1])) return n + M.P[k].name + " first age must be lower than the second.";
          if (k === "t" && !c.age.t.length) return n + "pick at least one TikTok age group.";
        }
        if (M.picked().includes("m") && c.pm === "manual" && !c.pl.length) return n + "tick at least one Meta placement, or switch to Automatic.";
      }
      return "";
    },
  };

  // Potential reach. Meta's own delivery estimate for this ad set (Meta only for now; TikTok and Snapchat numbers are added when their estimate calls are checked).
  const rc = new Map(); let rt = null;
  const payload = (c) => ({ ad_account_id: (M.row("m") || { a: {} }).a.id, countries: [c.country], states: [], cities: [], age_min: Number(c.age.m[0]), age_max: Number(c.age.m[1]), gender: c.gender === "FEMALE" ? "female" : c.gender === "MALE" ? "male" : "all", interests: [], behaviors: [], placements: c.pm === "manual" ? c.pl : [], devices: ["mobile"], optimization_goal: M.D.goal === "sales" || M.D.goal === "leads" ? "OFFSITE_CONVERSIONS" : "LINK_CLICKS" });
  const compact = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B" : n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n));
  M.reachHtml = (c) => {
    if (!M.picked().includes("m") || typeof amCall !== "function") return "";
    const r = rc.get(JSON.stringify(payload(c)));
    if (!r) return `<span class="mp-mut">Updating potential reach…</span>`;
    if (!r.ok || r.lower == null) return `<span class="mp-mut">Potential reach isn't available right now.</span>`;
    return `<b>Potential reach</b> ${M.logo("m", 18)} Meta <b>${compact(r.lower)}–${compact(r.upper)} people</b><small class="mp-hint">Meta's estimate for this ad set's country, age, gender and placements. It is not a promise of results.</small>`;
  };
  M.afterDraw = () => {
    if (M.D.step !== 1 || !M.picked().includes("m") || typeof amCall !== "function") return;
    clearTimeout(rt);
    rt = setTimeout(async () => {
      const c = M.D.sets[M.D.si]; if (!c) return; const p = payload(c), k = JSON.stringify(p);
      const paint = () => { const el = document.getElementById("mpReach"); if (el && M.D.sets[M.D.si] === c) el.innerHTML = M.reachHtml(c); };
      if (!rc.has(k) && p.ad_account_id) { try { const r = await amCall({ action: "reach_estimate", ...p }); rc.set(k, r && r.ok ? r : { ok: false }); } catch (_) { rc.set(k, { ok: false }); } }
      paint();
    }, 500);
  };
})();
