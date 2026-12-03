// Festive email template for Revora. Pure function: (occasion, ctx) -> { subject, html, text }.
// Email-safe: tables, inline styles, 600px, no scripts. Logo/links are absolute URLs.
export function renderHolidayEmail(o, c) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const base = c.baseUrl, name = c.firstName ? esc(c.firstName) : "there";
  const logo = c.logoUrl || `${base}/images/brands/revora-logo-${o.xmas ? "xmas-" : ""}192.png`;
  const a = o.accent || "#1f5fe0", a2 = o.accent2 || "#1a49b8";
  const subject = c.firstName ? o.subject.replace("{name}", c.firstName) : o.subject.replace(", {name}", "").replace("{name}, ", "").replace("{name}", "there");
  const paras = o.body.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#2b3445">${esc(p)}</p>`).join("");
  const tips = (o.tips || []).map((t) => `<tr><td width="28" valign="top" style="padding:6px 0;font-size:18px">${t[0]}</td><td style="padding:6px 0;font-size:15px;line-height:1.5;color:#2b3445"><b>${esc(t[1])}</b><br><span style="color:#5b6577">${esc(t[2])}</span></td></tr>`).join("");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head><body bgcolor="#eef1f7" style="margin:0;background:#eef1f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef1f7" style="background-color:#eef1f7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:18px;overflow:hidden">
<tr><td align="center" bgcolor="${a}" style="background-color:${a};background-image:linear-gradient(135deg,${a},${a2});padding:34px 24px 30px">
  <img src="${logo}" width="84" height="84" alt="Revora" style="display:block;border:0;margin:0 auto 14px">
  <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#cfe0ff;font-weight:600">${esc(o.kicker)}</div>
  <div style="font-size:30px;line-height:1.2;font-weight:800;color:#ffffff;margin-top:8px">${esc(o.headline)}</div>
  ${o.emojis ? `<div style="font-size:26px;margin-top:10px;letter-spacing:6px">${o.emojis}</div>` : ""}
</td></tr>
<tr><td style="padding:30px 32px 8px">
  <p style="margin:0 0 14px;font-size:18px;font-weight:700;color:#10172a">Hi ${name},</p>
  ${paras}
</td></tr>
${tips ? `<tr><td style="padding:4px 32px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f5f8ff" style="background-color:#f5f8ff;border-radius:12px"><tr><td style="padding:14px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tips}</table></td></tr></table></td></tr>` : ""}
${o.after ? `<tr><td style="padding:16px 32px 0"><p style="margin:0;font-size:16px;line-height:1.6;color:#2b3445">${esc(o.after)}</p></td></tr>` : ""}
<tr><td align="center" style="padding:22px 32px 30px">
  <a href="${base}${o.ctaPath || "/dashboard_new.html"}" style="display:inline-block;background-color:${a};color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:10px">${esc(o.cta)}</a>
  <p style="margin:18px 0 0;font-size:15px;color:#5b6577">${esc(o.signoff)}<br><b style="color:#10172a">${o.sig ? esc(o.sig.name) : "The Revora team"}</b>${o.sig ? `<br><span style="font-size:13px;color:#5b6577">${esc(o.sig.title)}</span>` : ""}</p>
