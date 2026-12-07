// TikTok campaign builder, part 5d: step 4, Review (a short summary, and whether to start it switched off).
(function () {
  const T = window.TTB, esc = T.esc;
  T.steps = T.steps || [];
  T.steps[3] = {
    html() {
      const D = T.D, shared = D.budgetLevel === "campaign", cta = (a) => (T.CTAS.find((c) => c[0] === a.cta) || [])[1];
      const row = (k, v, to, g, a) => `<div class="ttb-sum"><span>${esc(k)}</span><b>${esc(v)}</b><button type="button" class="ttb-link" data-go="${to}" data-gi="${g}" data-ai="${a}">Edit</button></div>`;
      const country = (g) => (T.COUNTRIES.find((c) => c[0] === g.country) || [])[1] || g.country;
      const age = (g) => (T.AGES.find((x) => x[0] === g.age) || [])[1] + (g.gender ? " · " + (T.GENDERS.find((x) => x[0] === g.gender) || [])[1] : "");
      const rows = row("Campaign", `${T.campaignName()} · ${T.goalName()} · Website${shared ? ` · ${T.money(D.budget)} / day` : ""}`, 0, 0, 0)
        + D.groups.map((g, gi) => row("Ad group", `${T.groupName(g)} · ${shared ? "" : T.money(g.gbudget) + " / day · "}${country(g)} · ${age(g)}`, 1, gi, 0)
          + g.ads.map((a, ai) => row("Ad", `${T.adName(g, a)} · 1 video · ${cta(a)}`, 2, gi, ai)).join("")).join("");
      const live = T.card("When it starts",
        T.field("Start time (optional)", `<input type="datetime-local" data-set="startAt" value="${esc(D.startAt)}"${D.paused ? " disabled" : ""}>`, D.paused ? "A switched-off campaign never starts by itself." : D.startAt ? "Scheduled: it spends nothing until this time." : "Leave empty to start as soon as TikTok has reviewed the ads.")
        + `<label class="ttb-check"><input type="checkbox" data-chk="paused"${D.paused ? " checked" : ""}> Create it switched off (a draft)</label><small class="ttb-note">${D.paused ? "Nothing spends until you switch it on in Ads Manager." : "Leave this off to launch."}</small>`);
      return T.card("Review", rows) + live + (D.error ? T.warn(esc(D.error)) : "");
    },
    problem() { const D = T.D; return D.startAt && !D.paused && !(new Date(D.startAt).getTime() > Date.now() + 15 * 60000) ? "The start time must be at least 15 minutes from now." : ""; },
  };
})();
