// TikTok campaign builder, part 2 of 7: what the person's TikTok connection holds (ad accounts, pixels, the TikTok accounts ads run as).
// Read from platform_connections through the shared helper in 60-platforms.js, so nothing new is asked of TikTok while the builder is open.
(function () {
  const T = window.TTB;
  T.rows = []; // one per TikTok ad account: { c: connection, a: account, profiles, pixel, profile }
  T.load = async function () {
    const all = typeof window.bvPlatData === "function" ? await window.bvPlatData() : [];
    T.rows = all.filter((r) => r.plat === "tt");
    const D = T.D;
    if (!T.rows.find((r) => r.a.id === D.acct)) D.acct = (T.rows.find((r) => r.configured) || T.rows[0] || { a: { id: "" } }).a.id;
    T.fixAccount();
    return T.rows;
  };
  T.row = () => T.rows.find((r) => r.a.id === T.D.acct) || null;
  T.pixels = () => (T.row() ? T.row().a.pixels || [] : []);
  T.profiles = () => (T.row() ? T.row().profiles || [] : []);
  T.currency = () => (T.row() && T.row().a.currency) || "";
  // when the ad account changes its pixel and TikTok account must belong to it
  T.fixAccount = function () {
    const r = T.row(), D = T.D; if (!r) return;
    if (!T.pixels().find((p) => p.id === D.pixel)) D.pixel = (r.pixel && r.pixel.id) || (T.pixels()[0] || {}).id || "";
    if (!T.profiles().find((p) => p.id === D.identity)) D.identity = (r.profile && r.profile.id) || (T.profiles()[0] || {}).id || "";
  };
  T.money = (n) => (T.currency() ? T.currency() + " " : "") + Number(String(n).replace(/,/g, "") || 0).toLocaleString("en-US");
})();
