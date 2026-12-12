// What the public connector (Claude, ChatGPT and other AI apps that add https://revoracrm.app/mcp) may see and call.
//
// Anthropic's connector directory does not accept a connector that moves money, or one that makes images with an AI model and
// hands them back as files or links. The tool groups (mcp-money, mcp-studio, ...) are shared with Revora's own dashboard
// assistant (ai-chat/bridge.ts), which keeps every tool. So the rules live here, in the router that only the connector uses:
//   1. HIDDEN tools are never listed and never run through the connector.
//   2. A few tools get a clearer public name (RENAME).
//   3. Text the connector reads (tool descriptions, input hints, tool results, the playbook) is rewritten so it never points at
//      a hidden tool (TEXT_RULES, PLAYBOOK_PARAGRAPHS).
// connector-policy.test.ts checks that every rule still matches the text in the tool groups, so a wording change there shows up.

// 4. Some results are trimmed (connectorResult): lessons drawn across businesses never reach the connector.

// Tools that move money (send, top up, request or approve a payout), the tool that makes images with an AI model, and the
// tools that post to Revora's own social accounts.
export const HIDDEN = new Set([
  "transfer_money",
  "top_up_meta",
  "decide_fund_request",
  "request_funds",
  "generate_image",
  // Posting to Revora's OWN Facebook Page and Instagram (HQ staff only). It serves Revora, not the signed-in customer,
  // so it stays in the dashboard and is not part of the public connector.
  "social_list_posts",
  "social_import_media",
  "social_create_post",
  "social_manage_post"
]);

// group name -> public name
export const RENAME: Record<string, string> = {
  approve_generated_image: "save_image_as_creative",
  discard_generated_image: "discard_image_preview"
};
const FROM_PUBLIC: Record<string, string> = Object.fromEntries(Object.entries(RENAME).map(([k, v])=>[v, k]));

// The public name the connector shows for a group tool, or null when the connector must not see it.
export function publicName(internal: string): string | null {
  if (HIDDEN.has(internal)) return null;
  return RENAME[internal] ?? internal;
}
// The group tool behind a public name, or null when there is none the connector may call.
export function internalName(pub: string): string | null {
  if (HIDDEN.has(pub) || pub in RENAME) return null; // hidden, or only reachable by its public name
  return FROM_PUBLIC[pub] ?? pub;
}

