// TikTok campaign builder, part 4 of 7: the small building blocks the steps share (cards, fields, option tiles). Plain HTML strings.
// Inputs carry data-set="key" (typing: saved, no redraw) or data-pick="key" (a choice: saved, form redrawn). tt-40-shell.js listens for both.
(function () {
  const T = window.TTB, esc = T.esc;
  T.card = (title, body, note) => `<section class="ttb-card"><h3>${esc(title)}</h3>${note ? `<p class="ttb-note">${note}</p>` : ""}${body}</section>`;
  T.field = (label, input, hint) => `<label class="ttb-f"><span>${esc(label)}</span>${input}${hint ? `<small>${hint}</small>` : ""}</label>`;
  T.input = (key, o = {}) => `<input data-set="${key}" value="${esc(T.get(key))}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}${o.mode ? ` inputmode="${o.mode}"` : ""}${o.max ? ` maxlength="${o.max}"` : ""}${o.type ? ` type="${o.type}"` : ""} autocomplete="off">`;
  T.select = (key, rows, o = {}) => `<select data-pick="${key}"${o.empty ? " disabled" : ""}>${rows.length ? rows.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(T.get(key)) ? " selected" : ""}>${esc(l)}</option>`).join("") : `<option value="">${esc(o.empty || "None")}</option>`}</select>`;
  // a row of tiles, one chosen. rows: [value, title, note, disabled?]
  T.tiles = (key, rows, cls = "") => `<div class="ttb-tiles ${cls}">${rows.map(([v, t, n, off]) => `<button type="button" class="ttb-tile${String(T.get(key)) === String(v) ? " on" : ""}"${off ? " disabled" : ` data-pick="${key}" data-v="${esc(v)}"`}><b>${esc(t)}</b>${n ? `<small>${esc(n)}</small>` : ""}${off ? "<em>Soon</em>" : ""}</button>`).join("")}</div>`;
  T.warn = (html) => `<p class="ttb-warn">${html}</p>`;
})();
