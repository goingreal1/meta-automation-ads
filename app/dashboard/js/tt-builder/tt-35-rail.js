// TikTok campaign builder, part 4b: the tree under the steps, like Meta's builder. Ad groups with their ads under them. A duplicate appears
// directly under the original (with its ads), so "Ad group copy" sits right below "Ad group". Click a row to edit it.
(function () {
  const T = window.TTB, esc = T.esc;
  const row = (kind, gi, ai, name, on, canDel) => `<div class="ttb-tr ${kind}${on ? " on" : ""}"><button type="button" class="ttb-trn" data-open="${kind}:${gi}:${ai}">${esc(name)}</button>
    <span class="ttb-tra"><button type="button" data-dup="${kind}:${gi}:${ai}" title="Duplicate" aria-label="Duplicate ${esc(name)}">⧉</button>${canDel ? `<button type="button" data-del="${kind}:${gi}:${ai}" title="Delete" aria-label="Delete ${esc(name)}">✕</button>` : ""}</span></div>`;
  T.treeHtml = function () {
    const D = T.D; if (D.step !== 1 && D.step !== 2) return "";
    return `<div class="ttb-tree"><small>Your campaign</small>${D.groups.map((g, gi) => row("g", gi, 0, T.groupName(g), D.step === 1 && gi === D.gi, D.groups.length > 1)
      + g.ads.map((a, ai) => row("a", gi, ai, T.adName(g, a), D.step === 2 && gi === D.gi && ai === D.ai, g.ads.length > 1)).join("")
      + `<button type="button" class="ttb-add" data-addad="${gi}">+ Add an ad</button>`).join("")}<button type="button" class="ttb-add" data-addgrp="1">+ Add an ad group</button></div>`;
  };
  const clone = (a) => ({ ...a, id: T.newAd().id });
  T.rail = {
    open(kind, gi, ai) { const D = T.D; D.gi = gi; D.ai = ai; D.step = kind === "g" ? 1 : 2; D.seen = Math.max(D.seen, D.step); D.error = ""; },
    dup(kind, gi, ai) {
      const D = T.D, g = D.groups[gi];
      if (kind === "a") { const src = g.ads[ai], copy = clone(src); copy.aname = T.copyName(T.adName(g, src), g.ads.map((x) => T.adName(g, x))); g.ads.splice(ai + 1, 0, copy); this.open("a", gi, ai + 1); return; }
      const copy = { ...g, id: T.newGroup().id, ads: g.ads.map(clone) };
      copy.gname = T.copyName(T.groupName(g), D.groups.map(T.groupName));
      D.groups.splice(gi + 1, 0, copy); this.open("g", gi + 1, 0);
    },
    del(kind, gi, ai) {
      const D = T.D;
      if (kind === "a") { const g = D.groups[gi]; if (g.ads.length < 2) return; g.ads.splice(ai, 1); this.open("a", gi, Math.max(0, ai - 1)); return; }
      if (D.groups.length < 2) return; D.groups.splice(gi, 1); this.open("g", Math.max(0, gi - 1), 0);
    },
    addAd(gi) { const g = T.D.groups[gi], a = T.newAd({ identity: g.ads[0].identity, url: g.ads[0].url, cta: g.ads[0].cta }); T.fillFromProduct(a); g.ads.push(a); this.open("a", gi, g.ads.length - 1); },
    addGroup() { const D = T.D, g = T.newGroup({ pixel: D.groups[D.gi].pixel }); g.ads[0].identity = T.A().identity; T.fillFromProduct(g.ads[0]); D.groups.push(g); this.open("g", D.groups.length - 1, 0); },
  };
})();
