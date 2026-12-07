// Where one Revora function calls another. The address is read from the settings table (app_secrets), so a function can be moved to AWS,
// or moved back to Supabase, with one SQL statement and no redeploy. With no address saved, the Supabase function is used, as before.
//   mcp_group_urls     JSON { "mcp-ads": "https://....lambda-url...", ... }   the MCP tool groups
//   ai_chat_url        the chat / approve-plan function
//   launch_wa_url      the WhatsApp launch-approval function
//   handle_whatsapp_url the WhatsApp webhook function
// Read once for everyone who asks at the same moment, and remembered for 20 seconds.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(SUPABASE_URL, SERVICE_KEY);
const SINGLE: Record<string, string> = { "ai-chat": "ai_chat_url", "launch-wa": "launch_wa_url", "handle-whatsapp-reply": "handle_whatsapp_url" };

let loaded: Promise<Record<string, string>> | null = null;
let loadedAt = 0;
let last: Record<string, string> = {};

function load(): Promise<Record<string, string>> {
  if (loaded && Date.now() - loadedAt < 20_000) return loaded;
  loadedAt = Date.now();
  loaded = (async () => {
    try {
      const { data } = await admin.from("app_secrets").select("key, value").in("key", ["mcp_group_urls", ...Object.values(SINGLE)]);
      const out: Record<string, string> = {};
      for (const row of data ?? []) {
        if (row.key === "mcp_group_urls") { try { Object.assign(out, JSON.parse(row.value || "{}")); } catch { /* ignore a bad row */ } }
        else if (row.value) for (const [fn, key] of Object.entries(SINGLE)) if (key === row.key) out[fn] = String(row.value);
      }
      last = out;
    } catch { /* keep what we had */ }
    return last;
  })();
  return loaded;
}

const clean = (u: string) => u.replace(/\/+$/, "");
const supabaseUrl = (name: string) => `${SUPABASE_URL}/functions/v1/${name}`;

// The address to call for `name`: AWS when one is saved, otherwise Supabase.
export async function fnUrl(name: string): Promise<string> {
  const u = (await load())[name];
  return u ? clean(u) : supabaseUrl(name);
}

// Calls a function. `fallback: true` (safe only for calls that change nothing twice, such as an MCP tool group answering a request) tries the
// Supabase function when AWS cannot be reached or refuses the internal key. Without it, one call goes to one place only.
export async function callFn(name: string, init: RequestInit, opts: { fallback?: boolean } = {}): Promise<Response> {
  const url = await fnUrl(name);
  if (!opts.fallback || url === supabaseUrl(name)) return await fetch(url, init);
  try {
    const r = await fetch(url, init);
    if (r.status !== 403) return r;
    console.error("endpoint refused, using Supabase:", name);
  } catch (e) {
    console.error("endpoint unreachable, using Supabase:", name, (e as Error).message);
  }
  return await fetch(supabaseUrl(name), init);
}
