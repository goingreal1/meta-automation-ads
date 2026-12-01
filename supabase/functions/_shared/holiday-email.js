// Festive email template for Revora. Pure function: (occasion, ctx) -> { subject, html, text }.
// Email-safe: tables, inline styles, 600px, no scripts. Logo/links are absolute URLs.
export function renderHolidayEmail(o, c) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const base = c.baseUrl, name = c.firstName ? esc(c.firstName) : "there";
  const logo = c.logoUrl || `${base}/images/brands/revora-logo-${o.xmas ? "xmas-" : ""}192.png`;
  const a = o.accent || "#1f5fe0", a2 = o.accent2 || "#1a49b8";
  const subject = o.subject.replace("{name}", c.firstName || "");
  const paras = o.body.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#2b3445">${esc(p)}</p>`).join("");
  const tips = (o.tips || []).map((t) => `<tr><td width="28" valign="top" style="padding:6px 0;font-size:18px">${t[0]}</td><td style="padding:6px 0;font-size:15px;line-height:1.5;color:#2b3445"><b>${esc(t[1])}</b><br><span style="color:#5b6577">${esc(t[2])}</span></td></tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#eef1f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:18px;overflow:hidden">
<tr><td align="center" style="background:${a};background-image:linear-gradient(135deg,${a},${a2});padding:34px 24px 30px">
  <img src="${logo}" width="84" height="84" alt="Revora" style="display:block;border:0;margin:0 auto 14px">
  <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#cfe0ff;font-weight:600">${esc(o.kicker)}</div>
  <div style="font-size:30px;line-height:1.2;font-weight:800;color:#fff;margin-top:8px">${esc(o.headline)}</div>
  ${o.emojis ? `<div style="font-size:26px;margin-top:10px;letter-spacing:6px">${o.emojis}</div>` : ""}
</td></tr>
<tr><td style="padding:30px 32px 8px">
  <p style="margin:0 0 14px;font-size:18px;font-weight:700;color:#10172a">Hi ${name},</p>
  ${paras}
</td></tr>
${tips ? `<tr><td style="padding:4px 32px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8ff;border-radius:12px"><tr><td style="padding:14px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tips}</table></td></tr></table></td></tr>` : ""}
<tr><td align="center" style="padding:22px 32px 30px">
  <a href="${base}${o.ctaPath || "/dashboard_new.html"}" style="display:inline-block;background:${a};color:#fff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:10px">${esc(o.cta)}</a>
  <p style="margin:18px 0 0;font-size:15px;color:#5b6577">${esc(o.signoff)}<br><b style="color:#10172a">The Revora team</b></p>
</td></tr>
<tr><td style="background:#f6f7fb;padding:18px 32px;text-align:center;font-size:12px;line-height:1.6;color:#8a93a5">
  You are getting this because you have a Revora account.<br>
  <a href="${c.unsubscribeUrl}" style="color:#8a93a5;text-decoration:underline">Unsubscribe from holiday emails</a> &middot; <a href="${base}" style="color:#8a93a5">revoracrm.online</a>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${o.headline}\n\nHi ${c.firstName || "there"},\n\n${o.body.join("\n\n")}\n\n${o.cta}: ${base}${o.ctaPath || "/dashboard_new.html"}\n\n${o.signoff}\nThe Revora team\n\nUnsubscribe: ${c.unsubscribeUrl}`;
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
