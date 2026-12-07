// Multi-platform builder, part 3: the small building blocks the steps share (cards, fields, tiles, logos). Plain HTML strings.
// Inputs carry data-set="key" (typing: saved, no redraw) or data-pick="key" (a choice: saved, form redrawn). mp-40-shell.js listens for both.
(function () {
  const M = window.MPB, esc = M.esc;
  M.logo = (k, px = 24) => (typeof window.bvLogo === "function" ? window.bvLogo({ m: "meta", t: "tt", s: "snap" }[k], px) : esc(k.toUpperCase()));
  M.card = (title, body, note) => `<section class="ttb-card"><h3>${esc(title)}</h3>${note ? `<p class="ttb-note">${note}</p>` : ""}${body}</section>`;
  M.field = (label, input, hint) => `<label class="ttb-f"><span>${esc(label)}</span>${input}${hint ? `<small>${hint}</small>` : ""}</label>`;
  M.input = (key, o = {}) => `<input data-set="${key}" value="${esc(M.get(key))}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}${o.mode ? ` inputmode="${o.mode}"` : ""}${o.max ? ` maxlength="${o.max}"` : ""}${o.type ? ` type="${o.type}"` : ""}${o.off ? " disabled" : ""} autocomplete="off">`;
  M.select = (key, rows, o = {}) => `<select data-pick="${key}"${!rows.length ? " disabled" : ""}>${rows.length ? rows.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(M.get(key)) ? " selected" : ""}>${esc(l)}</option>`).join("") : `<option value="">${esc(o.empty || "None")}</option>`}</select>`;
  // a row of tiles, one chosen. rows: [value, title, note, disabled?]
  M.tiles = (key, rows, cls = "") => `<div class="ttb-tiles ${cls}">${rows.map(([v, t, n, off]) => `<button type="button" class="ttb-tile${String(M.get(key)) === String(v) ? " on" : ""}"${off ? " disabled" : ` data-pick="${key}" data-v="${esc(v)}"`}><b>${esc(t)}</b>${n ? `<small>${esc(n)}</small>` : ""}</button>`).join("")}</div>`;
  M.area = (key, o = {}) => `<textarea data-set="${key}" rows="${o.rows || 4}"${o.max ? ` maxlength="${o.max}"` : ""}${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}>${esc(M.get(key))}</textarea>`;
  // a live "12 / 100" counter beside a label; the shell updates it as the person types
  M.cnt = (key, max) => `<span class="mp-cnt" data-cnt="${key}" data-max="${max}">${String(M.get(key) || "").length} / ${max}</span>`;
  M.warn = (html) => `<p class="ttb-warn">${html}</p>`;
  M.acc = (title, body, open) => `<details class="mp-acc"${open ? " open" : ""}><summary>${esc(title)}</summary><div>${body}</div></details>`;
})();
