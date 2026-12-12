// deno test --allow-read supabase/functions/mcp/connector-policy.test.ts
// Keeps connector-policy.ts in step with the tool groups: every phrase it rewrites must still exist, and the playbook the
// connector reads must not mention a tool that moves money or makes images.
import { HIDDEN, PLAYBOOK_PARAGRAPHS, RENAME, TEXT_RULES, connectorDef, connectorResult, internalName, publicName, rewriteDeep, rewritePlaybook } from "./connector-policy.ts";

const FN = new URL("../", import.meta.url);
const read = (f: string)=>Deno.readTextFileSync(new URL(f, FN));
function assert(ok: unknown, msg: string) {
  if (!ok) throw new Error(msg);
}
// Strings in the source are written as JS string literals, so compare against the source with quotes and backslashes escaped.
const asLiteral = (s: string)=>JSON.stringify(s).slice(1, -1);
const FORBIDDEN = [...HIDDEN, ...Object.keys(RENAME), "transfer PIN", "PIN form"];

Deno.test("every rewrite rule still matches its tool group", ()=>{
  for (const r of TEXT_RULES) assert(read(r.file).includes(asLiteral(r.from)), `${r.file} no longer contains: ${r.from}`);
});

Deno.test("the connector playbook mentions no hidden tool and no money flow", ()=>{
  const src = read("mcp-ads/index.ts");
  const m = src.match(/const PLAYBOOK = `([\s\S]*?)`;/);
  assert(m, "PLAYBOOK not found in mcp-ads/index.ts");
  const original = m![1];
  for (const label of Object.keys(PLAYBOOK_PARAGRAPHS)) assert(original.includes(`\n\n${label}`), `playbook has no paragraph ${label}`);
  const out = rewritePlaybook(original);
  for (const w of FORBIDDEN) assert(!out.includes(w), `connector playbook still says "${w}"`);
  assert(out.includes("RUNNING ADS:") && out.includes("TIKTOK:"), "playbook lost unrelated paragraphs");
});

Deno.test("hidden tools are never listed or callable; renamed tools only by their public name", ()=>{
  for (const h of HIDDEN) {
    assert(publicName(h) === null, `${h} is listed`);
    assert(internalName(h) === null, `${h} is callable`);
    assert(connectorDef({ name: h, description: "x" }) === null, `${h} has a definition`);
  }
  for (const [from, to] of Object.entries(RENAME)) {
    assert(publicName(from) === to, `${from} is not shown as ${to}`);
    assert(internalName(to) === from, `${to} does not run ${from}`);
    assert(internalName(from) === null, `${from} is callable by its old name`);
  }
  assert(publicName("get_playbook") === "get_playbook" && internalName("get_playbook") === "get_playbook", "ordinary tools changed");
});

Deno.test("rewritten tool definitions keep their keys and drop hidden tool names", ()=>{
  const d = connectorDef({
    name: "set_product_photo",
    description: "Pass the preview_url from generate_image or import_chat_image. For creatives use approve_generated_image.",
    inputSchema: { type: "object", properties: { preview_url: { type: "string", description: "The preview_url from generate_image or import_chat_image" } } }
  })!;
  const txt = JSON.stringify(d);
  for (const w of FORBIDDEN) assert(!txt.includes(w), `definition still says "${w}"`);
  assert("preview_url" in (d.inputSchema as any).properties, "schema keys changed");
  assert((d as any).internal === "set_product_photo", "internal name missing");
  const r = rewriteDeep({ note: "save it with approve_generated_image.", n: 3, ok: true, list: ["discard_generated_image"] });
  assert(r.note === "save it with save_image_as_creative." && r.n === 3 && r.ok === true && r.list[0] === "discard_image_preview", "result rewrite wrong");
});

Deno.test("lessons learned across businesses never reach the connector", async ()=>{
  const out = connectorResult("get_lessons", { lessons: [{ from: "this business", lesson: "a" }, { from: "across businesses", lesson: "b" }], note: "n" });
  assert(out.lessons.length === 1 && out.lessons[0].lesson === "a", "a lesson from other businesses got through");
  const none = connectorResult("get_lessons", { lessons: [{ from: "across businesses", lesson: "b" }], note: "n" });
  assert(none.lessons.length === 0 && /this business/.test(none.note), "empty note wrong");
  assert(connectorResult("get_ads", { lessons: [1] }).lessons.length === 1, "other tools changed");
  const src = await Deno.readTextFile(new URL("../mcp-ads/index.ts", import.meta.url));
  assert(src.includes('from: l.scope === "company" ? "this business" : "across businesses"'), "get_lessons no longer marks where a lesson came from; update connectorResult");
});
