// Multi-platform builder, part 7: the launch. Videos from this computer go to Revora's storage once (every platform fetches them from there).
// Then each ticked platform is launched on its own through its plug-in; one failing never stops the others, and "Try again" repeats only the failed ones.
(function () {
  const M = window.MPB;
  const GROUPS = [[18, 24, "AGE_18_24"], [25, 34, "AGE_25_34"], [35, 44, "AGE_35_44"], [45, 54, "AGE_45_54"], [55, 100, "AGE_55_100"]];
  M.ageGroups = (from, to) => GROUPS.filter(([a, b]) => b >= Number(from) && a <= Number(to)).map((g) => g[2]);
  // the start choices as the two fields every platform route understands
  M.timing = (D) => (D.startMode === "off" ? { paused: true } : D.startMode === "schedule" ? { paused: false, start_time: new Date(D.startAt).toISOString() } : { paused: false });
  const busy = (on, text) => { M.D.busy = on; if (text !== undefined) M.D.error = text; const f = document.querySelector("#mpbOverlay .ttb-ft"); if (f) f.outerHTML = M.footHtml(); };

  // one entry per ad, in the same order as D.vids; a file used by a duplicated ad is uploaded once
  async function mediaFor(D) {
    const out = [], sent = new Map();
    for (const v of D.vids) {
      if (!v.libUrl && !v.uploaded) { if (!sent.has(v.file)) sent.set(v.file, await window.rvUpload(supabaseClient, "ad-fit", v.file)); v.uploaded = sent.get(v.file); }
      out.push({ id: v.id, url: v.libUrl || v.uploaded, local: v.fileUrl, name: v.fileName, size: v.file ? v.file.size : 0 });
    }
    return out;
  }
  M.launch = async function (only) {
    const D = M.D; if (D.busy) return;
    const list = only || M.picked(); if (!list.length) return;
    busy(true, "");
    try {
      const media = await mediaFor(D), results = (D.done || []).filter((r) => only && !only.includes(r.k));
      const run = await Promise.all(list.map(async (k) => {
        try { const r = await M.P[k].launch(D, media); return { k, ok: true, status: r.status }; }
        catch (e) { return { k, ok: false, error: String((e && e.message) || "Something went wrong.") }; }
      }));
      D.done = M.ORDER.map((k) => run.find((r) => r.k === k) || results.find((r) => r.k === k)).filter(Boolean);
      if (D.done.every((r) => r.ok)) M.clearDraft();
      D.busy = false; M.draw();
    } catch (e) { busy(false, String((e && e.message) || "Could not upload the video. Try again.")); }
  };
  M.retry = function () { const bad = (M.D.done || []).filter((r) => !r.ok).map((r) => r.k); M.D.done = M.D.done.filter((r) => r.ok); if (bad.length) { M.D.error = ""; M.launch(bad); } };
})();
