// TikTok campaign builder, part 4b: the tree under the steps, like Meta's builder, and how to duplicate. Ad groups with their ads under them.
// Three ways to duplicate, all visible: the Duplicate button above the form (acts on what you are editing), the ⧉ and ⋯ buttons on every row
// (⋯ opens Duplicate, Duplicate several, Rename, Add an ad, Delete). A copy appears directly under the original, with its ads.
(function () {
  const T = window.TTB, esc = T.esc;
  const key = (k, gi, ai) => `${k}:${gi}:${ai}`;
  const menuItems = (k, gi, ai, canDel) => [["Duplicate", "dup"], ["Duplicate several…", "many"], ["Rename", "ren"], ...(k === "g" ? [["Add an ad", "addad"]] : []), ...(canDel ? [["Delete", "del"]] : [])]
    .map(([l, a]) => `<button type="button" role="menuitem" class="${a === "del" ? "danger" : ""}" data-m="${a}:${key(k, gi, ai)}">${l}</button>`).join("");
  const row = (k, gi, ai, name, on, canDel) => { const id = key(k, gi, ai), open = T.D.menu === id;
    return `<div class="ttb-tr ${k}${on ? " on" : ""}${open ? " open" : ""}"><button type="button" class="ttb-trn" data-open="${id}">${esc(name)}</button>
    <span class="ttb-tra"><button type="button" data-m="dup:${id}" title="Duplicate" aria-label="Duplicate ${esc(name)}">⧉</button><button type="button" data-menu="${id}" title="More" aria-label="More for ${esc(name)}">⋯</button></span>
    ${open ? `<div class="ttb-menu" role="menu">${menuItems(k, gi, ai, canDel)}</div>` : ""}</div>`; };
  T.treeHtml = function () {
    const D = T.D; if (D.step !== 1 && D.step !== 2) return "";
    return `<div class="ttb-tree"><small>Your campaign</small>${D.groups.map((g, gi) => row("g", gi, 0, T.groupName(g), D.step === 1 && gi === D.gi, D.groups.length > 1)
      + g.ads.map((a, ai) => row("a", gi, ai, T.adName(g, a), D.step === 2 && gi === D.gi && ai === D.ai, g.ads.length > 1)).join("")
      + `<button type="button" class="ttb-add" data-m="addad:g:${gi}:0">+ Add an ad</button>`).join("")}<button type="button" class="ttb-add" data-m="addgrp:g:0:0">+ Add an ad group</button></div>`;
  };
  // the bar above the form: what you are editing, and the buttons to copy it
  T.barHtml = function () {
    const D = T.D; if (D.step !== 1 && D.step !== 2) return "";
    const g = T.G(), isAd = D.step === 2, k = isAd ? "a" : "g", id = key(k, D.gi, isAd ? D.ai : 0), can = isAd ? g.ads.length > 1 : D.groups.length > 1;
    const sub = isAd ? ` in ${esc(T.groupName(g))}` : ` · ${g.ads.length} ad${g.ads.length === 1 ? "" : "s"} (copied with it)`;
    return `<div class="ttb-bar"><span>Editing <b>${esc(isAd ? T.adName(g, T.A()) : T.groupName(g))}</b>${sub}</span><span class="sp"></span>
      <button type="button" class="ttb-btn sm" data-m="dup:${id}">⧉ Duplicate</button><button type="button" class="ttb-btn sm" data-m="many:${id}">Duplicate several…</button>${can ? `<button type="button" class="ttb-btn sm danger" data-m="del:${id}">Delete</button>` : ""}</div>`;
  };
  const clone = (a) => ({ ...a, id: T.newAd().id });
  const R = (T.rail = {
    open(k, gi, ai) { const D = T.D; D.gi = gi; D.ai = ai; D.step = k === "g" ? 1 : 2; D.seen = Math.max(D.seen, D.step); D.error = ""; D.menu = null; },
    // n copies, each directly under the one before: "Ad 1", "Ad 1 copy", "Ad 1 copy 2"...
    dup(k, gi, ai, n = 1) {
      const D = T.D, g = D.groups[gi];
      for (let i = 1; i <= n; i++) {
        if (k === "a") { const src = g.ads[ai], copy = clone(src); copy.aname = T.copyName(T.adName(g, src), g.ads.map((x) => T.adName(g, x))); g.ads.splice(ai + i, 0, copy); }
        else { const copy = { ...g, id: T.newGroup().id, ads: g.ads.map(clone) }; copy.gname = T.copyName(T.groupName(g), D.groups.map(T.groupName)); D.groups.splice(gi + i, 0, copy); }
      }
      k === "a" ? R.open("a", gi, ai + n) : R.open("g", gi + n, 0);
    },
    del(k, gi, ai) {
      const D = T.D;
      if (k === "a") { const g = D.groups[gi]; if (g.ads.length < 2) return; g.ads.splice(ai, 1); R.open("a", gi, Math.max(0, ai - 1)); return; }
      if (D.groups.length < 2) return; D.groups.splice(gi, 1); R.open("g", Math.max(0, gi - 1), 0);
    },
    addAd(gi) { const g = T.D.groups[gi], a = T.newAd({ identity: g.ads[0].identity, url: g.ads[0].url, cta: g.ads[0].cta }); T.fillFromProduct(a); g.ads.push(a); R.open("a", gi, g.ads.length - 1); },
    addGroup() { const D = T.D, g = T.newGroup({ pixel: D.groups[D.gi].pixel }); g.ads[0].identity = T.A().identity; T.fillFromProduct(g.ads[0]); D.groups.push(g); R.open("g", D.groups.length - 1, 0); },
  });
  // "Duplicate several…": a small window asking how many copies
  T.manyHtml = (k, gi, ai) => { const g = T.D.groups[gi], name = k === "a" ? T.adName(g, g.ads[ai]) : T.groupName(g);
    return `<div class="ttb-lib" id="ttbMany"><div class="ttb-many"><b>Duplicate "${esc(name)}"</b><p>${k === "g" ? "Each copy brings its ads." : "Each copy sits under the original."} Change the copies afterwards, for example the video or the audience.</p>
      <label class="ttb-f"><span>How many copies?</span><input type="number" min="1" max="10" value="2" id="ttbManyN"></label>
      <div class="ttb-manyb"><button type="button" class="ttb-btn" data-manyx>Cancel</button><button type="button" class="ttb-btn pri" data-manygo="${key(k, gi, ai)}">Duplicate</button></div></div></div>`; };
  // one place that runs a menu or bar action; the shell redraws afterwards
  T.railAct = function (act, id) {
    const [k, gi, ai] = id.split(":"), g = +gi, a = +ai;
    if (act === "dup") R.dup(k, g, a); else if (act === "del") { if (!confirm("Delete this " + (k === "g" ? "ad group and its ads" : "ad") + "?")) return false; R.del(k, g, a); }
    else if (act === "addad") R.addAd(g); else if (act === "addgrp") R.addGroup();
    else if (act === "ren") { R.open(k, g, a); T.D.focusName = true; }
    else if (act === "many") { T.D.menu = null; const w = document.querySelector("#ttbOverlay .ttb-win"); if (w) { document.getElementById("ttbMany")?.remove(); w.insertAdjacentHTML("beforeend", T.manyHtml(k, g, a)); } return "stay"; }
    return true;
  };
})();
