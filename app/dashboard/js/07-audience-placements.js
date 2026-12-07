// Revora dashboard: LOCATION, AUDIENCE, PLACEMENTS and potential reach for the campaign builder (50-52-campaign-*.js).

// ── PLACEMENTS: where the ad may show ────────────────────────────────────────
// Meta's own rules (checked live): Marketplace / Search / Profile need Facebook feed; Facebook Stories needs
// Facebook feed or Instagram Stories; Explore / Instagram profile need Instagram feed; WhatsApp Status needs
// Instagram Stories; Threads and Audience Network ride on a feed.
const BV_PLACE_GROUPS = [
  { title: "Facebook", items: [["fb_feed", "Feed"], ["fb_reels", "Reels"], ["fb_stories", "Stories"], ["fb_marketplace", "Marketplace"], ["fb_search", "Search results"], ["fb_profile", "Profile feed"]] },
  { title: "Instagram", items: [["ig_feed", "Feed"], ["ig_reels", "Reels"], ["ig_stories", "Stories"], ["ig_explore", "Explore"], ["ig_profile", "Profile feed"]] },
  { title: "More apps", items: [["threads", "Threads"], ["wa_status", "WhatsApp Status"], ["an", "Audience Network"]] },
];
const BV_PLACE_PRESETS = [
  ["Feed only", ["fb_feed", "ig_feed"]],
  ["Feed + Reels", ["fb_feed", "fb_reels", "ig_feed", "ig_reels"]],
  ["Reels & Stories (vertical)", ["fb_reels", "ig_reels", "ig_stories"]],
  ["All Meta apps + Threads + WhatsApp", ["fb_feed", "fb_reels", "ig_feed", "ig_reels", "ig_stories", "threads", "wa_status", "an"]],
];
const BV_PLACE_DEFAULT_WA = ["fb_feed", "fb_search", "fb_reels", "ig_feed", "ig_reels"]; // what "Automatic" launches for WhatsApp ads
function bvPlaceNeeds(set) {
  const s = new Set(set), added = [];
  const need = (k, why) => { if (!s.has(k)) { s.add(k); added.push([k, why]); } };
  if (["fb_marketplace", "fb_search", "fb_profile"].some(k => s.has(k))) need("fb_feed", "Facebook feed");
  if (s.has("fb_stories") && !s.has("fb_feed") && !s.has("ig_stories")) need("fb_feed", "Facebook feed");
  if (["ig_explore", "ig_profile"].some(k => s.has(k))) need("ig_feed", "Instagram feed");
  if (s.has("wa_status")) need("ig_stories", "Instagram Stories");
  if (s.has("threads") && !s.has("fb_feed") && !s.has("ig_feed")) need("fb_feed", "Facebook feed");
  if (s.has("an") && !s.has("fb_feed")) need("fb_feed", "Facebook feed");
  return { set: [...s], added };
}
function bvMigratePlacement(row) {
  if (row.placement_preset && !(row.placements || []).length && !row.place_manual) {
    row.placements = row.placement_preset === "feed_only" ? ["fb_feed", "ig_feed"] : ["fb_feed", "fb_reels", "ig_feed", "ig_reels", "ig_stories"];
    row.place_manual = true; row.placement_preset = "";
  }
}
function bvPlaceSetMode(i, manual) {
  const row = bvAdSetRows[i];
  row.place_manual = manual;
  if (manual && !(row.placements || []).length) row.placements = ["fb_feed", "fb_reels", "ig_feed", "ig_reels"];
  bvRenderAdSetRows();
}
function bvPlaceToggle(i, key, on) {
  const row = bvAdSetRows[i];
  let set = new Set(row.placements || []);
  if (on) set.add(key); else {
    set.delete(key);
    if (key === "fb_feed") ["fb_marketplace", "fb_search", "fb_profile"].forEach(k => set.delete(k));
    if (key === "ig_feed") ["ig_explore", "ig_profile"].forEach(k => set.delete(k));
    if (key === "ig_stories") set.delete("wa_status");
  }
  const r = bvPlaceNeeds(set);
  row.placements = r.set;
  if (!row.placements.length) row.place_manual = false;
  if (on && r.added.length) bvToast(`Also added ${[...new Set(r.added.map(a => a[1]))].join(" and ")} — Meta needs it for that placement.`);
  bvRenderAdSetRows();
}
function bvPlaceApplyPreset(i, keys) { bvAdSetRows[i].placements = [...keys]; bvAdSetRows[i].place_manual = true; bvRenderAdSetRows(); }

