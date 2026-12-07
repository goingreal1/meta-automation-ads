/* Revora site runtime: built-in order form, bank card, thank-you. Shared by site.html (live pages)
   and builder.html (editor canvas), so what you build is exactly what visitors get.
   Orders are posted to receive-order -> they land in the Orders tab. */
(function (global) {
  var SUPABASE_URL = "https://oicqtpjjwmgsiluvkmpu.supabase.co";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pY3F0cGpqd21nc2lsdXZrbXB1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ5NDQyOTUsImV4cCI6MjExMDUyMDI5NX0.2Psx3_IHVSTL0wY0G6Y8M7IjNCtQi2RDKM0GG4WtMto";
  var STATES = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT (Abuja)","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];

  var STORE = null; try { STORE = global.sessionStorage; } catch (e) {}
  function sget(k) { try { return STORE && STORE.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { STORE && STORE.setItem(k, v); } catch (e) {} }
  var params = new URLSearchParams(global.location.search);
  // Attribution survives page-to-page navigation inside a funnel
  ["buyer", "asid", "crid", "fbclid", "ScCid", "ad_id", "mas", "mcm", "mpl", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) { var v = params.get(k); if (v) sset("rv_" + k, v); });
  function attr(k) { return params.get(k) || sget("rv_" + k) || undefined; }

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(n, cur) { try { return new Intl.NumberFormat("en-NG", { style: "currency", currency: cur || "NGN", maximumFractionDigits: 0 }).format(n || 0); } catch (e) { return (cur || "NGN") + " " + n; } }
  function uuid() {
    if (global.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); });
  }
  function cookie(n) { var m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : undefined; }

  // Revora's own visit counting (first-party, so it does not depend on Meta or Clarity):
  // a page view, "started the order form", and "placed an order". Public, insert-only RPC.
  var VID = null;
  function visitorId() {
    if (VID) return VID;
    try { VID = global.localStorage.getItem("rv_vid"); if (!VID) { VID = uuid(); global.localStorage.setItem("rv_vid", VID); } } catch (e) { VID = VID || uuid(); }
    return VID;
  }
  function track(event, siteId, pageSlug) {
    try {
      if (!siteId) return;
      if (event === "view") startSession(siteId, pageSlug);
      var ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; if (ref === global.location.hostname) ref = ""; } catch (e) {}
      var ua = navigator.userAgent || "", dev = /ipad|tablet/i.test(ua) ? "tablet" : /mobi|android|iphone/i.test(ua) ? "mobile" : "desktop";
      fetch(SUPABASE_URL + "/rest/v1/rpc/rv_track", {
        method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON },
        body: JSON.stringify({ p_site: siteId, p_event: event, p_visitor: visitorId(), p_page: pageSlug || null, p_referrer: ref || null,
          p_utm_source: params.get("utm_source") || null, p_utm_campaign: params.get("utm_campaign") || null, p_fbclid: !!attr("fbclid"), p_device: dev })
      }).catch(function () {});
    } catch (e) {}
  }

  // Visit journey (first-party): one row per visit with the Meta ad it came from, how long it stayed, how far it scrolled and what it clicked.
  // The same pings show who is on the page right now. Inputs are never read, only counted.
  var SK = null;
  function sessionKey() {
    if (SK) return SK;
    SK = sget("rv_sk"); if (!SK) { SK = uuid(); sset("rv_sk", SK); }
    return SK;
  }
  global.RVSessionKey = sessionKey;
  var SESS = { on: false, dur: 0, scroll: 0, clicks: 0, cta: 0, form: false };
  function startSession(siteId, pageSlug) {
    if (SESS.on || !siteId) return; SESS.on = true;
    var ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; if (ref === global.location.hostname) ref = ""; } catch (e) {}
    var ua = navigator.userAgent || "", dev = /ipad|tablet/i.test(ua) ? "tablet" : /mobi|android|iphone/i.test(ua) ? "mobile" : "desktop";
    function ping() {
      try {
        fetch(SUPABASE_URL + "/rest/v1/rpc/rv_session", {
          method: "POST", keepalive: true,
          headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON },
          body: JSON.stringify({ p: { site: siteId, key: sessionKey(), vid: visitorId(), page: pageSlug || "", fbclid: attr("fbclid") || "", fbc: cookie("_fbc") || "", fbp: cookie("_fbp") || "",
            ad: attr("ad_id") || "", adset: attr("mas") || "", camp: attr("mcm") || "", pl: attr("mpl") || "",
            us: attr("utm_source") || "", um: attr("utm_medium") || "", uc: attr("utm_campaign") || "", ut: attr("utm_content") || "", uterm: attr("utm_term") || "",
            ref: ref, path: global.location.pathname, dev: dev, vp: global.innerWidth + "x" + global.innerHeight,
            dur: SESS.dur, scroll: SESS.scroll, clicks: SESS.clicks, cta: SESS.cta, form: SESS.form } })
        }).catch(function () {});
      } catch (e) {}
    }
    function scrollPct() { var d = document.documentElement, h = Math.max(d.scrollHeight, document.body ? document.body.scrollHeight : 0) - global.innerHeight; return h > 0 ? Math.min(100, Math.round((global.scrollY || d.scrollTop || 0) / h * 100)) : 100; }
    global.addEventListener("scroll", function () { var v = scrollPct(); if (v > SESS.scroll) SESS.scroll = v; }, { passive: true });
    document.addEventListener("click", function (e) {
      SESS.clicks++;
      var t = e.target && e.target.closest ? e.target.closest("a,button,[role=button],input[type=submit]") : null;
      if (t && /order|buy|shop|get |checkout|whatsapp|submit|add to|pay|start|call|claim|yes/i.test((t.innerText || t.value || "") + " " + (t.getAttribute("href") || ""))) SESS.cta++;
    }, true);
    document.addEventListener("focusin", function (e) { if (e.target && /^(input|select|textarea)$/i.test(e.target.tagName)) SESS.form = true; }, true);
    setInterval(function () { if (document.visibilityState === "visible") SESS.dur++; }, 1000);
    setInterval(function () { if (document.visibilityState === "visible") ping(); }, 15000);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") ping(); });
    global.addEventListener("pagehide", ping);
    SESS.scroll = scrollPct(); ping();
  }
  global.RVTrack = track;

  function mountOrderForm(el, d, opts) {
    opts = opts || {};
    var site = d.site, product = d.product;
    var ds = el.dataset;
    el.classList.add("rv-form");
    if (ds.rvAccent) {
      el.style.setProperty("--rv-accent", ds.rvAccent);
      el.style.setProperty("--rv-accent-dk", ds.rvAccent);
      el.style.setProperty("--rv-accent-bg", ds.rvAccent + "1a");
    }
    if (ds.rvRadius) el.style.setProperty("--rv-radius", ds.rvRadius + "px");
    if (!product) {
      el.innerHTML = '<div class="rv-empty">Order form &mdash; choose a product for this site (Site settings) to show it here.</div>';
      return;
    }
    if (product.product_type === "booking" && product.booking_settings) { mountBooking(el, d, opts, product); return; }
    var hasTiers = product.tiers && product.tiers.length;
    var selectedTier = hasTiers ? (product.tiers.find(function (t) { return t.is_default; }) || product.tiers.find(function (t) { return t.badge; }) || product.tiers[0]).id : null;
    var qty = 1;
    var isService = !!product.is_service;
    var btnText = ds.rvButton || (isService ? "Submit & get payment details" : "Complete my order");
    var title = ds.rvTitle != null ? ds.rvTitle : "Complete your order";
    var subtitle = ds.rvSubtitle != null ? ds.rvSubtitle : (isService ? "Your payment details show right after you submit." : "Pay on delivery — a team member will call to confirm.");

    // Custom fields built in the editor (data-rv-fields = JSON array of {id,label,type,options,required,placeholder})
    var custom = [];
    try { custom = JSON.parse(ds.rvFields || "[]") || []; } catch (e) { custom = []; }
    custom = custom.filter(function (f) { return f && f.label; }).slice(0, 12);
    function customHtml() {
      return custom.map(function (f, i) {
        var nm = "cf_" + i, req = f.required ? " required" : "", ph = esc(f.placeholder || ""), lab = esc(f.label) + (f.required ? "" : ' <span style="font-weight:400;color:#8c887c">(optional)</span>');
        var ctl;
        if (f.type === "select") ctl = '<select name="' + nm + '"' + req + '><option value="">Select</option>' + String(f.options || "").split(",").map(function (o) { o = o.trim(); return o ? "<option>" + esc(o) + "</option>" : ""; }).join("") + "</select>";
        else if (f.type === "textarea") ctl = '<textarea name="' + nm + '" rows="3" placeholder="' + ph + '"' + req + ' style="width:100%;border:1.5px solid var(--rv-border);border-radius:var(--rv-radius);padding:13px 14px;font:inherit;font-size:16px"></textarea>';
        else if (f.type === "checkbox") return '<div class="rv-field"><label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="' + nm + '" style="width:auto"> ' + esc(f.label) + "</label></div>";
        else ctl = '<input name="' + nm + '" type="' + (f.type === "email" ? "email" : f.type === "number" ? "number" : f.type === "tel" ? "tel" : "text") + '" placeholder="' + ph + '"' + req + ">";
        return '<div class="rv-field"><label>' + lab + "</label>" + ctl + "</div>";
      }).join("");
    }
    function total() {
      if (hasTiers) { var t = product.tiers.find(function (x) { return x.id === selectedTier; }); return t ? Number(t.price_naira) : 0; }
      return Number(product.default_order_value_naira || 0) * qty;
    }
    var stateOpts = STATES.map(function (s) { return "<option>" + s + "</option>"; }).join("");

    el.innerHTML =
      '<form class="rv-card" novalidate>' +
      (title ? '<h3 class="rv-title">' + esc(title) + "</h3>" : "") +
      (subtitle ? '<p class="rv-sub">' + esc(subtitle) + "</p>" : "") +
      (hasTiers
        ? '<div class="rv-field rv-pkgfield"><label>Choose your package</label><div class="rv-tiersum"><div><small>Your package</small><b class="rv-sumlabel"></b></div><button type="button" class="rv-change">Change</button></div><div class="rv-tiers">' + product.tiers.map(function (t) {
            return '<div class="rv-tier' + (t.id === selectedTier ? " on" : "") + '" data-tier="' + esc(t.id) + '">' + (t.image_url ? '<img class="rv-tierimg" src="' + esc(t.image_url) + '" alt="" loading="lazy">' : "") + '<div style="flex:1"><b>' + esc(t.label) + "</b>" + (t.badge ? "<em>" + esc(t.badge) + "</em>" : "") + "</div><span>" + fmt(t.price_naira, product.currency) + "</span></div>";
          }).join("") + "</div></div>"
        : (isService ? "" : '<div class="rv-field"><label>Quantity</label><div class="rv-qty"><button type="button" data-q="-1" aria-label="Less">&minus;</button><b class="rv-qv">1</b><button type="button" data-q="1" aria-label="More">+</button></div></div>')) +
      '<div class="rv-field"><label>Full name</label><input name="name" autocomplete="name" placeholder="Your full name" required></div>' +
      '<div class="rv-field"><label>Phone number (WhatsApp)</label><input name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="080..." required></div>' +
      customHtml() +
      (isService
        ? '<div class="rv-field"><label>State you want to advertise in</label><select name="state" required><option value="">Select state</option>' + stateOpts + "</select></div>"
        : '<div class="rv-field"><label>Delivery address</label><input name="address" autocomplete="street-address" placeholder="House number, street" required></div>' +
          '<div class="rv-row"><div class="rv-field"><label>City</label><input name="city" autocomplete="address-level2" placeholder="City" required></div>' +
          '<div class="rv-field"><label>State</label><select name="state" required><option value="">Select state</option>' + stateOpts + "</select></div></div>" +
          '<div class="rv-field"><label>Payment method</label><select name="payment">' + (product.accept_online && (!product.currency || product.currency === "NGN") ? "<option>Pay online</option>" : "") + '<option>Pay on delivery</option><option>Bank transfer</option></select></div>') +
      '<div class="rv-total"><span>Order total</span><strong class="rv-tot">' + fmt(total(), product.currency) + "</strong></div>" +
      '<button type="submit" class="rv-btn">' + esc(btnText) + "</button>" +
      '<div class="rv-msg"></div>' +
      '<div class="rv-note">🔒 Your details are kept private</div>' +
      "</form>";

    var form = el.querySelector("form"), tot = el.querySelector(".rv-tot");
    if (!opts.preview && form) {
      var startedTrack = false;
      form.addEventListener("focusin", function () { if (startedTrack) return; startedTrack = true; track("form_start", site && site.id, d.page && d.page.slug); });
    }
    function syncSummary() {
      var t = hasTiers && product.tiers.find(function (x) { return x.id === selectedTier; }), sl = el.querySelector(".rv-sumlabel");
      if (t && sl) sl.textContent = t.label + " \u00b7 " + fmt(t.price_naira, product.currency);
    }
    el.querySelectorAll(".rv-tier").forEach(function (c) {
      c.addEventListener("click", function () {
        selectedTier = c.dataset.tier;
        el.querySelectorAll(".rv-tier").forEach(function (x) { x.classList.toggle("on", x.dataset.tier === selectedTier); });
        tot.textContent = fmt(total(), product.currency); syncSummary();
        // chosen from an offer card on the page -> show it as a one-line summary instead of asking again
        if (c.__fromCard) { el.classList.add("rv-picked"); c.__fromCard = false; }
      });
    });
    var chg = el.querySelector(".rv-change"); if (chg) chg.addEventListener("click", function () { el.classList.remove("rv-picked"); });
    syncSummary();
    el.querySelectorAll("[data-q]").forEach(function (b) {
      b.addEventListener("click", function () {
        qty = Math.max(1, Math.min(20, qty + Number(b.dataset.q)));
        el.querySelector(".rv-qv").textContent = qty;
        tot.textContent = fmt(total(), product.currency);
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = form.elements, msg = el.querySelector(".rv-msg"), btn = el.querySelector(".rv-btn");
      msg.classList.remove("on");
      var name = f.name.value.trim(), phone = f.phone.value.trim();
      var address = isService ? "Service - no delivery" : f.address.value.trim();
      var city = isService ? "-" : f.city.value.trim();
      var state = f.state.value;
      var payment = isService ? "Bank transfer" : f.payment.value;
      if (!name || !phone || !address || !city || !state) { msg.textContent = "Please fill in every field."; msg.classList.add("on"); return; }
      if (phone.replace(/\D/g, "").length < 10) { msg.textContent = "Please enter a valid phone number."; msg.classList.add("on"); return; }
      var formData = {}, emailVal;
      for (var ci = 0; ci < custom.length; ci++) {
        var cf = custom[ci], el2 = f["cf_" + ci]; if (!el2) continue;
        var v = cf.type === "checkbox" ? (el2.checked ? "Yes" : "No") : String(el2.value || "").trim();
        if (cf.required && !v) { msg.textContent = "Please fill in: " + cf.label; msg.classList.add("on"); return; }
        if (v) formData[cf.label] = v.slice(0, 500);
        if (cf.type === "email" && v) emailVal = v;
      }
      if (opts.preview) { msg.textContent = "Preview mode — orders are not sent."; msg.classList.add("on"); return; }

      var tier = hasTiers ? product.tiers.find(function (x) { return x.id === selectedTier; }) : null;
      var eventId = uuid();
      var value = total();
      var retRef = eventId.slice(0, 8).toUpperCase();
      var retUrl = global.location.origin + (site.thanks_slug != null ? "/s/" + site.slug + (site.thanks_slug ? "/" + site.thanks_slug : "") : global.location.pathname) + "?ref=" + retRef + "&paid=1";
      var payload = {
        event_id: eventId, customer_name: name, phone: phone, customer_address: address, customer_city: city,
        customer_state: state, customer_country: "NG", payment_method: payment,
        product_id: product.id, tier_id: tier ? tier.id : undefined,
        product_name: tier ? product.product_name + " (" + tier.label + ")" : product.product_name,
        quantity: tier ? tier.quantity : qty, order_value_naira: value, currency: product.currency || "NGN",
        site_id: site.id, site_page_id: d.page.id, form_data: Object.keys(formData).length ? formData : undefined, email: emailVal,
        ad_set_id: attr("asid") || null, creative_id: attr("crid") || null, buyer: attr("buyer"),
        fbclid: attr("fbclid"), ad_id: attr("ad_id"), fbp: cookie("_fbp"), fbc: cookie("_fbc"), sc_click_id: attr("ScCid"), sc_cookie: cookie("_scid"),
        session_key: sessionKey(), mas: attr("mas"), mcm: attr("mcm"), mpl: attr("mpl"),
        return_url: payment === "Pay online" ? retUrl : undefined
      };
      btn.disabled = true; var old = btn.textContent; btn.textContent = "Submitting…";
      fetch(SUPABASE_URL + "/functions/v1/receive-order", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + ANON }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res.error) throw new Error(res.error);
          if (!res.pay_url) track("order", site && site.id, d.page && d.page.slug);
          var pname = tier ? product.product_name + " (" + tier.label + ")" : product.product_name, pqty = tier ? tier.quantity : qty;
          var ref = eventId.slice(0, 8).toUpperCase();
          sset("rv_last_ref", ref); sset("rv_last_value", String(value)); sset("rv_last_payment", payment);
          var counts = site.purchase_event === "submit";
          // Paying online: send the customer to Paystack (the sale is counted on the thank-you page they come back to).
          if (res.pay_url) {
            if (counts && site.thanks_slug != null) { try { global.sessionStorage.setItem("rv_pending_purchase", JSON.stringify({ value: value, cur: product.currency || "NGN", eventId: eventId, name: pname, qty: pqty, site: site.id })); } catch (e) {} }
            global.location.href = res.pay_url; return;
          }
          // With a thank-you page the Purchase is counted THERE (once, with the same event id the server sends, so Meta de-duplicates);
          // without one it is counted right here.
          if (site.thanks_slug != null) {
            if (counts) { try { global.sessionStorage.setItem("rv_pending_purchase", JSON.stringify({ value: value, cur: product.currency || "NGN", eventId: eventId, name: pname, qty: pqty, site: site.id })); } catch (e) {} }
            global.location.href = "/s/" + site.slug + (site.thanks_slug ? "/" + site.thanks_slug : "") + "?ref=" + ref;
          } else {
            if (counts) firePurchase(value, product.currency || "NGN", eventId, pname, pqty);
            showThanks(el, d, ref, value, payment);
          }
        })
        .catch(function (err) { msg.textContent = "Something went wrong, please try again. (" + err.message + ")"; msg.classList.add("on"); btn.disabled = false; btn.textContent = old; });
    });
  }

  /* ---------- Housing: rental application ----------
     A housing project is saved as a service, so only service products are checked against mcp-housing.
     Not housing (or the lookup can't be reached) -> the normal order form runs exactly as before. */
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function hCall(body) {
    return fetch(SUPABASE_URL + "/functions/v1/mcp-housing", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + ANON, apikey: ANON }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw new Error(j.error || "request_failed"); return j; }); });
  }
  function hMoney(n, cur) {
    n = Number(n) || 0; var whole = Math.abs(n - Math.round(n)) < 0.005;
    try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur || "USD", minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(n); } catch (e) { return (cur || "") + " " + n.toFixed(whole ? 0 : 2); }
  }
  function hHttps(u) { u = String(u || ""); return /^https?:\/\//i.test(u) ? u : ""; }
  function hPhone(p) { var s = String(p || "").trim(); return (s.charAt(0) === "+" ? "+" : "") + s.replace(/\D/g, ""); }
  function hOnce(k) { if (sget(k)) return false; sset(k, "1"); return true; }
  function hPx(name, data, o) { try { if (typeof global.fbq === "function") global.fbq("track", name, data || {}, o || {}); } catch (e) {} }
  function hTrack(event, productId, p) {
    if (!hOnce("rh_" + event + "_" + (p ? p.id : productId))) return;
    hCall({ action: "public_track", event: event, product_id: productId, property_id: p ? p.id : undefined }).catch(function () {});
  }
  // Resolves to { project, properties, property, notice } for a housing project, or null for anything else.
  function hDetect(productId, ref) {
    function attempt() { return hCall({ action: "public_list", product_id: productId }); }
    return attempt().catch(function (e) {
      if (e.message === "not_found" || e.message === "bad_product") throw e;
      return new Promise(function (r) { setTimeout(r, 600); }).then(attempt);
    }).then(function (list) {
      var h = { project: list.project, properties: list.properties || [], property: null, notice: "" };
      if (!ref) return h;
      var q = { action: "public_property", product_id: productId };
      if (UUID_RE.test(ref)) q.property_id = ref; else q.slug = ref;
      return hCall(q).then(function (r) {
        h.project = Object.assign({}, h.project, r.project);
        if (r.property.availability === "available") h.property = r.property;
        else h.notice = "Sorry, “" + r.property.title + "” is no longer available. Here are the others.";
        return h;
      }).catch(function () { h.notice = "We couldn’t find that property. Here is what’s available."; return h; });
    }).catch(function () { return null; });
  }
  function hStyle() {
    if (document.getElementById("rv-housing-css")) return;
    var s = document.createElement("style"); s.id = "rv-housing-css";
    s.textContent =
      ".rv-form .rv-pick{display:block;width:100%;text-align:left;margin:0 0 10px;padding:14px;border:1.5px solid var(--rv-border);border-radius:var(--rv-radius);background:#fff;cursor:pointer;font:inherit;color:inherit}.rv-form .rv-pick:hover{border-color:var(--rv-accent)}" +
      ".rv-form .rv-pick b{display:block;font-size:15px}.rv-form .rv-pick span{font-size:13px;color:var(--rv-muted)}" +
      ".rv-form .rv-prop{display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:12px 14px;margin-bottom:14px;border-radius:var(--rv-radius);background:var(--rv-accent-bg)}.rv-form .rv-prop b{font-size:15px}.rv-form .rv-prop strong{white-space:nowrap}" +
      ".rv-form .rv-fine{margin:10px 0 0;padding:10px 12px;border-radius:8px;background:#f6f5f1;font-size:12.5px;color:#6a675d}" +
      ".rv-form .rv-back{background:none;border:0;padding:0;margin:0 0 10px;color:var(--rv-accent-dk);font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}" +
      ".rv-thanks a.rv-lbtn{display:block;max-width:380px;margin:10px auto 0;padding:12px;border-radius:12px;background:var(--rv-accent);color:#fff;font-weight:600;text-align:center;text-decoration:none}.rv-thanks a.rv-lbtn.ghost{background:#fff;color:var(--rv-accent-dk);border:1.5px solid var(--rv-accent)}";
    document.head.appendChild(s);
  }
  function mountHousing(el, d, h, opts) {
    var site = d.site, product = d.product, ds = el.dataset;
    hStyle();
    el.classList.add("rv-form");
    if (ds.rvAccent) { el.style.setProperty("--rv-accent", ds.rvAccent); el.style.setProperty("--rv-accent-dk", ds.rvAccent); el.style.setProperty("--rv-accent-bg", ds.rvAccent + "1a"); }
    if (ds.rvRadius) el.style.setProperty("--rv-radius", ds.rvRadius + "px");
    var title = ds.rvTitle != null ? ds.rvTitle : "Apply for this rental";
    var btnText = ds.rvButton || "Submit application";
    var preview = !!opts.preview;

    function place(p) { return esc([p.city, p.state].filter(Boolean).join(", ")); }
    function showList(notice) {
      el.innerHTML = '<div class="rv-card">' + (title ? '<h3 class="rv-title">' + esc(title) + "</h3>" : "") +
        (notice ? '<div class="rv-fine" style="margin:0 0 12px">' + esc(notice) + "</div>" : "") +
        (h.properties.length ? '<p class="rv-sub">Choose a property to apply for.</p>' : '<p class="rv-sub">No properties are open for applications right now. Please check back soon.</p>') +
        h.properties.map(function (p, i) { return '<button type="button" class="rv-pick" data-i="' + i + '"><b>' + esc(p.title) + "</b><span>" + hMoney(p.monthly_rent, p.currency) + " / month &middot; " + place(p) + "</span></button>"; }).join("") + "</div>";
      el.querySelectorAll(".rv-pick").forEach(function (b) { b.addEventListener("click", function () { showProperty(h.properties[Number(b.getAttribute("data-i"))], true); }); });
    }
    function showProperty(p, fromList) {
      var fee = Number(p.application_fee) || 0, today = new Date().toISOString().slice(0, 10);
      if (!preview) {
        hTrack("property_view", product.id, p);
        hPx("ViewContent", { content_ids: [p.id], content_name: p.title, content_type: "home_listing", value: Number(p.monthly_rent) || 0, currency: p.currency });
      }
      el.innerHTML = '<form class="rv-card" novalidate>' +
        (fromList && h.properties.length > 1 ? '<button type="button" class="rv-back">&larr; All properties</button>' : "") +
        (title ? '<h3 class="rv-title">' + esc(title) + "</h3>" : "") +
        '<div class="rv-prop"><div><b>' + esc(p.title) + '</b><div style="font-size:12.5px;color:var(--rv-muted)">' + place(p) + "</div></div><strong>" + hMoney(p.monthly_rent, p.currency) + "/mo</strong></div>" +
        '<div class="rv-field"><label>Full name</label><input name="name" autocomplete="name" required></div>' +
        '<div class="rv-row"><div class="rv-field"><label>Phone</label><input name="phone" type="tel" autocomplete="tel" inputmode="tel"></div>' +
        '<div class="rv-field"><label>Email <span style="font-weight:400;color:#8c887c">(optional)</span></label><input name="email" type="email" autocomplete="email"></div></div>' +
        '<div class="rv-row"><div class="rv-field"><label>Desired move-in <span style="font-weight:400;color:#8c887c">(optional)</span></label><input name="move" type="date" min="' + today + '"></div>' +
        '<div class="rv-field"><label>People moving in <span style="font-weight:400;color:#8c887c">(optional)</span></label><input name="occ" type="number" min="1" max="30" inputmode="numeric"></div></div>' +
        '<div class="rv-total"><span>Application fee</span><strong>' + (fee > 0 ? hMoney(fee, p.currency) : "No fee") + "</strong></div>" +
        (p.fee_disclosure ? '<div class="rv-fine">' + esc(p.fee_disclosure) + "</div>" : "") +
        '<button type="submit" class="rv-btn">' + esc(btnText) + "</button>" +
        '<div class="rv-msg"></div>' +
        '<div class="rv-note">🔒 Please don’t enter SSNs or ID numbers here' + (fee > 0 ? " &middot; payment details show right after you submit" : "") + "</div></form>";
      var form = el.querySelector("form"), eventId = uuid(), started = false, busy = false;
      var back = el.querySelector(".rv-back"); if (back) back.addEventListener("click", function () { showList(""); });
      form.addEventListener("focusin", function () {
        if (started || preview) return; started = true;
        hTrack("application_start", product.id, p);
        hPx("InitiateCheckout", { content_ids: [p.id], content_name: p.title, value: fee, currency: p.currency });
      });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (busy) return; // double taps
        var f = form.elements, msg = el.querySelector(".rv-msg"), btn = el.querySelector(".rv-btn");
        function fail(t) { msg.textContent = t; msg.classList.add("on"); }
        msg.classList.remove("on");
        var name = f.name.value.trim(), phone = f.phone.value.trim(), email = f.email.value.trim();
        if (!name) return fail("Please enter your full name.");
        if (!phone && !email) return fail("Please enter a phone number or an email address.");
        if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("That email address doesn’t look right.");
        if (preview) return fail("Preview mode — applications are not sent.");
        busy = true; btn.disabled = true; var old = btn.textContent; btn.textContent = "Submitting…";
        hCall({
          action: "public_submit", product_id: product.id, property_id: p.id, site_id: site && site.id, site_page_id: d.page && d.page.id,
          applicant_name: name, applicant_phone: phone || undefined, applicant_email: email || undefined,
          desired_move_in: f.move.value || undefined, occupants: f.occ.value ? Number(f.occ.value) : undefined, answers: {}, event_id: eventId, fbclid: attr("fbclid")
        }).then(function (r) {
          hPx("Lead", { content_ids: [p.id], content_name: p.title, value: fee, currency: p.currency }, { eventID: eventId });
          hThanks(el, r);
        }).catch(function (err) {
          busy = false; btn.disabled = false; btn.textContent = old;
          fail(/^(request_failed|bad_|not_found)/.test(err.message) ? "Something went wrong, please try again." : err.message);
        });
      });
    }
    if (h.property) showProperty(h.property, false);
    else if (h.properties.length === 1 && !h.notice) showProperty(h.properties[0], false);
    else showList(h.notice);
  }
  // Inline thank-you / payment screen for a rental application
  function hThanks(el, r) {
    var fee = (r.fee && Number(r.fee.amount)) || 0, cur = (r.fee && r.fee.currency) || (r.property && r.property.currency), pay = r.pay || null, phone = hPhone(r.contact_phone);
    var ptitle = (r.property && r.property.title) || "the property", rows = "", btns = "";
    var text = "Thank you. Your application for " + ptitle + " has been submitted." + (fee > 0 ? " Pay the application fee below, then " + (phone ? "call or text your receipt to the property manager." : "send your receipt to the property manager.") : " No application fee is due. The property manager will be in touch.");
    rows += '<div class="r"><span>Property</span><b>' + esc(ptitle) + "</b></div>";
    rows += '<div class="r"><span>Application fee</span><b>' + (fee > 0 ? hMoney(fee, cur) : "No fee due") + "</b></div>";
    if (fee > 0 && pay) {
      if (pay.bank_name) rows += '<div class="r"><span>Bank</span><b>' + esc(pay.bank_name) + "</b></div>";
      if (pay.account_number) rows += '<div class="r"><span>Account number</span><b class="acct">' + esc(pay.account_number) + "</b></div>";
      if (pay.account_name) rows += '<div class="r"><span>Account name</span><b>' + esc(pay.account_name) + "</b></div>";
      rows += '<div class="r"><span>Reference</span><b>' + esc(pay.reference_to_use || r.ref) + "</b></div>";
      if (pay.instructions) rows += '<div style="font-size:13px;color:#6a675d;margin-top:6px;white-space:pre-wrap">' + esc(pay.instructions) + "</div>";
      if (pay.account_number) rows += '<button type="button" data-copy="' + esc(pay.account_number) + '">Copy account number</button>';
      if (hHttps(pay.payment_link_url)) btns += '<a class="rv-lbtn" target="_blank" rel="noopener" href="' + esc(hHttps(pay.payment_link_url)) + '">Pay online</a>';
    } else if (fee > 0) {
      rows += '<div style="font-size:13px;color:#6a675d;margin-top:6px">The property manager will contact you with payment details.</div>';
    }
    if (r.fee && r.fee.disclosure) rows += '<div style="font-size:12.5px;color:#8c887c;margin-top:10px">' + esc(r.fee.disclosure) + "</div>";
    if (phone) {
      btns += '<a class="rv-lbtn" href="tel:' + esc(phone) + '">Call ' + esc(r.contact_phone) + "</a>";
      if (fee > 0) btns += '<a class="rv-lbtn ghost" href="sms:' + esc(phone) + "?&body=" + encodeURIComponent("Hi, I applied for " + ptitle + " and have paid the application fee. Reference " + r.ref) + '">Text receipt</a>';
    }
    el.innerHTML = '<div class="rv-thanks"><div class="rv-check">✓</div><h2>Application received</h2><p>' + esc(text) + '</p><div class="rv-bank">' + rows + "</div>" + btns + (r.emailed ? '<p style="font-size:13px;color:#6a675d;margin-top:10px">We’ve also emailed you these payment details and your reference. Check your spam folder if you don’t see it.</p>' : "") + '<div class="rv-ref">Reference: ' + esc(r.ref) + "</div></div>";
    wireCopy(el);
    try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
  }
  /* ---------- Housing: tour booking ----------
     <div data-rv-tour></div>  (optional: data-rv-property="<slug>", data-rv-apply="#application", data-rv-title, data-rv-button, data-rv-accent)
     Fixed slots come from the project (mcp-housing public_tour_slots). The visitor picks a home, a day and a time, then leaves a name + phone.
     After booking, a "Now apply" button points at data-rv-apply so tour -> application is one flow. */
  function tMonth(d) { return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(d.slice(5, 7)) - 1]; }
  function tDow(d) { return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(d + "T12:00:00Z").getUTCDay()]; }
  function tClock(t) { var h = Number(t.slice(0, 2)); return (h % 12 || 12) + ":" + t.slice(3) + (h < 12 ? " AM" : " PM"); }
  function mountTour(el, d, opts) {
    var p0 = d && d.product; if (!p0) return;
    opts = opts || {};
    hDetect(p0.id, el.dataset.rvProperty || params.get("property")).then(function (h) {
      if (!h) { if (opts.preview) el.innerHTML = '<div class="rv-empty">Tour form &mdash; shows on housing projects.</div>'; return; }
      var ds = el.dataset, site = d.site, product = d.product;
      hStyle(); el.classList.add("rv-form");
      if (ds.rvAccent) { el.style.setProperty("--rv-accent", ds.rvAccent); el.style.setProperty("--rv-accent-dk", ds.rvAccent); el.style.setProperty("--rv-accent-bg", ds.rvAccent + "1a"); }
      if (ds.rvRadius) el.style.setProperty("--rv-radius", ds.rvRadius + "px");
      var title = ds.rvTitle != null ? ds.rvTitle : "Book a free tour", btnText = ds.rvButton || "Book my tour", applyHref = ds.rvApply || "#application";
      var st = { prop: h.property || (h.properties.length === 1 ? h.properties[0] : null), date: null, time: null, slots: null, loading: false, err: "" };
      var pill = function (on, dis) { return "border:1.5px solid " + (on ? "var(--rv-accent,#1a7f5a)" : "var(--rv-border,#ddd)") + ";background:" + (on ? "var(--rv-accent-bg,#e6f4ee)" : "#fff") + ";border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;cursor:" + (dis ? "not-allowed" : "pointer") + ";" + (dis ? "opacity:.4;text-decoration:line-through;" : ""); };
      function loadSlots() {
        st.slots = null; st.date = null; st.time = null; st.err = "";
        if (!st.prop) return draw();
        if (opts.preview) { // sample slots so the builder preview looks right
          var base = new Date(); st.slots = { days: [1, 2, 3, 4, 5].map(function (i) { var x = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + i)).toISOString().slice(0, 10); return { date: x, times: ["10:00", "12:00", "14:00", "16:00"].map(function (t) { return { time: t, full: false }; }) }; }) };
          return draw();
        }
        st.loading = true; draw();
        hCall({ action: "public_tour_slots", product_id: product.id, property_id: st.prop.id })
          .then(function (r) { st.slots = r; }).catch(function (e) { st.err = /^(request_failed|bad_|not_found)/.test(e.message) ? "Tours can't be booked right now." : e.message; })
          .then(function () { st.loading = false; draw(); });
      }
      function draw() {
        var keep = {}, f0 = el.querySelector("form"); if (f0) ["name", "phone", "email"].forEach(function (n) { keep[n] = f0.elements[n].value; });
        var many = h.properties.length > 4, groups = {};
        if (many) h.properties.forEach(function (p, i) { var k = p.city || "Other"; (groups[k] = groups[k] || []).push({ p: p, i: i }); });
        var picker = !st.prop && many ? '<div class="rv-field"><label for="rv-tp">Which home do you want to tour?</label><select id="rv-tp" style="width:100%;padding:14px;border:1.5px solid var(--rv-border,#ddd);border-radius:var(--rv-radius,12px);font:inherit;font-size:16px;background:#fff"><option value="">Select a home…</option>' +
          Object.keys(groups).map(function (c) { return '<optgroup label="' + esc(c) + '">' + groups[c].map(function (x) { return '<option value="' + x.i + '">' + esc(x.p.title) + " — " + hMoney(x.p.monthly_rent, x.p.currency) + "/mo</option>"; }).join("") + "</optgroup>"; }).join("") + "</select></div>" :
          !st.prop ? '<p class="rv-sub">Choose a home to tour.</p>' + h.properties.map(function (p, i) { return '<button type="button" class="rv-pick" data-i="' + i + '"><b>' + esc(p.title) + "</b><span>" + hMoney(p.monthly_rent, p.currency) + " / month &middot; " + esc([p.city, p.state].filter(Boolean).join(", ")) + "</span></button>"; }).join("") : "";
        if (!st.prop) { el.innerHTML = '<div class="rv-card">' + (title ? '<h3 class="rv-title">' + esc(title) + "</h3>" : "") + (h.properties.length ? picker : '<p class="rv-sub">No homes are open for tours right now. Please check back soon.</p>') + "</div>"; bindPick(); return; }
        var days = st.slots ? st.slots.days : [], day = days.filter(function (x) { return x.date === st.date; })[0];
        var dayHtml = days.map(function (x) { return '<button type="button" data-date="' + x.date + '" style="' + pill(x.date === st.date) + 'min-width:62px;text-align:center;line-height:1.25"><span style="font-size:11px;opacity:.7">' + tDow(x.date) + '</span><br><b style="font-size:17px">' + Number(x.date.slice(8)) + '</b><br><span style="font-size:11px;opacity:.7">' + tMonth(x.date) + "</span></button>"; }).join("");
        var timeHtml = st.loading ? '<div style="font-size:13px;opacity:.7">Checking free times…</div>' : st.err ? "" : !day ? '<div style="font-size:13px;opacity:.7">Pick a day to see the times.</div>' : day.times.map(function (x) { return '<button type="button" ' + (x.full ? "disabled" : 'data-time="' + x.time + '"') + ' style="' + pill(x.time === st.time, x.full) + '">' + tClock(x.time) + "</button>"; }).join("");
        el.innerHTML = '<form class="rv-card" novalidate>' +
          (!h.property && h.properties.length > 1 ? '<button type="button" class="rv-back">&larr; All homes</button>' : "") +
          (title ? '<h3 class="rv-title">' + esc(title) + "</h3>" : "") +
          '<div class="rv-prop"><div><b>' + esc(st.prop.title) + '</b><div style="font-size:12.5px;color:var(--rv-muted)">' + esc([st.prop.city, st.prop.state].filter(Boolean).join(", ")) + "</div></div><strong>" + hMoney(st.prop.monthly_rent, st.prop.currency) + "/mo</strong></div>" +
          (st.err ? '<div class="rv-fine" style="margin:0 0 12px">' + esc(st.err) + "</div>" : '<div class="rv-field"><label>Day</label><div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px">' + (dayHtml || '<span style="font-size:13px;opacity:.7">Loading…</span>') + "</div></div>" +
            '<div class="rv-field"><label>Time</label><div style="display:flex;flex-wrap:wrap;gap:8px">' + timeHtml + "</div></div>") +
          '<div class="rv-field"><label>Your name</label><input name="name" autocomplete="name" required></div>' +
          '<div class="rv-row"><div class="rv-field"><label>Mobile number</label><input name="phone" type="tel" autocomplete="tel" inputmode="tel" required></div>' +
          '<div class="rv-field"><label>Email</label><input name="email" type="email" autocomplete="email" required></div></div>' +
          '<button type="submit" class="rv-btn">' + esc(btnText) + "</button><div class=\"rv-msg\"></div>" +
          '<div class="rv-note">Free, no obligation. We only use your number to confirm your tour.</div></form>';
        var f = el.querySelector("form"); ["name", "phone", "email"].forEach(function (n) { if (keep[n]) f.elements[n].value = keep[n]; });
        var back = el.querySelector(".rv-back"); if (back) back.addEventListener("click", function () { st.prop = null; draw(); });
        el.querySelectorAll("[data-date]").forEach(function (b) { b.addEventListener("click", function () { st.date = b.dataset.date; st.time = null; draw(); }); });
        el.querySelectorAll("[data-time]").forEach(function (b) { b.addEventListener("click", function () { st.time = b.dataset.time; el.querySelectorAll("[data-time]").forEach(function (x) { x.setAttribute("style", pill(x === b, false)); }); }); });
        var eventId = st.eid || (st.eid = uuid()), busy = false;
        f.addEventListener("submit", function (e) {
          e.preventDefault(); if (busy) return;
          var m = el.querySelector(".rv-msg"), btn = el.querySelector(".rv-btn"), q = f.elements;
          function fail(t) { m.textContent = t; m.classList.add("on"); }
          m.classList.remove("on");
          if (!st.date || !st.time) return fail("Please choose a day and a time.");
          var name = q.name.value.trim(), phone = q.phone.value.trim(), email = q.email.value.trim();
          if (!name) return fail("Please enter your name.");
          if (phone.replace(/\D/g, "").length < 10) return fail("Please enter a valid mobile number.");
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Please enter a valid email so we can send your confirmation and the link to apply.");
          if (opts.preview) return fail("Preview mode — tours are not sent.");
          busy = true; btn.disabled = true; var old = btn.textContent; btn.textContent = "Booking…";
          hCall({ action: "public_tour", product_id: product.id, property_id: st.prop.id, site_id: site && site.id, site_page_id: d.page && d.page.id,
            visitor_name: name, visitor_phone: phone, visitor_email: email || undefined, tour_date: st.date, tour_time: st.time, event_id: eventId, fbclid: attr("fbclid") })
            .then(function (r) {
              hPx("Schedule", { content_ids: [st.prop.id], content_name: st.prop.title, content_type: "home_listing" }, { eventID: eventId });
              /* A tour request is the lead: also send the standard Lead event so ads can optimise for it. */
              hPx("Lead", { content_ids: [st.prop.id], content_name: st.prop.title, content_type: "home_listing" }, { eventID: eventId + "-lead" });
              tThanks(r);
            }).catch(function (err) {
              busy = false; btn.disabled = false; btn.textContent = old;
              fail(/^(request_failed|bad_|not_found)/.test(err.message) ? "Something went wrong, please try again." : err.message);
              if (/taken|available/i.test(err.message)) loadSlots();
            });
        });
      }
      function bindPick() {
        var tp = el.querySelector("#rv-tp");
        if (tp) tp.addEventListener("change", function () { if (tp.value === "") return; st.prop = h.properties[Number(tp.value)]; if (!opts.preview) hTrack("property_view", product.id, st.prop); loadSlots(); });
        el.querySelectorAll(".rv-pick").forEach(function (b) { b.addEventListener("click", function () { st.prop = h.properties[Number(b.getAttribute("data-i"))]; if (!opts.preview) hTrack("property_view", product.id, st.prop); loadSlots(); }); }); }
      function tThanks(r) {
        var phone = hPhone(r.contact_phone), when = tDow(r.tour_date) + " " + tMonth(r.tour_date) + " " + Number(r.tour_date.slice(8)) + " at " + tClock(r.tour_time);
        el.innerHTML = '<div class="rv-thanks"><div class="rv-check">✓</div><h2>Tour requested</h2><p>' + esc((r.property && r.property.title) || "Your tour") + " &middot; " + esc(when) + ". We’ll text you to confirm.</p>" +
          (r.flow === "tour" ? "" : '<p style="font-size:13.5px;color:#6a675d">Love it? Apply now to hold your spot.</p>' +
          '<a class="rv-lbtn" href="' + esc(applyHref) + '">Apply for this home</a>') + (r.emailed ? '<p style="font-size:13.5px;color:#6a675d">We’ve emailed you a confirmation' + (r.flow === "tour" ? " with the link to apply" : "") + ". Check your spam folder if you don’t see it.</p>" : "") + (phone ? '<a class="rv-lbtn ghost" href="tel:' + esc(phone) + '">Call ' + esc(r.contact_phone) + "</a>" : "") +
          '<div class="rv-ref">Reference: ' + esc(r.ref) + "</div></div>";
        try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
      }
      if (st.prop) { if (!opts.preview) hTrack("property_view", product.id, st.prop); loadSlots(); } else draw();
    });
  }
  // Entry point used by mountAll: housing projects get the rental application, everything else the order form.

  // ── Booking form: pick a service, a date and a free time, then book (and pay online when the seller allows it) ──
  function mountBooking(el, d, opts, product) {
    var site = d.site, cfg = product.booking_settings || {};
    var svcs = (Array.isArray(cfg.services) ? cfg.services : []).filter(function (x) { return x && x.name; });
    if (!svcs.length) { el.innerHTML = '<div class="rv-empty">Booking form &mdash; add at least one service in the product settings.</div>'; return; }
    var off = Number(cfg.utc_offset_min == null ? 60 : cfg.utc_offset_min), step = Math.max(5, Number(cfg.step_min) || 30), cap = Math.max(1, Number(cfg.capacity) || 1);
    var days = Array.isArray(cfg.days) ? cfg.days.map(Number) : [1, 2, 3, 4, 5, 6], adv = Math.min(60, Number(cfg.advance_days || 30)), lead = Number(cfg.lead_hours == null ? 2 : cfg.lead_hours);
    function tm(v, def) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(v || def)); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; }
    var openM = tm(cfg.open, "09:00"), closeM = tm(cfg.close, "18:00");
    var onlineOk = !!product.accept_online && (!product.currency || product.currency === "NGN");
    var st = { svc: svcs[0], date: null, time: null, taken: [], loading: false };
    var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    function p2(n) { return (n < 10 ? "0" : "") + n; }
    function dateList() {
      var nl = new Date(Date.now() + off * 60000), out = [];
      for (var i = 0; i <= adv && out.length < 28; i++) {
        var dt = new Date(Date.UTC(nl.getUTCFullYear(), nl.getUTCMonth(), nl.getUTCDate() + i));
        if (days.indexOf(dt.getUTCDay()) < 0) continue;
        out.push({ key: dt.getUTCFullYear() + "-" + p2(dt.getUTCMonth() + 1) + "-" + p2(dt.getUTCDate()), dow: DOW[dt.getUTCDay()], day: dt.getUTCDate(), mon: MON[dt.getUTCMonth()] });
      }
      return out;
    }
    function toUtc(key, mins) { var a = key.split("-"); return Date.UTC(Number(a[0]), Number(a[1]) - 1, Number(a[2]), 0, mins) - off * 60000; }
    function dur() { return Math.max(10, Number(st.svc.duration_min) || 60); }
    function slots() {
      if (!st.date) return [];
      var out = [];
      for (var m = openM; m + dur() <= closeM; m += step) {
        var s0 = toUtc(st.date, m), e0 = s0 + dur() * 60000;
        if (s0 < Date.now() + lead * 3600000) continue;
        var busy = st.taken.filter(function (t) { return t.s < e0 && t.e > s0; }).length >= cap;
        out.push({ m: m, ms: s0, busy: busy, label: p2(Math.floor(m / 60) % 24) + ":" + p2(m % 60) });
      }
      return out;
    }
    function loadTaken() {
      if (!st.date || opts.preview) { st.taken = []; draw(); return; }
      st.loading = true; draw();
      var from = new Date(toUtc(st.date, 0) - 86400000).toISOString(), to = new Date(toUtc(st.date, 0) + 2 * 86400000).toISOString();
      fetch(SUPABASE_URL + "/rest/v1/rpc/rv_booking_taken", { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON }, body: JSON.stringify({ p_product: product.id, p_from: from, p_to: to }) })
        .then(function (r) { return r.json(); }).then(function (rows) {
          st.taken = (Array.isArray(rows) ? rows : []).map(function (x) { return { s: new Date(x.starts_at).getTime(), e: new Date(x.ends_at).getTime() }; });
        }).catch(function () { st.taken = []; }).then(function () { st.loading = false; draw(); });
    }
    var chip = function (on, dis) { return "border:1.5px solid " + (on ? "var(--rv-accent,#1a7f5a)" : "var(--rv-border,#ddd)") + ";background:" + (on ? "var(--rv-accent-bg,#e6f4ee)" : "#fff") + ";border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;cursor:" + (dis ? "not-allowed" : "pointer") + ";" + (dis ? "opacity:.4;text-decoration:line-through;" : ""); };
    var msgEl = null;
    function draw() {
      var keep = {}; var f0 = el.querySelector("form"); if (f0) ["name", "phone", "email", "notes", "payment"].forEach(function (n) { if (f0.elements[n]) keep[n] = f0.elements[n].value; });
      var ds = dateList(), sl = slots();
      var svcHtml = svcs.map(function (x) { return '<button type="button" data-svc="' + esc(x.id) + '" style="' + chip(x.id === st.svc.id) + 'text-align:left;display:flex;flex-direction:column;gap:2px"><b>' + esc(x.name) + '</b><span style="font-size:12px;opacity:.8">' + (Number(x.duration_min) || 60) + " min · " + fmt(Number(x.price) || 0, product.currency) + "</span></button>"; }).join("");
      var dateHtml = ds.map(function (x) { return '<button type="button" data-date="' + x.key + '" style="' + chip(x.key === st.date) + 'min-width:62px;text-align:center;line-height:1.25"><span style="font-size:11px;opacity:.7">' + x.dow + '</span><br><b style="font-size:17px">' + x.day + '</b><br><span style="font-size:11px;opacity:.7">' + x.mon + "</span></button>"; }).join("");
      var timeHtml = !st.date ? '<div style="font-size:13px;opacity:.7">Pick a date to see the free times.</div>' : st.loading ? '<div style="font-size:13px;opacity:.7">Checking free times…</div>' : sl.length ? sl.map(function (x) { return '<button type="button" ' + (x.busy ? "disabled" : 'data-time="' + x.m + '"') + ' style="' + chip(String(x.m) === String(st.time), x.busy) + '">' + x.label + "</button>"; }).join("") : '<div style="font-size:13px;opacity:.7">No free times on this day. Please pick another date.</div>';
      var payOpts = (onlineOk ? "<option>Pay online</option>" : "") + "<option>Pay at the appointment</option>";
      el.innerHTML = '<form novalidate>' +
        '<div class="rv-field"><label>Service</label><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px">' + svcHtml + "</div></div>" +
        '<div class="rv-field"><label>Date</label><div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px">' + dateHtml + "</div></div>" +
        '<div class="rv-field"><label>Time</label><div style="display:flex;flex-wrap:wrap;gap:8px">' + timeHtml + "</div></div>" +
        '<div class="rv-field"><label>Your name</label><input name="name" autocomplete="name" placeholder="Full name" required></div>' +
        '<div class="rv-field"><label>Phone number</label><input name="phone" type="tel" autocomplete="tel" placeholder="080..." required></div>' +
        '<div class="rv-field"><label>Email</label><input name="email" type="email" autocomplete="email" placeholder="you@email.com" required></div>' +
        '<div class="rv-field"><label>Anything we should know? <span style="font-weight:400;color:#8c887c">(optional)</span></label><input name="notes" placeholder=""></div>' +
        '<div class="rv-field"><label>Payment</label><select name="payment">' + payOpts + "</select></div>" +
        '<div class="rv-total"><span>' + esc(st.svc.name) + '</span><strong class="rv-tot">' + fmt(Number(st.svc.price) || 0, product.currency) + "</strong></div>" +
        '<button type="submit" class="rv-btn">' + (onlineOk ? "Book and pay" : "Book appointment") + "</button>" +
        '<div class="rv-msg"></div><div class="rv-note">🔒 Your details are kept private</div></form>';
      var f = el.querySelector("form"); msgEl = el.querySelector(".rv-msg");
      Object.keys(keep).forEach(function (n) { if (f.elements[n]) f.elements[n].value = keep[n]; });
      el.querySelectorAll("[data-svc]").forEach(function (b) { b.addEventListener("click", function () { st.svc = svcs.filter(function (x) { return String(x.id) === b.dataset.svc; })[0] || st.svc; st.time = null; draw(); }); });
      el.querySelectorAll("[data-date]").forEach(function (b) { b.addEventListener("click", function () { st.date = b.dataset.date; st.time = null; loadTaken(); }); });
      el.querySelectorAll("[data-time]").forEach(function (b) { b.addEventListener("click", function () { st.time = b.dataset.time; var all = el.querySelectorAll("[data-time]"); all.forEach(function (x) { x.setAttribute("style", chip(x === b, false)); }); }); });
      if (!opts.preview) f.addEventListener("focusin", function () { if (st.__ft) return; st.__ft = true; track("form_start", site && site.id, d.page && d.page.slug); });
      f.addEventListener("submit", submit);
    }
    function say(t) { if (msgEl) { msgEl.textContent = t; msgEl.classList.add("on"); } }
    function submit(e) {
      e.preventDefault();
      var f = el.querySelector("form").elements, btn = el.querySelector(".rv-btn");
      if (msgEl) msgEl.classList.remove("on");
      var name = f.name.value.trim(), phone = f.phone.value.trim(), email = f.email.value.trim();
      if (!st.date || st.time == null) return say("Please choose a date and a time.");
      if (!name || !phone || !email) return say("Please fill in your name, phone number and email.");
      if (phone.replace(/\D/g, "").length < 10) return say("Please enter a valid phone number.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say("Please enter a valid email address.");
      if (opts.preview) return say("Preview mode — bookings are not sent.");
      var payment = f.payment.value, eventId = uuid(), ref = eventId.slice(0, 8).toUpperCase(), startMs = toUtc(st.date, Number(st.time)), price = Number(st.svc.price) || 0;
      var thanksUrl = global.location.origin + (site.thanks_slug != null ? "/s/" + site.slug + (site.thanks_slug ? "/" + site.thanks_slug : "") : global.location.pathname) + "?ref=" + ref + "&paid=1";
      var payload = {
        event_id: eventId, customer_name: name, phone: phone, email: email, customer_address: "Booking - no delivery", customer_city: "-", customer_state: "-", customer_country: "NG",
        payment_method: payment === "Pay online" ? "Pay online" : "Pay at the appointment", product_id: product.id, product_name: product.product_name + " - " + st.svc.name, quantity: 1, order_value_naira: price, currency: product.currency || "NGN",
        booking: { service_id: st.svc.id, starts_at: new Date(startMs).toISOString(), notes: f.notes.value.trim() },
        site_id: site.id, site_page_id: d.page.id, ad_set_id: attr("asid") || null, creative_id: attr("crid") || null, buyer: attr("buyer"), fbclid: attr("fbclid"), ad_id: attr("ad_id"), fbp: cookie("_fbp"), fbc: cookie("_fbc"), sc_click_id: attr("ScCid"), sc_cookie: cookie("_scid"),
        session_key: sessionKey(), mas: attr("mas"), mcm: attr("mcm"), mpl: attr("mpl"), return_url: payment === "Pay online" ? thanksUrl : undefined
      };
      btn.disabled = true; var old = btn.textContent; btn.textContent = "Booking…";
      fetch(SUPABASE_URL + "/functions/v1/receive-order", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + ANON }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res.error) throw new Error(res.error);
          sset("rv_last_ref", ref); sset("rv_last_value", String(price)); sset("rv_last_payment", payment);
          if (res.pay_url) { global.location.href = res.pay_url; return; }
          track("order", site && site.id, d.page && d.page.slug);
          if (site.purchase_event === "submit") firePurchase(price, product.currency || "NGN", eventId, payload.product_name, 1);
          if (site.thanks_slug != null) { global.location.href = "/s/" + site.slug + (site.thanks_slug ? "/" + site.thanks_slug : "") + "?ref=" + ref; return; }
          var when = new Date(startMs + off * 60000), dow = DOW[when.getUTCDay()] + " " + when.getUTCDate() + " " + MON[when.getUTCMonth()] + ", " + p2(when.getUTCHours()) + ":" + p2(when.getUTCMinutes());
          el.innerHTML = '<div class="rv-thanks"><div class="rv-check">✓</div><h2>You are booked!</h2><p>' + esc(st.svc.name) + " · " + esc(dow) + ". We have your details and will message you on WhatsApp to confirm. Your booking reference is <b>" + esc(ref) + "</b>.</p></div>";
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        })
        .catch(function (err) { say(err.message || "Something went wrong, please try again."); btn.disabled = false; btn.textContent = old; if (/taken|available|soon/i.test(err.message || "")) loadTaken(); });
    }
    draw();
  }
  function mountForm(el, d, opts) {
    var p = d && d.product;
    if (p && p.is_service) {
      hDetect(p.id, el.dataset.rvProperty || params.get("property")).then(function (h) {
        if (h) mountHousing(el, d, h, opts || {}); else mountOrderForm(el, d, opts);
      });
      return;
    }
    mountOrderForm(el, d, opts);
  }

  // Tell every pixel the customer installed about the purchase. The value is the price of the package they picked.
  function firePurchase(value, cur, eventId, name, qty) {
    var any = false;
    try { if (typeof global.fbq === "function") { global.fbq("track", "Purchase", { value: value, currency: cur, content_name: name, num_items: qty }, { eventID: eventId }); any = true; } } catch (e) {}
    try { if (typeof global.snaptr === "function") { global.snaptr("track", "PURCHASE", { price: value, currency: cur, transaction_id: eventId, client_dedup_id: eventId, item_ids: [name], number_items: qty }); any = true; } } catch (e) {}
    try { if (global.ttq && typeof global.ttq.track === "function") { global.ttq.track("CompletePayment", { value: value, currency: cur, content_type: "product", content_name: name, quantity: qty }, { event_id: eventId }); any = true; } } catch (e) {}
    try { if (typeof global.gtag === "function") { global.gtag("event", "purchase", { transaction_id: eventId, value: value, currency: cur, items: [{ item_name: name, quantity: qty, price: value }] }); any = true; } } catch (e) {}
    try { if (global.dataLayer && typeof global.dataLayer.push === "function") { global.dataLayer.push({ event: "purchase", ecommerce: { transaction_id: eventId, value: value, currency: cur, items: [{ item_name: name, quantity: qty }] } }); any = true; } } catch (e) {}
    try { if (typeof global.clarity === "function") { global.clarity("event", "purchase"); any = true; } } catch (e) {}
    try { if (typeof global.hj === "function") { global.hj("event", "purchase"); any = true; } } catch (e) {}
    return any;
  }
  function bankHtml(product, value, payment, ref) {
    if (!product || !product.bank_account_number || !/bank/i.test(payment || "")) return "";
    var wa = String(product.whatsapp_number || "").replace(/\D/g, "");
    return '<div class="rv-bank">' +
      '<div class="r"><span>Amount</span><b>' + fmt(value, product.currency) + "</b></div>" +
      (product.bank_name ? '<div class="r"><span>Bank</span><b>' + esc(product.bank_name) + "</b></div>" : "") +
      '<div class="r"><span>Account number</span><b class="acct">' + esc(product.bank_account_number) + "</b></div>" +
      (product.bank_account_name ? '<div class="r"><span>Account name</span><b>' + esc(product.bank_account_name) + "</b></div>" : "") +
      '<div class="r"><span>Reference</span><b>' + esc(ref) + "</b></div>" +
      (product.payment_note ? '<div style="font-size:13px;color:#6a675d;margin-top:6px">' + esc(product.payment_note) + "</div>" : "") +
      '<button type="button" data-copy="' + esc(product.bank_account_number) + '">Copy account number</button>' +
      (wa ? '<a class="wa" target="_blank" rel="noopener" href="https://wa.me/' + wa + "?text=" + encodeURIComponent("Hi, I have paid. Reference " + ref) + '">Send payment proof on WhatsApp</a>' : "") +
      "</div>";
  }
  function wireCopy(scope) {
    scope.querySelectorAll("[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () { try { navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied ✓"; } catch (e) {} });
    });
  }
  // Inline thank-you (used when the site has no thank-you page)
  function showThanks(el, d, ref, value, payment) {
    var bank = bankHtml(d.product, value, payment, ref);
    el.innerHTML = '<div class="rv-thanks"><div class="rv-check">✓</div><h2>' + (bank ? "Almost done — make your payment" : "Order received!") + "</h2>" +
      "<p>" + (bank ? "Transfer " + fmt(value, d.product.currency) + " to the account below, then send your payment screenshot on WhatsApp." : "Thank you. Our team will call you shortly to confirm your order and delivery details.") + "</p>" + bank + '<div class="rv-ref">Reference: ' + esc(ref) + "</div></div>";
    wireCopy(el);
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  // Bank card element on a thank-you page
  function mountBank(el, d, opts) {
    opts = opts || {};
    var ref = params.get("ref") || sget("rv_last_ref") || (opts.preview ? "A1B2C3D4" : "");
    var value = Number(sget("rv_last_value") || (d.product && d.product.default_order_value_naira) || 0);
    var payment = sget("rv_last_payment") || (d.product && d.product.is_service ? "Bank transfer" : (opts.preview ? "Bank transfer" : ""));
    el.innerHTML = bankHtml(d.product, value, payment, ref) || (opts.preview ? '<div class="rv-empty">Bank details card — shows when the customer pays by bank transfer.</div>' : "");
    wireCopy(el);
  }

  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function fmtDate(f, off) {
    var d = new Date(Date.now() + (off || 0) * 86400000), p2 = function (n) { return (n < 10 ? "0" : "") + n; }, h12 = d.getHours() % 12 || 12;
    return String(f).replace(/[DlMFdjYHhiA]/g, function (c) { return { D: DAYS[d.getDay()].slice(0, 3), l: DAYS[d.getDay()], M: MONTHS[d.getMonth()].slice(0, 3), F: MONTHS[d.getMonth()], d: p2(d.getDate()), j: d.getDate(), Y: d.getFullYear(), H: p2(d.getHours()), h: p2(h12), i: p2(d.getMinutes()), A: d.getHours() < 12 ? "AM" : "PM" }[c]; });
  }
  // Mount every dynamic element inside a root
  function mountAll(root, d, opts) {
    // Live pages are rendered by the site renderer (not site.html): count the visit and start the recorder here.
    try {
      if (!(opts && opts.preview) && d && d.site && d.site.id && !global.__rvViewed && !global.RV_REC) {
        global.__rvViewed = true;
        track("view", d.site.id, d.page && d.page.slug);
        global.RV_REC = { site: d.site.id, page: d.page && d.page.slug };
        var rs = document.createElement("script"); rs.src = "/rv/rec.js?v=7"; rs.async = true; document.head.appendChild(rs);
      }
    } catch (e) {}
    root.querySelectorAll("[data-rv-form]").forEach(function (el) { mountForm(el, d, opts); });
    root.querySelectorAll("[data-rv-tour]").forEach(function (el) { mountTour(el, d, opts); });
    root.querySelectorAll("[data-rv-bank]").forEach(function (el) { mountBank(el, d, opts); });
    root.querySelectorAll("[data-rv-ref]").forEach(function (el) { el.textContent = sget("rv_last_ref") || (opts && opts.preview ? "A1B2C3D4" : ""); });
    // thank-you page: count the Purchase that the order form stored (once)
    try {
      var pend = global.sessionStorage.getItem("rv_pending_purchase");
      if (pend && d && d.page && d.page.kind === "thanks" && !(opts && opts.preview)) {
        var pp = JSON.parse(pend); global.sessionStorage.removeItem("rv_pending_purchase");
        if (!pp.site || !d.site || pp.site === d.site.id) firePurchase(pp.value, pp.cur, pp.eventId, pp.name, pp.qty);
      }
    } catch (e) {}
    root.querySelectorAll("[data-rv-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
    root.querySelectorAll("[data-rv-date]").forEach(function (el) { el.textContent = fmtDate(el.getAttribute("data-rv-fmt") || "D, d M", parseInt(el.getAttribute("data-rv-date"), 10) || 0); });
    // package buttons ([data-rv-tier="1" or a package name]) pre-select that package in the order form
    if (!global.__rvTierWired) {
      global.__rvTierWired = true;
      document.addEventListener("click", function (e) {
        var t = e.target.closest && e.target.closest("[data-rv-tier]"); if (!t) return;
        var form = document.querySelector("[data-rv-form]"); if (!form) return;
        var pick = String(t.getAttribute("data-rv-tier")), tiers = form.querySelectorAll(".rv-tier"), hit = null;
        if (/^\d+$/.test(pick)) hit = tiers[parseInt(pick, 10) - 1]; else tiers.forEach(function (x) { if (!hit && x.textContent.toLowerCase().indexOf(pick.toLowerCase()) > -1) hit = x; });
        if (hit) { hit.__fromCard = true; hit.click(); }
      });
    }
  }

  global.RV = { SUPABASE_URL: SUPABASE_URL, ANON: ANON, esc: esc, fmt: fmt, mountForm: mountForm, mountBank: mountBank, mountAll: mountAll, sget: sget, sset: sset, params: params };
})(window);
