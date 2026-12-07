// Runs one Supabase edge function (an MCP tool group such as mcp-ads) on AWS Lambda without changing its code.
// How: the function calls Deno.serve(handler). We catch that handler here, then feed it every Lambda Function URL request
// through the Lambda runtime API and send the Response back. EdgeRuntime.waitUntil (a Supabase feature) is answered by
// finishing the extra work before the reply, because Lambda freezes the moment the reply is sent.
const api = Deno.env.get("AWS_LAMBDA_RUNTIME_API")!;
const entry = Deno.env.get("MCP_ENTRY") ?? "mcp-ads";

let handler: ((req: Request) => Response | Promise<Response>) | null = null;
const pending: Promise<unknown>[] = [];
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (a: any, b?: any) => { handler = typeof a === "function" ? a : typeof b === "function" ? b : a?.handler; return { finished: new Promise(() => {}), shutdown: async () => {}, ref() {}, unref() {}, addr: { hostname: "lambda", port: 0, transport: "tcp" } }; };
// deno-lint-ignore no-explicit-any
(globalThis as any).EdgeRuntime = { waitUntil: (p: Promise<unknown>) => { pending.push(Promise.resolve(p).catch((e) => console.error("waitUntil:", e))); } };

// Settings and secrets live in AWS (Secrets Manager, one JSON secret). Order: values set on the Lambda itself win, then the secret, then (only if
// the secret could not be read) the Supabase `mcp` router's short list. The first time the secret is found empty, this Lambda fills it once with
// everything the Supabase router holds (the one-time copy), then reads from AWS from then on. If anything fails we start anyway.
const SECRET_ID = Deno.env.get("MCP_ENV_SECRET") ?? "revora/env";
async function fromSupabase(all: boolean): Promise<Record<string, string>> {
  const base = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key || Deno.env.get("MCP_ENV_FROM_SUPABASE") === "off") return {};
  const r = await fetch(`${base}/functions/v1/mcp/_env`, { method: "POST", headers: { "x-internal-key": key, "content-type": "application/json" }, body: JSON.stringify(all ? { all: true } : {}), signal: AbortSignal.timeout(8000) });
  const j = r.ok ? await r.json() : null;
  console.log("settings from Supabase:", all ? "all" : "short", r.status, Object.keys(j?.env ?? {}).length);
  return j?.env ?? {};
}
function apply(env: Record<string, unknown>) { for (const [k, v] of Object.entries(env)) if (!Deno.env.get(k) && typeof v === "string") Deno.env.set(k, v); }
try {
  let loaded = false;
  try {
    const { SecretsManagerClient, GetSecretValueCommand, PutSecretValueCommand, CreateSecretCommand } = await import("npm:@aws-sdk/client-secrets-manager@3.709.0");
    const sm = new SecretsManagerClient({});
    let stored: Record<string, string> = {};
    try { stored = JSON.parse((await sm.send(new GetSecretValueCommand({ SecretId: SECRET_ID }))).SecretString ?? "{}"); }
    catch (e) { if ((e as Error).name !== "ResourceNotFoundException") throw e; }   // no value saved yet
    if (Object.keys(stored).length === 0 && Deno.env.get("MCP_ENV_SEED") !== "off") {
      stored = await fromSupabase(true);
      if (Object.keys(stored).length > 0) {
        const body = JSON.stringify(stored);
        try { await sm.send(new PutSecretValueCommand({ SecretId: SECRET_ID, SecretString: body })); }
        catch (e) { if ((e as Error).name !== "ResourceNotFoundException") throw e; await sm.send(new CreateSecretCommand({ Name: SECRET_ID, SecretString: body, Description: "Settings and keys for the Revora Lambdas (one JSON object). Never printed." })); } console.log("one-time copy saved to AWS:", Object.keys(stored).length, "settings");
      }
    }
    apply(stored); loaded = Object.keys(stored).length > 0;
    console.log("settings from AWS:", Object.keys(stored).length);
  } catch (e) { console.error("settings from AWS failed:", String((e as Error).name), String((e as Error).message ?? e).slice(0, 200)); }
  if (!loaded) apply(await fromSupabase(false));
} catch (e) { console.error("settings failed:", String((e as Error).message ?? e)); }

await import(`./app/${entry}/index.ts`);
if (!handler) throw new Error(`${entry} did not call Deno.serve`);

const bytes = (s: string, b64: boolean) => (b64 ? Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) : new TextEncoder().encode(s));
async function respond(id: string, res: Response) {
  const buf = new Uint8Array(await res.arrayBuffer());
  const headers: Record<string, string> = {};
  res.headers.forEach((v, k) => { headers[k] = v; });
  let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  await fetch(`http://${api}/2018-06-01/runtime/invocation/${id}/response`, {
    method: "POST",
    body: JSON.stringify({ statusCode: res.status, headers, body: btoa(bin), isBase64Encoded: true }),
  });
}

while (true) {
  const next = await fetch(`http://${api}/2018-06-01/runtime/invocation/next`);
  const id = next.headers.get("lambda-runtime-aws-request-id")!;
  try {
    // deno-lint-ignore no-explicit-any
    const ev: any = await next.json();
    const h = ev.headers ?? {};
    const host = h.host ?? "lambda";
    const qs = ev.rawQueryString ? `?${ev.rawQueryString}` : "";
    const method = ev.requestContext?.http?.method ?? "POST";
    const init: RequestInit = { method, headers: h };
    if (!["GET", "HEAD"].includes(method) && ev.body) init.body = bytes(ev.body, !!ev.isBase64Encoded);
    const res = await handler!(new Request(`https://${host}${ev.rawPath ?? "/"}${qs}`, init));
    await Promise.allSettled(pending.splice(0));
    await respond(id, res);
  } catch (e) {
    console.error("invocation failed:", e);
    await fetch(`http://${api}/2018-06-01/runtime/invocation/${id}/error`, { method: "POST", body: JSON.stringify({ errorType: "Error", errorMessage: String((e as Error).message ?? e) }) });
  }
}