function bvPlacementsHtml(row, i, isWa) {
  bvMigratePlacement(row);
  const manual = !!row.place_manual;
  const on = new Set(row.placements || []);
  const blocked = () => false;
  return `
      <div>
        ${manual ? `
        <div style="margin-top:8px;">${BV_PLACE_PRESETS.map(([label, keys]) => `<button type="button" class="bv-preset" onclick='bvPlaceApplyPreset(${i}, ${JSON.stringify(keys)})'>${label}</button>`).join("")}</div>
        ${BV_PLACE_GROUPS.map(g => `<div style="margin-top:8px;"><div style="font-size:11.5px;font-weight:700;color:var(--text2);margin-bottom:3px;">${g.title}</div>
          <div class="bv-pgrid">${g.items.map(([k, label]) => `<label class="bv-pcb ${blocked(k) ? "off" : ""}" title="${blocked(k) ? "Meta doesn't offer this for WhatsApp-chat ads" : ""}"><input type="checkbox" ${on.has(k) ? "checked" : ""} ${blocked(k) ? "disabled" : ""} onchange="bvPlaceToggle(${i}, '${k}', this.checked)"> ${label}</label>`).join("")}</div></div>`).join("")}
        ` : ""}
      </div>`;
}

// ── helpers for the audience/reach below ──
function bvEffectivePlacements(row, isWa) { return row.place_manual && (row.placements || []).length ? row.placements : (isWa ? BV_PLACE_DEFAULT_WA : []); }

// ── WHERE + WHO: states, cities, audience presets, live potential reach ──────
// States/cities become Meta regions/cities; presets and searched interests become Meta
// detailed targeting. Whenever an audience is chosen Advantage+ expansion is off, because
// Meta only treats detailed targeting as a hard filter without expansion.
const BV_NG_STATES = [["Abia"],["Adamawa"],["Akwa Ibom"],["Anambra"],["Bauchi"],["Bayelsa"],["Benue"],["Borno"],["Cross River"],["Delta"],["Ebonyi"],["Edo"],["Ekiti"],["Enugu"],["Abuja (FCT)", "Federal Capital Territory"],["Gombe"],["Imo"],["Jigawa"],["Kaduna"],["Kano"],["Katsina"],["Kebbi"],["Kogi"],["Kwara"],["Lagos"],["Nasarawa"],["Niger"],["Ogun"],["Ondo"],["Osun"],["Oyo"],["Plateau"],["Rivers"],["Sokoto"],["Taraba"],["Yobe"],["Zamfara"]].map(x => ({ label: x[0], value: x[1] || x[0] }));
const bvStateLabel = v => BV_NG_STATES.find(x => x.value === v)?.label || v;
const BV_PRESETS = {
  business: { icon: "💼", label: "Business owners", interests: [{ id: "6002884511422", name: "Small business" }, { id: "6003371567474", name: "Entrepreneurship" }], behaviors: [{ id: "6002714898572", name: "Small business owners" }] },
  students: { icon: "🎓", label: "Students", interests: [{ id: "6003342188930", name: "Student" }], behaviors: [] },
  parents: { icon: "👨‍👩‍👧", label: "Parents", interests: [{ id: "6003232518610", name: "Parenting" }, { id: "6003332764437", name: "Parent" }], behaviors: [] },
  shoppers: { icon: "🛍️", label: "Online shoppers", interests: [{ id: "6003346592981", name: "Online shopping" }], behaviors: [{ id: "6071631541183", name: "Engaged shoppers" }] },
  wellness: { icon: "💪", label: "Health & wellness", interests: [{ id: "6003384248805", name: "Fitness and wellness" }, { id: "6840321905207", name: "Wellness" }], behaviors: [] },
};
const bvStatesOf = row => Array.isArray(row.states) ? row.states : String(row.states || "").split(",").map(s => s.trim()).filter(Boolean);
function bvAudienceOf(row) {
  const ints = new Map(), behs = new Map();
  for (const k of row.presets || []) {
    for (const x of BV_PRESETS[k]?.interests || []) ints.set(x.id, x);
    for (const x of BV_PRESETS[k]?.behaviors || []) behs.set(x.id, x);
  }
  for (const x of row.interests || []) ints.set(x.id, x);
  return { interests: [...ints.values()], behaviors: [...behs.values()] };
}
const bvAudienceCount = row => { const a = bvAudienceOf(row); return a.interests.length + a.behaviors.length; };
function bvAudienceLabel(row) {
  const named = (row.presets || []).map(k => BV_PRESETS[k]?.label).filter(Boolean);
  const extra = (row.interests || []).map(x => x.name);
  return [...named, ...extra].join(" + ");
}
// Every country Meta can target (ISO-2). Names come from the browser's own region names.
const BV_COUNTRY_CODES = "AF AX AL DZ AS AD AO AI AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BR IO VG BN BG BF BI KH CM CA CV BQ KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF KP MK MP NO OM PK PW PS PA PG PY PE PH PL PT PR QA RE RO RU RW WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA KR SS ES LK BL SH KN LC MF PM VC SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UY VI UZ VU VA VE VN WF EH YE ZM ZW".split(" ");
const bvCountryName = (() => { let dn = null; try { dn = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {} const x = { XK: "Kosovo" }; return c => x[c] || (dn && (() => { try { return dn.of(c); } catch (e) { return ""; } })()) || c; })();
const bvCountriesOf = row => Array.isArray(row.countries) ? row.countries : [];
function bvPlacesLabel(row) {
  if (row.geo_type === "countries") { const c = bvCountriesOf(row);
    if (c.length === 1 && (bvStatesOf(row).length || (row.cities || []).length)) return [...bvStatesOf(row), ...(row.cities || []).map(x => x.name)].join(", ") + " (" + bvCountryName(c[0]) + ")"; return c.length ? (c.length > 3 ? c.length + " countries" : c.map(bvCountryName).join(", ")) : "Nigeria"; }
  if (row.geo_type !== "states") return "Nationwide";
  const parts = [...bvStatesOf(row).map(bvStateLabel), ...(row.cities || []).map(c => c.name)];
  return parts.length ? parts.join(", ") : "Nationwide";
}

function bvSetGeoType(i, v) {
  const row = bvAdSetRows[i]; row.geo_type = v;
  if (v === "countries" && !bvCountriesOf(row).length) row.countries = ["NG"];
  bvRenderAdSetRows();
}
// States and cities belong to ONE country: drop them when the country list changes (they would be the wrong country's places).
function bvGeoPlacesReset(row) { if (row.geo_type === "countries") { row.states = []; row.cities = []; } }
function bvAddCountry(i, v) {
  if (!v) return;
  const row = bvAdSetRows[i], cur = bvCountriesOf(row);
  row.countries = v === "ALL" ? [...BV_COUNTRY_CODES] : cur.includes(v) ? cur : [...cur, v];
  bvGeoPlacesReset(row);
  bvRenderAdSetRows();
}
function bvRemoveCountry(i, v) {
  const row = bvAdSetRows[i];
  row.countries = bvCountriesOf(row).filter(c => c !== v);
  bvGeoPlacesReset(row);
  bvRenderAdSetRows();
}
function bvAddState(i, v) {
  if (!v) return;
  const row = bvAdSetRows[i], cur = bvStatesOf(row);
  if (!cur.includes(v)) row.states = [...cur, v];
  bvRenderAdSetRows();
}
function bvRemoveState(i, v) { const row = bvAdSetRows[i]; row.states = bvStatesOf(row).filter(x => x !== v); bvRenderAdSetRows(); }
function bvAddCity(i, key, name, region) {
  const row = bvAdSetRows[i];
  row.cities = row.cities || [];
  if (!row.cities.some(c => c.key === key)) row.cities.push({ key, name, region });
  bvRenderAdSetRows();
}
function bvRemoveCity(i, key) { const row = bvAdSetRows[i]; row.cities = (row.cities || []).filter(c => c.key !== key); bvRenderAdSetRows(); }
function bvTogglePreset(i, key) {
  const row = bvAdSetRows[i], set = new Set(row.presets || []);
  if (set.has(key)) set.delete(key); else set.add(key);
  row.presets = [...set];
  bvRenderAdSetRows();
}
function bvAddInterest(i, id, name) {
  const row = bvAdSetRows[i];
  row.interests = row.interests || [];
  if (!row.interests.some(x => x.id === id)) row.interests.push({ id, name });
  bvRenderAdSetRows();
}
function bvRemoveInterest(i, id) { const row = bvAdSetRows[i]; row.interests = (row.interests || []).filter(x => x.id !== id); bvRenderAdSetRows(); }
function bvToggleAdSetAdvantage(i, checked) {
  bvAdSetRows[i].advantage_audience = checked;
  bvRenderAdSetRows();
}

// The ad account's own custom audiences (include or leave out) and languages. Both are lists on the ad set.
const bvChips = (list, remove) => (list || []).map((x) => `<span class="bv-chip">${escH(x.name)}<button type="button" onclick="${remove(x)}" aria-label="Remove ${escH(x.name)}">✕</button></span>`).join("");
function bvAudiencePickerHtml(row, i, key, label, options) {
  const chosen = row[key] || [], free = (options || []).filter((o) => !chosen.some((c) => c.id === o.id));
  const empty = !options ? "Your audiences are loading…" : !options.length ? "This ad account has no custom audiences yet" : free.length ? "Add an audience…" : "All your audiences are added";
  return `<div class="field"><label>${label}</label><select data-k="${key}" ${free.length ? "" : "disabled"} onchange="bvAddAudience(${i}, '${key}', this.value)"><option value="">${empty}</option>${free.map((o) => `<option value="${escH(o.id)}">${escH(o.name)}</option>`).join("")}</select>
    <div>${bvChips(chosen, (x) => `bvRemoveAudience(${i}, '${key}', '${escH(x.id)}')`)}</div></div>`;
}
function bvAddAudience(i, key, id) {
  const found = (CB?.audiences?.custom || []).find((a) => a.id === id); if (!found) return;
  const row = bvAdSetRows[i];
  row[key] = [...(row[key] || []).filter((a) => a.id !== id), { id: found.id, name: found.name }];
  // an audience cannot be both included and left out
  const other = key === "custom_audiences" ? "excluded_custom_audiences" : "custom_audiences";
  row[other] = (row[other] || []).filter((a) => a.id !== id);
  bvRenderAdSetRows();
}
function bvRemoveAudience(i, key, id) { const row = bvAdSetRows[i]; row[key] = (row[key] || []).filter((a) => a.id !== id); bvRenderAdSetRows(); }
function bvLanguagesHtml(row, i) {
  return `<div class="field"><label>Languages <span style="font-weight:400;color:var(--muted);">(leave empty for all languages)</span></label>
    <div style="position:relative;"><input data-k="lang" placeholder="Search a language (English, Yoruba, Hausa…)" oninput="bvTargetSearch(this, ${i}, 'locale')" autocomplete="off"><div class="bv-res"></div></div>
    <div>${bvChips(row.locales, (x) => `bvRemoveLocale(${i}, ${Number(x.key)})`)}</div></div>`;
}
function bvAddLocale(i, key, name) {
  const row = bvAdSetRows[i];
  row.locales = [...(row.locales || []).filter((l) => Number(l.key) !== Number(key)), { key: Number(key), name }];
  bvRenderAdSetRows();
}
function bvRemoveLocale(i, key) { const row = bvAdSetRows[i]; row.locales = (row.locales || []).filter((l) => Number(l.key) !== Number(key)); bvRenderAdSetRows(); }

// Search box (city / interest / language): results fill the list under the input without re-drawing the card.
const bvSearchTimers = new WeakMap();
function bvTargetSearch(input, i, kind) {
  clearTimeout(bvSearchTimers.get(input));
  const box = input.parentElement.querySelector(".bv-res");
  const q = input.value.trim();
  if (q.length < 2) { box.innerHTML = ""; return; }
  bvSearchTimers.set(input, setTimeout(async () => {
    if (!activeAccountId) { box.innerHTML = `<button type="button" disabled>Pick an ad account first</button>`; return; }
    box.innerHTML = `<button type="button" disabled>Searching…</button>`;
    const rw = bvAdSetRows[i], country = rw?.geo_type === "countries" ? bvCountriesOf(rw)[0] : "NG";
    const r = await amCall({ action: "targeting_search", ad_account_id: activeAccountId, kind, q, country });
    if (input.value.trim() !== q) return;
    if (!r?.ok) { box.innerHTML = `<button type="button" disabled>Couldn't search right now</button>`; return; }
    if (!r.results.length) { box.innerHTML = `<button type="button" disabled>No match</button>`; return; }
    box.innerHTML = r.results.map(x => kind === "region"
      ? `<button type="button" data-n="${escH(x.name)}" onclick="bvAddState(${i}, this.dataset.n)">${escH(x.name)}</button>`
      : kind === "locale"
      ? `<button type="button" data-k="${Number(x.key)}" data-n="${escH(x.name)}" onclick="bvAddLocale(${i}, this.dataset.k, this.dataset.n)">${escH(x.name)}</button>`
      : kind === "city"
      ? `<button type="button" data-k="${escH(x.key)}" data-n="${escH(x.name)}" data-r="${escH(x.region)}" onclick="bvAddCity(${i}, this.dataset.k, this.dataset.n, this.dataset.r)">${escH(x.name)}<small>${escH(x.region)}</small></button>`
      : `<button type="button" data-k="${escH(x.id)}" data-n="${escH(x.name)}" onclick="bvAddInterest(${i}, this.dataset.k, this.dataset.n)">${escH(x.name)}<small>${escH(x.path || "")}${x.size_lower ? ` · ${bvCompact(x.size_lower)}–${bvCompact(x.size_upper)} people` : ""}</small></button>`).join("");
  }, 350));
}

const bvCompact = n => n >= 1e9 ? (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B" : n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n);

function bvGeoAudienceHtml(row, i) {
  const chosen = bvStatesOf(row);
  const remaining = BV_NG_STATES.filter(s => !chosen.includes(s.value));
  const specific = row.geo_type === "states";
  const multi = row.geo_type === "countries";
  const pickedC = bvCountriesOf(row);
  const leftC = BV_COUNTRY_CODES.filter(c => !pickedC.includes(c)).map(c => ({ c, n: bvCountryName(c) })).sort((a, b) => a.n.localeCompare(b.n));
  const aud = bvAudienceOf(row);
  const customOnly = (row.interests || []).filter(x => !aud.interests.some(y => y.id === x.id && (row.presets || []).some(k => BV_PRESETS[k]?.interests.some(z => z.id === x.id))));
  return `
      <div class="field bv-geo" style="margin-top:8px;"><label>Location</label>
        <select onchange="bvSetGeoType(${i}, this.value)">
          <option value="nationwide" ${!specific ? "selected" : ""}>Nationwide (Nigeria)</option>
          <option value="states" ${specific ? "selected" : ""}>Specific states / cities (Nigeria)</option>
          <option value="countries" ${multi ? "selected" : ""}>Other countries / worldwide</option>
        </select>
        ${multi ? `
        <select style="margin-top:6px;" onchange="bvAddCountry(${i}, this.value)">
          <option value="">+ Add a country…</option>
          <option value="ALL">All countries (worldwide)</option>
          ${leftC.map(x => `<option value="${x.c}">${escH(x.n)}</option>`).join("")}
        </select>
        <div>${pickedC.length > 12 ? `<span class="bv-chip">${pickedC.length} countries<button type="button" onclick="bvAdSetRows[${i}].countries=['NG'];bvRenderAdSetRows()" aria-label="Reset">✕</button></span>` : pickedC.map(c => `<span class="bv-chip">${escH(bvCountryName(c))}<button type="button" onclick="bvRemoveCountry(${i}, '${c}')" aria-label="Remove">✕</button></span>`).join("")}</div>
        ${!pickedC.length ? `<div style="font-size:11.5px;color:var(--muted);margin-top:6px;">Nothing picked yet — this ad set will run in Nigeria until you add a country.</div>` : ""}
        ${pickedC.length === 1 ? `
        <div style="font-size:11.5px;color:var(--muted);margin-top:8px;">Optional: narrow ${escH(bvCountryName(pickedC[0]))} to states or cities.</div>
        <div style="position:relative;margin-top:6px;">
          <input placeholder="+ Add a state / region" oninput="bvTargetSearch(this, ${i}, 'region')" autocomplete="off">
          <div class="bv-res"></div>
        </div>
        <div style="position:relative;margin-top:6px;">
          <input placeholder="+ Add a city" oninput="bvTargetSearch(this, ${i}, 'city')" autocomplete="off">
          <div class="bv-res"></div>
        </div>
        <div>${chosen.map(v => `<span class="bv-chip">${escH(v)}<button type="button" onclick="bvRemoveState(${i}, '${escH(v)}')" aria-label="Remove">✕</button></span>`).join("")}${(row.cities || []).map(c => `<span class="bv-chip">📍 ${escH(c.name)}<button type="button" onclick="bvRemoveCity(${i}, '${escH(c.key)}')" aria-label="Remove">✕</button></span>`).join("")}</div>
        ${(row.cities || []).length ? `<div style="margin-top:8px;display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text2);">City radius
          <select style="width:auto;" onchange="bvUpdateAdSetRow(${i}, 'city_radius', this.value)">${[10, 17, 25, 40, 80].map(k => `<option value="${k}" ${Number(row.city_radius || 17) === k ? "selected" : ""}>${k} km</option>`).join("")}</select></div>` : ""}` : pickedC.length > 1 ? `<div style="font-size:11.5px;color:var(--muted);margin-top:6px;">States and cities can be chosen when only one country is picked.</div>` : ""}` : ""}
        ${specific ? `
        <select style="margin-top:6px;" onchange="bvAddState(${i}, this.value)">
          <option value="">+ Add a state…</option>
          ${remaining.map(s => `<option value="${escH(s.value)}">${escH(s.label)}</option>`).join("")}
        </select>
        <div style="position:relative;margin-top:6px;">
          <input placeholder="+ Add a city (Ibadan, Port Harcourt…)" oninput="bvTargetSearch(this, ${i}, 'city')" autocomplete="off">
          <div class="bv-res"></div>
        </div>
        <div>${chosen.map(v => `<span class="bv-chip">${escH(bvStateLabel(v))}<button type="button" onclick="bvRemoveState(${i}, '${escH(v)}')" aria-label="Remove">✕</button></span>`).join("")}${(row.cities || []).map(c => `<span class="bv-chip">📍 ${escH(c.name)}<button type="button" onclick="bvRemoveCity(${i}, '${escH(c.key)}')" aria-label="Remove">✕</button></span>`).join("")}</div>
        ${(row.cities || []).length ? `<div style="margin-top:8px;display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text2);">City radius
          <select style="width:auto;" onchange="bvUpdateAdSetRow(${i}, 'city_radius', this.value)">${[10, 17, 25, 40, 80].map(k => `<option value="${k}" ${Number(row.city_radius || 17) === k ? "selected" : ""}>${k} km</option>`).join("")}</select></div>` : ""}
        ${!chosen.length && !(row.cities || []).length ? `<div style="font-size:11.5px;color:var(--muted);margin-top:6px;">Nothing picked yet — this ad set will run nationwide until you add a state or city.</div>` : ""}` : ""}
      </div>

      <div class="field bv-aud" style="margin-top:10px;"><label>Who should see it <span style="font-weight:400;color:var(--muted);">(tap one or more — leave empty for everyone)</span></label>
        <div style="margin-top:4px;">${Object.entries(BV_PRESETS).map(([k, p]) => `<button type="button" class="bv-preset ${(row.presets || []).includes(k) ? "on" : ""}" onclick="bvTogglePreset(${i}, '${k}')">${p.icon} ${p.label}</button>`).join("")}</div>
        <div style="position:relative;margin-top:2px;">
          <input placeholder="+ Search another interest (e.g. Fashion, Real estate…)" oninput="bvTargetSearch(this, ${i}, 'interest')" autocomplete="off">
          <div class="bv-res"></div>
        </div>
        <div>${customOnly.map(x => `<span class="bv-chip">${escH(x.name)}<button type="button" onclick="bvRemoveInterest(${i}, '${escH(x.id)}')" aria-label="Remove">✕</button></span>`).join("")}</div>
      </div>
      <label style="display:flex;align-items:flex-start;gap:7px;margin-top:10px;font-size:12px;font-weight:400;cursor:${bvAudienceCount(row) ? "default" : "pointer"};${bvAudienceCount(row) ? "opacity:.75;" : ""}">
        <input type="checkbox" style="margin-top:2px;" ${row.advantage_audience !== false && !bvAudienceCount(row) ? "checked" : ""} ${bvAudienceCount(row) ? "disabled" : ""} onchange="bvToggleAdSetAdvantage(${i}, this.checked)">
        <span>Let Meta expand this audience automatically (Advantage+)${bvAudienceCount(row) ? `<br><span style="color:var(--muted);">Off while an audience is chosen, so Meta shows the ad only to those people.</span>` : ""}</span>
      </label>
      `;
}

// Live potential reach (Meta's own delivery estimate for exactly this targeting).
const bvReachCache = new Map();
let bvReachTimer = null;
function bvReachPayload(row, baseline = false) {
  const isWa = bcIsWa();
  const inC = row.geo_type === "countries", a = bvAudienceOf(row), specific = (row.geo_type === "states" || (inC && bvCountriesOf(row).length === 1)) && !baseline;
  return {
    countries: inC ? (bvCountriesOf(row).length ? bvCountriesOf(row) : ["NG"]) : ["NG"],
    states: specific ? bvStatesOf(row) : [],
    cities: specific ? (row.cities || []).map(c => ({ key: c.key, radius: Number(row.city_radius) || 17 })) : [],
    age_min: baseline || bcLimited() ? 18 : (Number(row.age_min) || 18), age_max: baseline || bcLimited() ? 65 : (Number(row.age_max) || 65), gender: baseline || bcLimited() ? "all" : (row.gender || "all"),
    interests: baseline || bcLimited() ? [] : a.interests, behaviors: baseline || bcLimited() ? [] : a.behaviors,
    custom_audiences: baseline ? [] : row.custom_audiences || [], excluded_custom_audiences: baseline ? [] : row.excluded_custom_audiences || [],
    locales: baseline ? [] : (row.locales || []).map((l) => l.key),
    placements: bvEffectivePlacements(row, isWa), devices: row.device_platforms?.length ? row.device_platforms : ["mobile"],
    optimization_goal: isWa ? "CONVERSATIONS" : (row.optimization_goal || "OFFSITE_CONVERSIONS"),
  };
}
function bvReachText(r, base, where = "Nigeria") {
  if (!r) return `<span style="color:var(--muted);"><span class="spin"></span> Updating potential reach…</span>`;
  if (!r.ok) return `<span style="color:var(--muted);">Potential reach isn't available right now.</span>`;
  if (!r.ready || r.lower == null) return `<span style="color:var(--muted);">Meta is still calculating — change a setting or wait a moment.</span>`;
  const mid = (r.lower + r.upper) / 2, bmid = base?.ok && base.lower != null ? (base.lower + base.upper) / 2 : null;
  const share = bmid ? Math.min(100, Math.round(mid / bmid * 100)) : null;
  return `Potential reach: <b>${bvCompact(r.lower)}–${bvCompact(r.upper)} people</b>${share != null && share < 100 ? ` · about ${share}% of everyone in ${where} on these placements` : ""}<small>Meta's estimate for this ad set's age, gender, places, audience and placements. It changes as you change them — not a promise of results.</small>`;
}
function bvReachHtml(row) {
  if (!activeAccountId) return "";
  const cs = row.geo_type === "countries" ? bvCountriesOf(row) : [], where = cs.length === 1 ? bvCountryName(cs[0]) : cs.length > 1 ? "these countries" : "Nigeria";
  return bvReachText(bvReachCache.get(JSON.stringify(bvReachPayload(row))), bvReachCache.get(JSON.stringify(bvReachPayload(row, true))), where);
}
function bvScheduleReach() { clearTimeout(bvReachTimer); bvReachTimer = setTimeout(bvRunReach, 500); }
async function bvRunReach() {
  if (!activeAccountId) return;
  const paint = () => document.querySelectorAll(".bv-reach").forEach(el => {
    const rw = bvAdSetRows.find(x => x.uid === el.dataset.uid);
    if (rw) el.innerHTML = bvReachHtml(rw);
  });
  paint();
  const todo = new Map();
  for (const row of bvAdSetRows) for (const base of [false, true]) { const p = bvReachPayload(row, base); const k = JSON.stringify(p); if (!bvReachCache.has(k)) todo.set(k, p); }
  await Promise.all([...todo].map(async ([k, p]) => {
    const r = await amCall({ action: "reach_estimate", ad_account_id: activeAccountId, ...p });
    bvReachCache.set(k, r?.ok ? r : { ok: false });
    paint();
  }));
}

// Only a Sales ad to a website lets you choose what Meta optimises for. Every other goal / destination has one
// correct setting that Meta (and the launch code) fixes, so say that instead of showing a dropdown that is ignored.
function bvFixedOptimizationLabel(isWhatsappDest) {
  const dest = bcDest(), obj = CB?.objective;
  if (isWhatsappDest) return "Conversations (fixed for WhatsApp ads)";
  if (dest === "form") return "Lead form submissions (fixed for instant forms)";
  if (dest === "messenger" || dest === "instagram") return "Conversations (fixed for chat ads)";
  if (obj === "OUTCOME_TRAFFIC") return "Link clicks (fixed for Traffic)";
  if (obj === "OUTCOME_ENGAGEMENT") return "Post engagement (fixed for Engagement)";
  if (obj === "OUTCOME_AWARENESS") return "Reach (fixed for Awareness)";
  if (obj === "OUTCOME_LEADS") return "Conversions (fixed for Leads)";
  return "";
}
