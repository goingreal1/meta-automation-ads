import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { multiGroup } from "../_shared/multi-tools.ts";
// mcp-multi: the MCP tool group for ONE launch on two or three platforms (Meta, TikTok, Snapchat) with ONE combined Launch card.
// It is built for AWS Lambda (aws/build.sh GROUPS_TO_SHIP; the Supabase project has no room for another function).
// The tool code is in _shared/multi-tools.ts. Until the `mcp` router is given this Lambda's address, the router runs the same code itself.
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const jres = (obj: unknown, status = 200)=>new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
const safeEqKey = (a: string, b: string)=>{
  if (!b || a.length !== b.length) return false;
  let d = 0;
  for(let i = 0; i < a.length; i++)d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
Deno.serve(async (req)=>{
  if (!safeEqKey(req.headers.get("x-internal-key") ?? "", SERVICE_KEY)) return jres({ error: "forbidden" }, 403);
  let b = {};
  try { b = await req.json(); } catch { return jres({ error: "bad_request" }, 400); }
  return jres(await multiGroup(b));
});