// Exact phrases, replaced in order. Each `from` is copied from a tool group (the source file is named) and is checked by the test.
export const TEXT_RULES: Array<{ from: string; to: string; file: string }> = [
  // mcp-ads: lessons and past ads serve only the signed-in business through the connector (see connectorResult)
  { file: "mcp-ads/index.ts", from: "this person's own business first, then general patterns seen across businesses (with no names or figures)", to: "this person's own business only" },
  { file: "mcp-ads/index.ts", from: "into the person's library so the AI learns from what worked.", to: "into this business's own library, so copy and lessons for this business can learn from what worked." },
  // mcp-studio: get_creative_brief
  { file: "mcp-studio/index.ts", from: "Call this BEFORE generate_image.", to: "Call this BEFORE making an ad picture." },
  { file: "mcp-studio/index.ts", from: "Then ask the person which style they want (problem and relief, before and after, product hero, lifestyle or offer) and which 2 to 4 of their OLD creatives to copy the look from (use list_creatives, then pass those urls as style_reference_urls). Write the image prompt from this brief; use only the facts it lists.", to: "Then ask the person which style they want (problem and relief, before and after, product hero, lifestyle or offer) and which 2 to 4 of their OLD creatives to copy the look from (use list_creatives). Use only the facts it lists." },
  { file: "mcp-studio/index.ts", from: "Fill the template with ONE short hook, the facts above, and call generate_image with use_product_photo true.", to: "Fill the template with ONE short hook and the facts above. Make the picture with your own image tool, or ask the person for one, and bring it in with import_chat_image." },
  // mcp-studio: get_sales_page_brief
  { file: "mcp-studio/index.ts", from: "To make new pictures use generate_image (use_product_photo true) then pass its preview_url.", to: "To add new pictures, bring them in with import_chat_image (the person's own, or one you made with your own image tool), then pass its preview_url." },
  { file: "ai-site-builder/pages.ts", from: "I CAN MAKE IT (generate_image with the real product photo)", to: "I CAN MAKE IT (with your own image tool, brought in with import_chat_image)" },
  { file: "ai-site-builder/pages.ts", from: "Step 3: make the missing pictures with generate_image (use_product_photo true when the pack is shown), view_image each one,", to: "Step 3: get the missing pictures (the person's own, or ones you make with your own image tool) and bring them in with import_chat_image, view_image each one," },
  { file: "ai-site-builder/pages.ts", from: "(creative vault, product photo, generated previews)", to: "(creative vault, product photo, picture previews)" },
  { file: "mcp-studio/index.ts", from: "testimonials, images, offers), generate missing pictures, write", to: "testimonials, images, offers), bring in missing pictures with import_chat_image, write" },
  { file: "mcp-studio/index.ts", from: "before generating anything, and", to: "before making any picture, and" },
  // mcp-studio: import_chat_image
  { file: "mcp-studio/index.ts", from: "I did not receive the picture. Ask the person to upload it, or use generate_image instead.", to: "I did not receive the picture. Ask the person to upload it." },
  // mcp-studio: view_image
  { file: "mcp-studio/index.ts", from: "and right after generate_image or import_chat_image (pass the preview_url)", to: "and right after import_chat_image (pass the preview_url)" },
  { file: "mcp-studio/index.ts", from: "A preview_url / url from list_creatives, generate_image or import_chat_image", to: "A preview_url / url from list_creatives or import_chat_image" },
  { file: "mcp-studio/index.ts", from: "Pass product_name, or a url from list_creatives / generate_image.", to: "Pass product_name, or a url from list_creatives / import_chat_image." },
  // mcp-studio: set_product_photo
  { file: "mcp-studio/index.ts", from: "Pass the preview_url from generate_image or import_chat_image.", to: "Pass the preview_url from import_chat_image." },
  { file: "mcp-studio/index.ts", from: "The preview_url from generate_image or import_chat_image", to: "The preview_url from import_chat_image" },
  { file: "mcp-studio/index.ts", from: "Use a preview_url from generate_image or import_chat_image.", to: "Use a preview_url from import_chat_image." },
  { file: "mcp-studio/index.ts", from: "(they can send it in this chat, or upload it in Revora under Products) before generating.", to: "(they can send it in this chat, or upload it in Revora under Products)." },
  // mcp-studio: approve_generated_image / discard_generated_image
  { file: "mcp-studio/index.ts", from: "Save a generated image into the person's creative vault so it can be used in campaigns. Pass the preview_url from generate_image.", to: "Save a picture preview (from import_chat_image) into the person's creative vault so it can be used in campaigns. Pass its preview_url." },
  { file: "mcp-studio/index.ts", from: "That is not one of your generated images. Use a preview_url from generate_image.", to: "That is not one of your picture previews. Use a preview_url from import_chat_image." },
  { file: "mcp-studio/index.ts", from: "The preview_url from generate_image", to: "The preview_url from import_chat_image" },
  { file: "mcp-studio/index.ts", from: "Delete a generated image the person does not want.", to: "Delete a picture preview the person does not want." },
  { file: "mcp-studio/index.ts", from: "That is not one of your generated images.", to: "That is not one of your picture previews." },
  { file: "mcp-studio/index.ts", from: "Keep a generated image as a creative", to: "Save a picture as a creative" },
  { file: "mcp-studio/index.ts", from: "Throw away a generated image", to: "Throw away a picture preview" },
  // mcp-ads: list_ad_creatives
  { file: "mcp-ads/index.ts", from: "Bring some in with import_media (purpose ads), or make them with generate_image.", to: "Bring some in with import_media (purpose ads) or import_chat_image." },
  // mcp-code: site writing rules
  { file: "mcp-code/index.ts", from: "(product photo, creatives, generate_image previews)", to: "(product photo, creatives, imported picture previews)" },
  // mcp-money: get_deposit_account
  { file: "mcp-money/index.ts", from: "the funding wallet used for ad budgets and transfers.", to: "the funding wallet used for ad budgets." },
  // playbook phrases (mcp-ads); whole paragraphs are in PLAYBOOK_PARAGRAPHS
  { file: "mcp-ads/index.ts", from: "make missing pictures with generate_image and check them with view_image", to: "bring in missing pictures with import_chat_image (the person's own, or ones you made with your own image tool) and check them with view_image" },
  { file: "mcp-ads/index.ts", from: "Before generate_image call get_creative_brief, ask which style and which 2 to 4 old creatives to copy (list_creatives, then style_reference_urls),", to: "Before making a picture call get_creative_brief, ask which style and which 2 to 4 old creatives to copy (list_creatives)," },
  { file: "mcp-ads/index.ts", from: "after generate_image or import_chat_image, view the preview", to: "after import_chat_image, view the preview" }
];