</td></tr>
<tr><td bgcolor="#f6f7fb" style="background-color:#f6f7fb;padding:18px 32px;text-align:center;font-size:12px;line-height:1.6;color:#8a93a5">
  You are getting this because you have a Revora account.<br>
  <a href="${c.unsubscribeUrl}" style="color:#8a93a5;text-decoration:underline">${c.unsubLabel || "Unsubscribe"}</a> &middot; <a href="${base}" style="color:#8a93a5">revoracrm.online</a>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${o.headline}\n\nHi ${c.firstName || "there"},\n\n${o.body.join("\n\n")}${(o.tips||[]).length ? "\n\n" + o.tips.map((t) => t[1] + ": " + t[2]).join("\n") : ""}${o.after ? "\n\n" + o.after : ""}\n\n${o.cta}: ${base}${o.ctaPath || "/dashboard_new.html"}\n\n${o.signoff}\n${o.sig ? o.sig.name + ", " + o.sig.title : "The Revora team"}\n\nUnsubscribe: ${c.unsubscribeUrl}`;
  return { subject, html, text };
}

// Occasion presets. Holiday names from the calendar map to one of these (or the generic builder).
export const NEW_MONTH_DEC = {
  xmas: true, kicker: "New month", headline: "Happy New Month! Welcome to the month of Christmas",
  emojis: "🎄 🎁 ✨", subject: "Happy New Month, {name}! Welcome to December 🎄",
  preheader: "December is the biggest buying month of the year. Let's make it your best one.",
  body: [
    "Happy new month, and welcome to the month of Christmas! Thank you for building with Revora this year.",
    "December is the busiest buying season of the year. People are shopping for gifts, travel and parties, so every hour your ads and WhatsApp replies are slow can cost you orders.",
    "Let's make this your best month yet. A few things worth doing this week:",
  ],
  tips: [
    ["🎯", "Refresh your ads", "Add a Christmas offer or a limited-time deal to your best ad."],
    ["💬", "Reply fast", "Turn on your automatic WhatsApp replies so no buyer waits."],
    ["🚚", "Plan deliveries", "Confirm delivery cut-off dates so orders reach customers before Christmas."],
  ],
  cta: "Open my dashboard", signoff: "Wishing you a month of big sales and bigger blessings.",
};
export function genericHoliday(name, date) {
  return {
    kicker: "Public holiday", headline: `Happy ${name}!`, emojis: "🎉",
    subject: `Happy ${name}, {name}!`, preheader: `Wishing you a joyful ${name} from all of us at Revora.`,
    body: [
      `Happy ${name}! Everyone at Revora is wishing you and your family a joyful day.`,
      "If you are taking time off, your automations keep running, so replies and order tracking carry on while you rest.",
    ],
    cta: "Check my dashboard", signoff: "Enjoy the holiday.",
  };
}

// ---- Named holiday presets (matched by the calendar's holiday name) ----
export const PRESETS = {
  "christmas day": { xmas: true, kicker: "Christmas Day", headline: "Merry Christmas!", emojis: "🎄 🎅 🎁",
    subject: "Merry Christmas, {name}! 🎄", preheader: "From all of us at Revora, thank you for this year.",
    body: ["Merry Christmas! Thank you for trusting Revora with your ads and orders this year.",
      "Enjoy the day with your people. Your automations keep working, so replies and order tracking carry on while you rest."],
    cta: "Open my dashboard", signoff: "Wishing you joy, peace and plenty of sales." },
  "boxing day": { xmas: true, kicker: "Boxing Day", headline: "Happy Boxing Day!", emojis: "🎁 ✨",
    subject: "Happy Boxing Day, {name}! 🎁", preheader: "Post-Christmas shoppers are still buying.",
    body: ["Happy Boxing Day! Many buyers keep shopping right after Christmas, so this is a good day to run a deal.",
      "Check your ads and make sure your offer is still live."],
    cta: "Check my ads", signoff: "Rest well and sell well." },
  "new year's day": { xmas: true, kicker: "New Year", headline: "Happy New Year!", emojis: "🎆 🥂 ✨",
    subject: "Happy New Year, {name}! 🎆", preheader: "Here is to a bigger year for your business.",
    body: ["Happy New Year! Thank you for building with Revora. We are excited for what you will sell this year.",
      "A good way to start: set a monthly order target and let your ads and follow-ups work toward it."],
    cta: "Open my dashboard", signoff: "Wishing you your best year yet." },
};
export const CHRISTMAS_EVE = { xmas: true, kicker: "Christmas Eve", headline: "It is Christmas Eve!", emojis: "🎄 ✨",
  subject: "Christmas Eve is here, {name} 🎄", preheader: "Last-minute buyers are shopping right now.",
  body: ["Christmas Eve is here. Last-minute buyers are shopping right now, so keep your ads on and reply to every chat quickly.",
    "Confirm that orders placed today can still be delivered, and tell your customers the cut-off."],
  cta: "Check my ads", signoff: "Wishing you a joyful Christmas." };
export const NEW_YEARS_EVE = { xmas: true, kicker: "New Year's Eve", headline: "Thank you for this year", emojis: "🥂 🎆",
  subject: "Thank you for this year, {name} 🥂", preheader: "One more day, then a brand new year.",
  body: ["Thank you for building with Revora this year. Every order you delivered mattered.",
    "Tomorrow is a new year. Take a few minutes to see what worked this year and plan the next one."],
  cta: "See my results", signoff: "See you in the new year." };
export const BIRTHDAY = { kicker: "Birthday", headline: "Happy Birthday!", emojis: "🎂 🎉",
  subject: "Happy Birthday, {name}! 🎂", preheader: "A little note from the Revora team.",
  body: ["Happy Birthday! The whole Revora team is wishing you a great day and a great year ahead.",
    "Thank you for letting us be part of your business."],
  cta: "Open my dashboard", signoff: "Enjoy your day." };

// ---- Onboarding steps: send once, only while the condition is still true ----
export const ONBOARDING = {
  welcome: { kicker: "Your 7-day free trial is live", headline: "Welcome to Revora", emojis: "👋",
    subject: "Your 7-day Revora trial is live, {name}", preheader: "Five steps to your first order, no developer needed. Reply if you get stuck.",
    body: ["Your free trial has started and it runs for 7 days.",
      "Revora runs your Facebook and Instagram ads, builds your sales page, collects your orders and arranges delivery, all in one place. No web developer needed. This is the quickest way to your first order:"],
    tips: [["1️⃣", "Connect Facebook", "Link your ad account and Page in a few taps."],
      ["2️⃣", "Add your product", "Add the name, price and a few clear photos."],
      ["3️⃣", "Build your sales page", "Revora builds a page that takes orders for you. No WordPress, no developer to pay or wait for."],
      ["4️⃣", "Add your pickup address", "In Settings, so the courier knows where to collect your orders."],
      ["5️⃣", "Launch your first ad", "Revora drafts it, you approve it."]],
    after: "Stuck on anything? Message me on WhatsApp on +234 810 461 1794, or just reply to this email. I read every message.",
    cta: "Get started", signoff: "Glad to have you with us.", sig: { name: "Ndidi ThankGod", title: "Founder, Revora" } },
  trial_ending: { kicker: "Trial update", headline: "Your free trial ends soon", emojis: "⏳",
    subject: "{name}, your Revora trial ends in 2 days", preheader: "Choose a plan so your ads and orders keep running.",
    body: ["Your 7-day free trial ends in about 2 days.",
      "To keep your ads, orders and deliveries running without a break, choose a plan before it ends. It takes a minute, in Settings under Billing.",
      "If you have questions about which plan fits you, message me on WhatsApp on +234 810 461 1794 or reply to this email."],
    cta: "Choose a plan", signoff: "Thank you for trying Revora.", sig: { name: "Ndidi ThankGod", title: "Founder, Revora" } },
  connect_meta: { kicker: "Quick step", headline: "Connect your Facebook", emojis: "🔗",
    subject: "{name}, connect Facebook to start running ads", preheader: "One step stands between you and your first campaign.",
    body: ["You have not connected your Facebook account yet. Until you do, Revora cannot run ads or read your results.",
      "It takes about a minute. Connect from Settings and pick your ad account and Page."],
    cta: "Connect Facebook", signoff: "Need help? Reply and we will walk you through it." },
  first_campaign: { kicker: "Next step", headline: "Launch your first campaign", emojis: "🚀",
    subject: "{name}, your first campaign is a few taps away", preheader: "Revora drafts it. You approve it.",
    body: ["You have not launched a campaign yet. You do not need to write ad copy or design anything.",
      "Tell Revora what you sell, review the draft, and approve it when you are happy."],
    cta: "Create my campaign", signoff: "Start small. You can scale what works." },
  add_product: { kicker: "Tip", headline: "Add your product", emojis: "🛍️",
    subject: "{name}, add your first product", preheader: "Ads and orders work best with a product page.",
    body: ["Adding your product lets Revora write better ads and take orders for you.",
      "Add the name, price and a few clear photos."],
    cta: "Add a product", signoff: "Good photos sell more." },
  checkin: { kicker: "Checking in", headline: "Can we help you get started?", emojis: "💬",
    subject: "{name}, can we help you get started?", preheader: "Reply to this email and a real person will help.",
    body: ["We noticed you have not launched an ad yet. That is okay, getting started can feel like a lot.",
      "Reply to this email with what is stopping you and we will help you personally."],
    cta: "Open my dashboard", signoff: "We are rooting for you." },
};
