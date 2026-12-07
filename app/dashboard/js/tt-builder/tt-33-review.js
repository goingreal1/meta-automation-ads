// TikTok campaign builder, part 5d: step 4, Review (a short summary, and whether to start it switched off).
(function () {
  const T = window.TTB, esc = T.esc;
  T.steps = T.steps || [];
  T.steps[3] = {
    html() {
      const D = T.D, cty = (T.COUNTRIES.find((c) => c[0] === D.country) || [])[1] || D.country, age = (T.AGES.find((a) => a[0] === D.age) || [])[1] || "";
      const row = (k, v, to) => `<div class="ttb-sum"><span>${esc(k)}</span><b>${esc(v)}</b><button type="button" class="ttb-link" data-go="${to}">Edit</button></div>`;
      const sum = T.card("Review",
        row("Campaign", `${T.goalName()} · ${(D.dest === "website" ? "Website" : D.dest)}`, 0)
        + row("Ad group", `${T.money(D.budget)} / day · ${cty} · ${age}${D.gender ? " · " + (T.GENDERS.find((g) => g[0] === D.gender) || [])[1] : ""}`, 1)
        + row("Ad", `1 video · ${(T.CTAS.find((c) => c[0] === D.cta) || [])[1]}`, 2));
      const live = T.card("When it starts",
        `<label class="ttb-check"><input type="checkbox" data-chk="paused"${D.paused ? " checked" : ""}> Create it switched off</label><small class="ttb-note">${D.paused ? "Nothing spends until you switch it on in Ads Manager." : "It starts spending as soon as TikTok has reviewed the ad."}</small>`);
      return sum + live + (D.error ? T.warn(esc(D.error)) : "");
    },
    problem() { return ""; },
  };
})();
