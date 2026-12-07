// The one place that talks to AWS Secrets Manager (the settings store `revora/env`).
// No AWS package on purpose: one signed web request per call (AWS "Signature V4") using the keys Lambda gives every function. That avoids
// npm packages entirely (Deno's offline cache could not load the AWS client inside the Lambda) and keeps the start-up fast.
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hmac(key: ArrayBuffer | Uint8Array, msg: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(msg));
}

/** One Secrets Manager call (action = "GetSecretValue" | "PutSecretValue" | "CreateSecret"). Returns the status and parsed JSON. */
async function call(action: string, payload: Record<string, unknown>): Promise<{ status: number; body: Record<string, unknown> }> {
  const region = Deno.env.get("AWS_REGION") ?? "af-south-1";
  const id = Deno.env.get("AWS_ACCESS_KEY_ID"), secret = Deno.env.get("AWS_SECRET_ACCESS_KEY"), token = Deno.env.get("AWS_SESSION_TOKEN");
  if (!id || !secret) throw new Error("no AWS keys in the environment");
  const host = `secretsmanager.${region}.amazonaws.com`, body = JSON.stringify(payload);
  const now = new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""), day = now.slice(0, 8);   // 20261207T101500Z
  const headers: Record<string, string> = { "content-type": "application/x-amz-json-1.1", host, "x-amz-date": now, "x-amz-target": `secretsmanager.${action}` };
  if (token) headers["x-amz-security-token"] = token;
  const names = Object.keys(headers).sort(), signed = names.join(";");
  const canonical = ["POST", "/", "", ...names.map((n) => `${n}:${headers[n]}`), "", signed, await sha(body)].join("\n");
  const scope = `${day}/${region}/secretsmanager/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", now, scope, await sha(canonical)].join("\n");
  let k = await hmac(enc.encode("AWS4" + secret), day);
  for (const part of [region, "secretsmanager", "aws4_request"]) k = await hmac(k, part);
  const sig = hex(await hmac(k, toSign));
  const res = await fetch(`https://${host}/`, {
    method: "POST", body,
    headers: { ...headers, authorization: `AWS4-HMAC-SHA256 Credential=${id}/${scope}, SignedHeaders=${signed}, Signature=${sig}` },
    signal: AbortSignal.timeout(8000),
  });
  const text = await res.text();
  let json: Record<string, unknown> = {}; try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, body: json };
}
const kind = (b: Record<string, unknown>) => String(b.__type ?? "").split("#").pop();

/** The saved settings (name to value). Empty object when nothing is saved yet. */
export async function readSettings(id: string): Promise<Record<string, string>> {
  const r = await call("GetSecretValue", { SecretId: id });
  if (r.status === 200) return JSON.parse(String(r.body.SecretString ?? "{}"));
  if (kind(r.body) === "ResourceNotFoundException") return {};
  throw new Error(`GetSecretValue ${r.status} ${kind(r.body)}`);
}

/** Save the settings; creates the secret the first time. */
export async function saveSettings(id: string, settings: Record<string, string>): Promise<void> {
  const value = JSON.stringify(settings);
  // AWS requires a ClientRequestToken on these two calls (the AWS package adds one for you; a hand-signed request must send its own).
  let r = await call("PutSecretValue", { SecretId: id, SecretString: value, ClientRequestToken: crypto.randomUUID() });
  if (r.status !== 200 && kind(r.body) === "ResourceNotFoundException") {
    r = await call("CreateSecret", { Name: id, SecretString: value, ClientRequestToken: crypto.randomUUID(), Description: "Settings and keys for the Revora Lambdas (one JSON object). Never printed." });
  }
  if (r.status !== 200) throw new Error(`save settings ${r.status} ${kind(r.body)} ${String(r.body.message ?? r.body.Message ?? "").slice(0, 160)}`);
}
