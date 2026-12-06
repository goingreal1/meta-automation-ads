/* Revora Ads Manager: the home page people see when they open ads-manager.revoracrm.app without being signed in.
   Photos are in /images/ads-manager/. "Log in" and "Get started" go to the normal Revora login page on this same address and come back here. */
(function () {
  const AM = window.AM, IMG = "/images/ads-manager/";
  let tabIdx = 0;
  const CH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>';
  const ARW = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const CIC = { a: '<circle cx="32" cy="26" r="10" fill="#2dd4d4"/><path d="M14 52c4-14 32-14 36 0z" fill="#2dd4d4"/>', b: '<circle cx="28" cy="28" r="14" fill="none" stroke="#2dd4d4" stroke-width="6"/><path d="M38 38l16 16" stroke="#fff" stroke-width="7" stroke-linecap="round"/>', c: '<path d="M18 12l30 24-12 3 8 14-7 3-8-14-9 8z" fill="#fff"/><rect x="38" y="10" width="14" height="14" fill="#2dd4d4"/>', d: '<path d="M20 12h22l8 8v32H20z" fill="#fff"/><path d="M42 12v8h8" fill="#2dd4d4"/>' };
  const ci = (k) => `<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">${CIC[k]}</svg>`;

  // Small drawings for the "Discover what is inside" section (real screenshots replace these later).
  function art(k, c1, c2) {
    const id = "g" + k + c1.slice(1);
    const bg = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="400" height="500" fill="url(#${id})"/>`;
    const sc = {
      seller: '<ellipse cx="200" cy="470" rx="190" ry="40" fill="rgba(0,0,0,.14)"/><rect x="90" y="300" width="220" height="200" rx="40" fill="#1b2a4a"/><circle cx="200" cy="215" r="62" fill="#7a4a2b"/><path d="M135 205c4-52 34-70 70-70s64 22 66 70c-26-24-52-30-70-30s-42 8-66 30z" fill="#1a1109"/>',
      parcel: '<rect x="70" y="250" width="170" height="130" fill="#d9a066"/><rect x="70" y="250" width="170" height="26" fill="#c4894c"/><rect x="200" y="140" width="150" height="120" fill="#e8b97c"/><rect x="200" y="140" width="150" height="24" fill="#d4a062"/><circle cx="110" cy="96" r="26" fill="#fff" opacity=".9"/><path d="M98 96l9 9 15-18" stroke="#12a05c" stroke-width="6" fill="none" stroke-linecap="round"/>',
      wig: '<ellipse cx="200" cy="470" rx="140" ry="22" fill="rgba(0,0,0,.14)"/><rect x="188" y="330" width="24" height="130" fill="#d9c7b0"/><ellipse cx="200" cy="290" rx="56" ry="70" fill="#e9d6bf"/><path d="M130 280c-10-90 40-140 70-140s84 50 70 140c-12-52-34-78-70-78s-58 26-70 78z" fill="#2a1710"/>',
      phone: '<rect x="105" y="60" width="190" height="380" rx="28" fill="#0b1630"/><rect x="115" y="72" width="170" height="356" rx="20" fill="#fff"/><circle cx="136" cy="98" r="10" fill="#1877f2"/><rect x="154" y="92" width="70" height="8" rx="4" fill="#cfd6e2"/><rect x="115" y="116" width="170" height="170" fill="#f6b26b"/><rect x="130" y="300" width="100" height="9" rx="4" fill="#cfd6e2"/><rect x="130" y="350" width="100" height="32" rx="16" fill="#1877f2"/>',
      shop: '<rect x="30" y="120" width="340" height="12" fill="#8a5a33"/><rect x="30" y="260" width="340" height="12" fill="#8a5a33"/><rect x="30" y="400" width="340" height="12" fill="#8a5a33"/><circle cx="90" cy="86" r="30" fill="#c0392b"/><rect x="170" y="62" width="50" height="58" rx="8" fill="#e8eef8"/><circle cx="300" cy="90" r="28" fill="#f2c800"/><rect x="60" y="205" width="64" height="55" rx="8" fill="#12a05c"/><circle cx="210" cy="228" r="32" fill="#1877f2"/><rect x="280" y="200" width="60" height="60" rx="8" fill="#e65a8d"/>',
      chart: '<rect x="50" y="90" width="300" height="320" rx="20" fill="#fff"/><rect x="74" y="116" width="120" height="12" rx="6" fill="#cfd6e2"/><rect x="74" y="140" width="80" height="26" rx="6" fill="#0b1630"/><polyline points="74,350 130,310 186,326 242,270 298,236 330,200" fill="none" stroke="#1877f2" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><rect x="74" y="370" width="256" height="2" fill="#e6eaf0"/>',
    };
    return `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true">${bg}${sc[k]}</svg>`;
  }
  const TABS = [
    ["Campaigns", "See every campaign, ad set and ad in one table", "Meta and Snapchat in the same table. Pause or turn on anything with one switch.", "chart", "#16233f", "#1877f2"],
    ["Accounts", "Every ad account, its billing and defaults", "See what is missing before an ad is rejected, in plain words.", "shop", "#3a2a07", "#f2c800"],
    ["Datasets & pixels", "Know your tracking works", "Meta datasets and Snap pixels, with the website pixel on in one switch.", "phone", "#102a2a", "#16b3c7"],
    ["Pages", "Pages and profiles in one list", "Facebook Pages, Instagram and Snapchat Public Profiles, and which account uses each.", "wig", "#2a1030", "#e65a8d"],
    ["Integrations", "Connect the tools you use", "Webhooks, API keys, Conversions API and your AI apps.", "parcel", "#1a1f2e", "#5b97ff"],
    ["Testing", "Check before you spend", "Run a test purchase and see what Meta and Snapchat received.", "seller", "#0f2a1c", "#12a05c"],
  ];
  const STEPS = [
    ["1", "Create your Revora account", "Sign up with your email or Google. Your naira wallet and your website come with it.", "#f1dfba", "#0b1630", "Sign up"],
    ["2", "Connect your ad accounts", "Connect Facebook, Snapchat or TikTok once. Revora finds your ad accounts, Pages and pixels.", "#2bc9d1", "#06232a", "Connect"],
    ["3", "Launch with a clear preview", "See the exact ad and the cost first. Nothing is spent until you say yes.", "#ebc3ea", "#2a0f2a", "Preview"],
    ["4", "Watch it sell, pause in one tap", "Page views, add to cart, purchases and ROAS, in the money of each account.", "#cfe3ff", "#0b1630", "Results"],
  ];
  const FLOAT = [
    '<div class="float"><div style="background:#f1f4f8;border-radius:8px;padding:8px;margin-bottom:6px">you@email.com</div><div style="background:#f1f4f8;border-radius:8px;padding:8px;margin-bottom:8px">••••••••••</div><div style="background:#1877f2;color:#fff;border-radius:999px;text-align:center;padding:8px;font-weight:700">Create account</div></div>',
    '<div class="float"><b>Connected</b><div style="margin-top:6px">Facebook · Snapchat · TikTok (soon)</div></div>',
    '<div class="float"><b>Preview</b><div style="margin-top:6px">Daily budget $10 · About 900 people a day</div><div style="margin-top:8px;background:#1877f2;color:#fff;border-radius:999px;text-align:center;padding:7px;font-weight:700">Looks good, launch</div></div>',
    '<div class="float"><b>This week</b><div style="margin-top:6px">4 purchases · ROAS 3.4× · 231 page views</div></div>',
  ];

  AM.landingHtml = function () {
    const t = TABS[tabIdx], inUrl = AM.loginUrl(false), upUrl = AM.loginUrl(true);
    const btn = (cls, url, label, extra = "") => `<a class="${cls}" href="${url}" ${extra}>${label}</a>`;
    return `
  <div class="banner">New: Snapchat is in. Connect Facebook, Snapchat and TikTok once and run every campaign from here.</div>
  <nav class="lpnav"><a class="logo" href="/" style="color:inherit;text-decoration:none"><i>R</i>Revora <span style="font-weight:500">Ads Manager</span></a>
   <div class="links"><a href="#start">Start advertising</a><a href="#platforms">Platforms</a><a href="#inside">What is inside</a><a href="https://docs.revoracrm.app" target="_blank" rel="noopener">Learn</a><a href="https://support.revoracrm.app" target="_blank" rel="noopener">Support</a></div>
   ${btn("obtn", inUrl, "Log in")}${btn("pbtn", upUrl, "Get started")}</nav>

  <header class="hero"><div class="art"><img alt="A seller packing an order" src="${IMG}hero.jpg" fetchpriority="high"></div><div class="in"><h1>Sell it.</h1><p>One Ads Manager for Meta, Snapchat and TikTok. Launch, pause and track every ad where you can see what actually sells.</p>
   <div class="cta">${btn("pbtn", upUrl, "Get started")}<a class="round" href="#start" aria-label="Scroll down">${CH}</a></div></div></header>

  <div class="collage" aria-hidden="true">
   <div class="ph" style="left:0;top:20px;width:30%;height:58%"><img src="${IMG}collage-wig.jpg" loading="lazy" alt=""></div>
   <div class="ph" style="left:17%;top:46%;width:13.5%;height:44%"><img src="${IMG}collage-parcel.jpg" loading="lazy" alt=""></div>
   <div class="ph" style="left:40%;top:140px;width:21%;height:62%"><img src="${IMG}collage-phone.jpg" loading="lazy" alt=""></div>
   <div class="ph" style="left:66.5%;top:0;width:13%;height:42%"><img src="${IMG}collage-market.jpg" loading="lazy" alt=""></div>
   <div class="ph" style="left:75%;top:38%;width:21%;height:62%"><img src="${IMG}collage-tailor.jpg" loading="lazy" alt=""></div>
   <div class="ph" style="left:86%;top:12%;width:6%;height:20%"><img src="${IMG}collage-wig.jpg" style="object-position:92% 18%" loading="lazy" alt=""></div>
   <div class="ph" style="left:4%;top:63%;width:5.5%;height:17%"><img src="${IMG}collage-tailor.jpg" style="object-position:35% 82%" loading="lazy" alt=""></div></div>

  <section class="blk" id="start"><div class="rule split"><div><h2>Turn attention into results with Revora Ads Manager</h2><p class="lede">Reach buyers on every platform and see what turns into orders.</p><div style="margin-top:14px">${btn("pbtn", upUrl, "Get started")}</div></div>
   <div><div class="cards4">
    ${[["a", "Reach more buyers", "Run Meta, Snapchat and TikTok from one place."], ["b", "See what sells", "Page views, add to cart, purchases and ROAS together."], ["c", "Pause in one tap", "Switch any campaign, ad set or ad on or off."], ["d", "Track your website", "Pixels and datasets with a test button."]].map((x) => `<div class="c4"><div class="ic">${ci(x[0])}</div><div><h3>${x[1]}</h3><p>${x[2]}</p><div class="ar">${ARW}</div></div></div>`).join("")}</div></div></div></section>

  <section class="blk" id="platforms"><h2>Pick where to advertise</h2><div class="rule"></div>
   <div class="offers">
    <div class="offer" style="background:#cfe0ff"><span class="tag">Available</span><h3>Meta</h3><p>Facebook and Instagram ads in naira, with WhatsApp conversations and your Page.</p><div class="grow"></div>${btn("kbtn", inUrl, "Open Meta ads ›", 'style="align-self:flex-start;text-decoration:none"')}</div>
    <div class="offer" style="background:#fbe58a"><span class="tag">Available</span><h3>Snapchat</h3><p>Launch, schedule and track in your Snapchat ad account's own currency.</p><div class="grow"></div>${btn("kbtn", inUrl, "Open Snapchat ads ›", 'style="align-self:flex-start;text-decoration:none"')}</div>
    <div class="offer" style="background:#5ff1ee"><span class="tag">Coming soon</span><h3>TikTok</h3><p>Connect TikTok once it opens. Your reports and tracking are ready for it.</p><div class="grow"></div>${btn("kbtn", upUrl, "Get started ›", 'style="align-self:flex-start;text-decoration:none"')}</div></div></section>

  <section class="blk"><div class="panel"><div><small style="font-weight:700">Revora Ads Manager</small><h2 style="margin-top:10px">All your numbers in one table</h2><p style="max-width:430px;opacity:.85">Results, cost per result, page views, cost per page view, add to cart, purchases and ROAS. Meta and Snapchat in the same table.</p>${btn("kbtn", upUrl, "See it in your account", 'style="text-decoration:none;display:inline-block"')}</div>
   <div class="ui"><table class="mini" style="width:100%;border-collapse:collapse"><thead><tr><th class="l">Campaign</th><th>Spent</th><th>Page views</th><th>Purchases</th><th>ROAS</th></tr></thead><tbody>
    <tr><td class="l"><b>Silk Press Wig</b></td><td>$18.40</td><td>231</td><td>4</td><td>3.39×</td></tr><tr><td class="l"><b>Lace Frontal</b></td><td>$0.00</td><td>—</td><td>—</td><td>—</td></tr><tr><td class="l"><b>Weekend Promo</b></td><td>$6.10</td><td>52</td><td>1</td><td>2.20×</td></tr></tbody></table></div></div></section>

  <div class="dark" id="inside"><div class="in"><h2>Discover what is inside</h2>
   <div class="tabsx"><div class="lst">${TABS.map((x, i) => `<button class="${i === tabIdx ? "on" : ""}" data-tab="${i}">${x[0]}</button>`).join("")}</div>
    <div class="phoneart">${art(t[3], t[4], t[5])}</div>
    <div class="desc"><h3>${t[1]}</h3><p>${t[2]}</p><a href="${upUrl}">Explore ${t[0].toLowerCase()} ›</a></div></div></div></div>

  ${STEPS.map((s, i) => `<section class="step" style="background:${s[3]};color:${s[4]}"><div class="in"><div><small>Step ${s[0]}</small><h2>${s[1]}</h2><p>${s[2]}</p>${btn("kbtn", upUrl, s[5], 'style="text-decoration:none;display:inline-block"')}</div>
   <div class="vis"><img src="${IMG}step-${s[0]}.jpg" loading="lazy" alt="">${FLOAT[i]}</div></div></section>`).join("")}

  <section class="final"><h2>Ready when you are</h2><p class="lede" style="margin:0 auto 22px">Open Ads Manager with your Revora account. Same email, same password.</p>${btn("pbtn", inUrl, "Log in", 'style="padding:15px 28px;display:inline-block;text-decoration:none"')} ${btn("obtn", upUrl, "Create an account", 'style="padding:14px 26px;display:inline-block;text-decoration:none"')}</section>
  <footer><div class="in"><div><b>Revora Ads Manager</b><span>ads-manager.revoracrm.app</span></div><div><b>Platforms</b><span>Meta</span><span>Snapchat</span><span>TikTok</span></div><div><b>Support</b><a href="https://docs.revoracrm.app">Help centre</a><a href="https://support.revoracrm.app">Contact us</a></div><div><b>Revora</b><a href="${AM.DASH}">Revora dashboard</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div></div></footer>`;
  };

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tab]");
    if (!t || AM.view !== "landing") return;
    e.preventDefault();
    tabIdx = +t.dataset.tab;
    const y = window.scrollY;
    document.getElementById("landing").innerHTML = AM.landingHtml();
    window.scrollTo(0, y);
  });
})();