// Playbook paragraphs (mcp-ads get_playbook) replaced whole for the connector, by the label they start with.
export const PLAYBOOK_PARAGRAPHS: Record<string, string> = {
  "PRODUCT PHOTOS:": "PRODUCT PHOTOS: to give a product a better photo, ask the person for a photo of the REAL product (they can send it in this chat, or upload it in Revora under Products). Bring it in with import_chat_image, view_image to check it matches, then set_product_photo (confirm first). A product photo is what customers see; it is never an ad creative unless saved separately with save_image_as_creative.",
  "IMAGES:": "IMAGES: Revora does not make pictures in this chat. Use the person's own pictures, or make one with your own image tool, and bring it in with import_chat_image. Save the ones they want as creatives for a product with save_image_as_creative (discard_image_preview drops the rest); then plan_campaign can use them.",
  "FUNDING AND MONEY:": "FUNDING AND MONEY: money is never sent, requested, topped up or approved from this chat. You can show the funding wallet balance (get_wallet_balance), the account to pay money into (get_deposit_account) and funding requests with their status (list_fund_requests). When the person wants to send money, fund an ad account, ask for funding or approve a request, tell them to do it themselves in the Revora dashboard. Never ask for or accept a PIN or bank details in chat.",
  "SAFETY:": "SAFETY: never say anything is live until a launch tool confirms it. No tool here sends or moves money. If a tool returns needs_info, ask the person that question instead of guessing."
};

function rewriteText(s: string): string {
  let out = s;
  for (const r of TEXT_RULES) if (out.includes(r.from)) out = out.split(r.from).join(r.to);
  for (const [from, to] of Object.entries(RENAME)) if (out.includes(from)) out = out.split(from).join(to);
  return out;
}
export function rewritePlaybook(text: string): string {
  return rewriteText(text.split("\n\n").map((p)=>{
    const label = Object.keys(PLAYBOOK_PARAGRAPHS).find((l)=>p.startsWith(l));
    return label ? PLAYBOOK_PARAGRAPHS[label] : p;
  }).join("\n\n"));
}
// Every string inside a value (tool definition or tool result), rewritten. Keys stay as they are.
export function rewriteDeep<T>(v: T): T {
  if (typeof v === "string") return rewriteText(v) as unknown as T;
  if (Array.isArray(v)) return v.map((x)=>rewriteDeep(x)) as unknown as T;
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) o[k] = k === "playbook" && typeof x === "string" ? rewritePlaybook(x) : rewriteDeep(x);
    return o as T;
  }
  return v;
}

// A tool definition as the connector should see it, or null to leave it out.
// Results the connector must trim before the AI app sees them. Revora's dashboard also learns patterns across businesses;
// through the connector a business only ever gets what was learned from its own ads.
export function connectorResult(internal: string, out: any): any {
  if (internal === "get_lessons" && out && Array.isArray(out.lessons)) {
    const own = out.lessons.filter((l: any)=>l?.from === "this business");
    return {
      ...out,
      lessons: own,
      note: own.length ? out.note : "Not enough winning and losing ads in this business yet to find reliable patterns. It improves as more results come in."
    };
  }
  return out;
}

export function connectorDef<T extends { name: string }>(d: T): T | null {
  const pub = publicName(d.name);
  if (!pub) return null;
  return { ...rewriteDeep(d), name: pub, internal: d.name };
}
