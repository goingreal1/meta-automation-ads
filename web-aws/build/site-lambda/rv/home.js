// revoracrm.app home page: menus, product tabs, setup steps, local prices and the sign-up box.
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  // Photos: use images/home/<name>.jpg when it exists, otherwise the older landing photo in data-fb.
  function fallback(img) { if (img.dataset.fb && img.src.indexOf(img.dataset.fb) < 0) { img.src = img.dataset.fb; } }
  function wireImages(root) {
    (root || document).querySelectorAll("img[data-fb]").forEach(function (img) {
      img.addEventListener("error", function () { fallback(img); });
      if (img.complete && img.naturalWidth === 0) fallback(img);
    });
  }
  wireImages();

  // Promo bar and phone menu
  try { if (sessionStorage.getItem("rv_promo_x")) $("#promo").hidden = true; } catch (e) {}
  $("#promo .x").addEventListener("click", function () { $("#promo").hidden = true; try { sessionStorage.setItem("rv_promo_x", "1"); } catch (e) {} });
  var mnav = $("#mnav"), burger = $("#burger");
  burger.addEventListener("click", function () { var o = mnav.classList.toggle("open"); burger.setAttribute("aria-expanded", String(o)); });
  mnav.addEventListener("click", function (e) { if (e.target.closest("a")) { mnav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); } });

  // Local currency. Naira prices are the real ones; the others are set here.
  var CUR = {
    NGN: { s: "₦", mb: 5000, biz: 25000, r: 1, n: "Nigerian naira" },
    GHS: { s: "GH₵", mb: 60, biz: 300, r: 0.0095, n: "Ghanaian cedi" },
    KES: { s: "KSh", mb: 500, biz: 2500, r: 0.083, n: "Kenyan shilling" },
    ZAR: { s: "R", mb: 70, biz: 350, r: 0.0118, n: "South African rand" },
    EGP: { s: "E£", mb: 180, biz: 900, r: 0.032, n: "Egyptian pound" },
    XOF: { s: "CFA ", mb: 2000, biz: 10000, r: 0.38, n: "West African CFA franc" },
    USD: { s: "$", mb: 4, biz: 19, r: 0.00065, n: "US dollar" }
  };
  var BY_COUNTRY = { NG: "NGN", GH: "GHS", KE: "KES", ZA: "ZAR", EG: "EGP", BJ: "XOF", BF: "XOF", CI: "XOF", GW: "XOF", ML: "XOF", NE: "XOF", SN: "XOF", TG: "XOF" };
  var BY_ZONE = { "Africa/Lagos": "NGN", "Africa/Accra": "GHS", "Africa/Nairobi": "KES", "Africa/Johannesburg": "ZAR", "Africa/Cairo": "EGP", "Africa/Abidjan": "XOF", "Africa/Dakar": "XOF", "Africa/Lome": "XOF", "Africa/Porto-Novo": "XOF", "Africa/Bamako": "XOF", "Africa/Ouagadougou": "XOF", "Africa/Niamey": "XOF" };
  var cc = "NGN";
  try { cc = BY_ZONE[Intl.DateTimeFormat().resolvedOptions().timeZone] || "USD"; } catch (e) {}
  try { var saved = localStorage.getItem("rv_cur"); if (saved && CUR[saved]) cc = saved; } catch (e) {}
  var fmt = function (c, v) { return CUR[c].s + Math.round(v).toLocaleString("en"); };
  var money = function (ngn) { return fmt(cc, cc === "NGN" ? ngn : Math.max(1, ngn * CUR[cc].r)); };
  var sel = $("#cur");
  sel.innerHTML = Object.keys(CUR).map(function (k) { return '<option value="' + k + '">' + k + " · " + CUR[k].n + "</option>"; }).join("");
  function paint() {
    document.querySelectorAll("[data-plan]").forEach(function (el) { el.innerHTML = esc(fmt(cc, CUR[cc][el.dataset.plan])) + " <small>/ month</small>"; });
    document.querySelectorAll("[data-ngn]").forEach(function (el) { el.textContent = money(+el.dataset.ngn); });
    sel.value = cc;
  }
  sel.addEventListener("change", function () { cc = sel.value; try { localStorage.setItem("rv_cur", cc); } catch (e) {} paint(); });

  // Features
  var ICON = {
    reach: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 19c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><path d="M3 10.5c.6-1.6 1.7-2.6 3-3M21 10.5c-.6-1.6-1.7-2.6-3-3"/>',
    web: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 8.5h18M7 13h6M7 16h4"/>',
    chat: '<path d="M4 18.5V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H8z"/><path d="M9 10l2 2 4-4"/>',
    truck: '<path d="M3 6.5h11v9H3z"/><path d="M14 9.5h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'
  };
  var FI = [["reach", "Reach more buyers", "Run ads on Facebook, Instagram, Snapchat and TikTok from one place.", 0],
    ["web", "Sell on your own website", "Build a sales page with an order form on your own address.", 1],
    ["chat", "Confirm every order", "Your customer confirms, or Revora AI confirms it for you on WhatsApp.", 2],
    ["truck", "We handle delivery", "Once an order is confirmed, Revora prepares it for shipping and delivers it.", 3]];
  $("#fg").innerHTML = FI.map(function (f) {
    return '<div class="fi"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[f[0]] + '</svg></div><div><b>' + f[1] + "</b><span>" + f[2] + '</span><a class="ar" href="#products" data-tab="' + f[3] + '" aria-label="More about ' + f[1] + '">→</a></div></div>';
  }).join("") + '<div class="more"><a href="#products">Show more</a></div>';

  // Products
  var M = {
    web: '<div class="mock"><div class="pimg"></div><div class="row"><b style="font-size:15px">Gift box set</b><b data-ngn="18000"></b></div><span class="mute">Delivered in 24 hours. Pay on delivery.</span><div class="cd"><span class="mute">Full name</span><span class="mute">Phone number</span><span class="mute">Delivery address</span></div><div class="bb">Order now</div></div>',
    chat: '<div class="mock" style="background:#efeae2"><div class="hd">Amaka · WhatsApp</div><div class="bub in">Hi, I want the gift box. Is it still available?</div><div class="bub out">Yes it is. Please confirm your address: 12 Allen Avenue, Ikeja?</div><div class="bub in">Yes, that is correct.</div><div class="bub out">Thank you. Your order is confirmed and on its way.</div><div class="cd"><div class="row"><b>Order confirmed</b><span class="ok">✓ by Revora AI</span></div></div></div>',
    ai: '<div class="mock"><div class="hd">ChatGPT</div><div class="bub out" style="background:#1877F2;color:#fff">Launch my gift box ad on TikTok and Instagram, women in Lagos.</div><div class="bub in">Here is the plan. Please check it before I launch.</div><div class="cd"><div class="row"><span class="mute">Where</span><b>TikTok · Instagram</b></div><div class="row"><span class="mute">Daily budget</span><b data-ngn="10000"></b></div><div class="bb">Approve and launch</div></div></div>'
  };
  var PR = [
    ["Ads Manager", "Every ad and every order in one table", "Launch and compare Facebook, Instagram, Snapchat and TikTok ads. See cost per delivered order next to every ad, and pause a losing ad with one switch.", "Explore Ads Manager ›", '<img src="images/landing/app/launch.jpg" alt="Creating a campaign in Revora">'],
    ["Websites", "Websites that take orders", "Build a sales page with an order form and put it on your own web address. Every order lands straight in Revora.", "Build a website ›", M.web],
    ["WhatsApp inbox", "Confirm orders on WhatsApp", "Use your own WhatsApp Business number. Revora AI replies to customers and confirms orders, so your team only handles what matters.", "See the inbox ›", M.chat],
    ["Orders and delivery", "We take care of delivery", "When your customer confirms the order, or Revora AI confirms it for you, Revora prepares it for shipping and delivers it. You follow every status until it is delivered and paid.", "See orders and delivery ›", '<img src="images/landing/app/orders.jpg" alt="The Revora orders screen">'],
    ["Payments", "Get paid, matched to the order", "Collect customer payments and see each one matched to its order automatically, in your own currency.", "See payments ›", '<img src="images/landing/app/home.jpg" alt="The Revora company overview">'],
    ["AI apps", "Let ChatGPT or Claude do the work", "Plan campaigns, write ads and build pages from your AI app. Nothing launches and no money moves until you approve.", "Connect your AI app ›", M.ai]
  ];
  var tl = $("#tl");
  tl.innerHTML = PR.map(function (p, i) { return '<button type="button" role="tab" data-i="' + i + '">' + p[0] + "</button>"; }).join("");
  function show(i) {
    tl.querySelectorAll("button").forEach(function (b, k) { b.classList.toggle("on", k === i); b.setAttribute("aria-selected", String(k === i)); });
    var on = tl.querySelectorAll("button")[i]; if (on && tl.scrollWidth > tl.clientWidth) tl.scrollTo({ left: Math.max(0, on.offsetLeft - 20), behavior: "smooth" });
    $("#pmedia").innerHTML = PR[i][4]; $("#ph3").textContent = PR[i][1]; $("#pp").textContent = PR[i][2]; $("#pa").textContent = PR[i][3];
    paint();
  }
  tl.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) show(+b.dataset.i); });
  document.addEventListener("click", function (e) { var a = e.target.closest("a[data-tab]"); if (a) show(+a.dataset.tab); });

  // How to start
  var UI = ['<div class="f">you@business.com</div><div class="bb">Create account</div>',
    '<div class="bb">Connect Facebook</div><div class="bo">Connect Snapchat</div><div class="bo">Connect TikTok</div>',
    '<div class="row"><b>Pickup address</b><span class="ok">Verified ✓</span></div><div class="f">12 Allen Avenue, Ikeja, Lagos</div><div class="row"><span>Pickup</span><b>Mon to Sat, 9am to 5pm</b></div>',
    '<div class="row"><b>Gift box set</b><b data-ngn="18000"></b></div><div class="f">Order form · Name, phone, address</div><div class="bb">Publish page</div>',
    '<div class="row"><span>Daily budget</span><b data-ngn="10000"></b></div><div class="sl"></div><div class="row"><span>TikTok · Instagram</span><span>Lagos</span></div>',
    '<div class="row"><b>Order #1042</b><span class="ok">Paid ✓</span></div><div class="row"><span>Delivered · Ikeja</span><b data-ngn="24500"></b></div>'];
  var ST = [["Step 01", "Create your Revora account", "Sign up, name your company and invite your team. Every feature is free for 7 days.", "step-1", "ac-l7", "login.html?mode=signup", "Get started"],
    ["Step 02", "Connect your ad accounts", "Log in with Facebook and pick the ad accounts, pages and WhatsApp numbers to share. Snapchat and TikTok connect the same way.", "step-2", "ac-l1", "/help", "Learn more"],
    ["Step 03", "Set up your pickup address", "Tell us where your orders are packed. When an order is confirmed, Revora prepares it for shipping and a rider picks it up from here.", "step-3", "lp-hero-2", "/help", "Learn more"],
    ["Step 04", "Add your product and build your page", "Add photos and prices, then publish a sales page with an order form in a few taps.", "step-4", "ac-l2", "/help", "Learn more"],
    ["Step 05", "Set your budget and launch", "Choose who sees your ad and how much to spend each day. You approve before anything goes live.", "step-5", "ac-l8", "/help", "Learn more"],
    ["Step 06", "Confirm, ship and get paid", "Your customer confirms the order, or Revora AI confirms it on WhatsApp. Revora prepares it for shipping, delivers it and matches the payment to the order.", "step-6", "lp-feature-2", "login.html?mode=signup", "Get started"]];
  $("#how").innerHTML = ST.map(function (s, i) {
    return '<div class="st"><div class="dots" aria-hidden="true">' + ST.map(function (_, k) { return '<i class="' + (k === i ? "on" : "") + '"></i>'; }).join("") +
      '</div><div><small>' + s[0] + "</small><h3>" + s[1] + "</h3><p>" + s[2] + '</p><a class="btn b-ink" href="' + s[5] + '">' + s[6] + '</a></div><div class="ph vid"><img src="images/home/' + s[3] + '.jpg" data-fb="images/landing/' + s[4] + '.jpg" alt="" loading="lazy"><div class="ui">' + UI[i] + "</div></div></div>";
  }).join("");
  wireImages($("#how"));

  show(0);
  paint();

  // Refine the currency from the visitor's country (Vercel edge headers), unless they picked one.
  var picked = false; try { picked = !!localStorage.getItem("rv_cur"); } catch (e) {}
  if (!picked && window.fetch) {
    fetch("/api/geo").then(function (r) { return r.ok ? r.json() : null; }).then(function (g) {
      var c = g && BY_COUNTRY[String(g.country || "").toUpperCase()];
      if (g && g.country) { cc = c || "USD"; paint(); }
    }).catch(function () {});
  }

  // Sign-up box: hand the email to the sign-up page.
  $("#sf").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("#em").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { $("#serr").hidden = false; $("#em").focus(); return; }
    $("#serr").hidden = true;
    var h = location.hostname, base = /(^|\.)revoracrm\.online$/.test(h) ? "revoracrm.online" : /(^|\.)revoracrm\.app$/.test(h) ? "revoracrm.app" : "";
    var url = (base ? "https://dash." + base + "/" : "") + "login.html?mode=signup&email=" + encodeURIComponent(v);
    location.href = url;
  });

  var yr = $("#yr"); if (yr) yr.textContent = new Date().getFullYear();
})();
