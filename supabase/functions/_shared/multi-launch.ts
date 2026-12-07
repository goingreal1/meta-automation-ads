// Combined launches: one plan (ai_plans row) carries the TikTok and Snapchat parts next to a Meta plan, or on its own.
//   plan.extras         = { tiktok?: <body for /tiktok/launch>, snapchat?: <body for /snap/launch> }
//   plan.extras_summary = [{ platform, line }]   one plain line per platform, shown on the Launch card and in WhatsApp
//   plan.multi_only     = true when Meta is not part of it (there is no Meta plan to approve, only the extras)
//   plan.extras_done    = { tiktok?: { ok, status | error } }   kept so a second tap never launches a platform twice
// The one tap on the Launch card (or the WhatsApp Launch button) calls runExtras after the Meta part, or instead of it.
export const ADS_LAMBDA = (Deno.env.get("ADS_LAMBDA_URL") ?? "https://4en5xkmzt3oqcdchof35xkaarq0qjkql.lambda-url.af-south-1.on.aws").replace(/\/+$/, "");
const ROUTE: Record<string, string> = { tiktok: "/tiktok/launch", snapchat: "/snap/launch" };
export const PLATFORM_NAME: Record<string, string> = { meta: "Meta", tiktok: "TikTok", snapchat: "Snapchat" };

export type PlatformResult = { platform: string; ok: boolean; status?: string; error?: string; already?: boolean };

// the words used in messages: what state a created campaign is in
export const stateWord = (status?: string) => status === "off" || status === "paused" ? "created switched off" : status === "scheduled" ? "scheduled" : "created, the platform is reviewing it";

async function callLambda(route: string, body: unknown, token: string) {
  try {
    const r = await fetch(`${ADS_LAMBDA}${route}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const t = await r.text();
    let j: any; try { j = JSON.parse(t); } catch { j = { error: `Unexpected reply (${r.status})` }; }
    return { ok: r.ok, j };
  } catch {
    return { ok: false, j: { error: "Could not reach the platform service. Try again in a moment." } };
  }
}

// Launches every extra platform of the plan at the same moment. A platform that already went through is not repeated.
export async function runExtras(admin: any, planId: string, token: string): Promise<PlatformResult[]> {
  const { data: row } = await admin.from("ai_plans").select("plan").eq("id", planId).maybeSingle();
  const plan = row?.plan ?? {};
  const extras: Record<string, any> = plan.extras ?? {};
  const done: Record<string, any> = { ...(plan.extras_done ?? {}) };
  const keys = Object.keys(extras).filter((k) => ROUTE[k]);
  const fresh = await Promise.all(keys.filter((k) => !done[k]?.ok).map(async (k) => {
    // the body is sent as prepared: "dry_run" and "person_approved" are decided here, never by the stored copy
    const body = { ...extras[k], dry_run: false, person_approved: true };
    const r = await callLambda(ROUTE[k], body, token);
    return [k, r.ok ? { ok: true, status: String(r.j?.status ?? "") } : { ok: false, error: String(r.j?.error ?? "It did not go through.").slice(0, 300) }] as const;
  }));
  for (const [k, v] of fresh) done[k] = v;
  await admin.from("ai_plans").update({ plan: { ...plan, extras_done: done } }).eq("id", planId);
  return keys.map((k) => ({ platform: k, ok: !!done[k]?.ok, status: done[k]?.status, error: done[k]?.error, already: !fresh.some(([x]) => x === k) }));
}

// one line per platform for a short message: "TikTok: created switched off" / "Snapchat: Snapchat said no (...)"
export function resultLines(results: PlatformResult[]): string[] {
  return results.map((r) => `${r.ok ? "✅" : "⚠️"} ${PLATFORM_NAME[r.platform] ?? r.platform}: ${r.ok ? stateWord(r.status) : r.error}`);
}

// Money for the Launch card and the WhatsApp message: "₦2,000", or "5 USD" for other currencies.
export const fmtMoney = (n: number, cur: string) => cur === "NGN" ? `₦${Math.round(n).toLocaleString("en-US")}` : `${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${cur}`;
// The total daily budget and each platform's own budget. Amounts in different currencies are never added together: they are listed side by side.
export function budgetBreakdown(summary: any[]): { total: string; parts: string[]; text: string } | null {
  const rows = (Array.isArray(summary) ? summary : []).filter((x) => Number(x?.amount) > 0 && x?.currency);
  if (rows.length < 2) return null;
  const by: Record<string, number> = {};
  for (const x of rows) by[x.currency] = (by[x.currency] ?? 0) + Number(x.amount);
  const total = Object.entries(by).map(([c, n]) => fmtMoney(n, c)).join(" + ");
  const parts = rows.map((x) => `${PLATFORM_NAME[x.platform] ?? x.platform} ${fmtMoney(Number(x.amount), x.currency)}`);
  return { total, parts, text: `${total}/day (${parts.join(" + ")})` };
}
