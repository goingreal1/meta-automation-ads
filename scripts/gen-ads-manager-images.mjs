// Generates the 11 photos for ads-manager.revoracrm.app (home page).
// Needs Node 18+. No packages to install.
//
//   OPENAI_API_KEY=sk-... node scripts/gen-ads-manager-images.mjs
//   OPENAI_API_KEY=sk-... node scripts/gen-ads-manager-images.mjs hero step-1   (only these)
//
// Files land in ./ads-manager-images (skips files that already exist, so you can re-run safely).
// Delete one file and re-run to get a new version of just that image.

import { mkdir, writeFile, access } from "node:fs/promises";

const KEY = process.env.OPENAI_API_KEY;
if (!KEY) { console.error("Set OPENAI_API_KEY first."); process.exit(1); }

const QUALITY = process.env.QUALITY || "medium"; // low | medium | high
const OUT = "ads-manager-images";

const STYLE =
  "Editorial lifestyle photograph, photorealistic, natural daylight, clean uncluttered background, " +
  "soft warm colour grade, authentic candid moment, real people, shallow depth of field, shot on a 35mm lens. " +
  "No text, no logos, no brand names, no watermarks, no captions. Any phone screen is blank or a plain colour.";

const L = "1536x1024", P = "1024x1536"; // landscape, portrait

const IMAGES = [
  // Hero (full width, text sits on top in the middle, so keep the middle calm)
  ["hero", L, "A confident Nigerian woman in her 30s, wearing a smart blazer, standing in her bright hair and wig boutique, looking at her phone and smiling softly, wigs on stands blurred behind her. Calm, uncluttered centre of the frame."],

  // Collage under the hero (6 portrait photos)
  ["collage-1", P, "A Nigerian woman arranging wigs on mannequin heads on a wooden shelf in her small boutique, warm light."],
  ["collage-2", P, "A young Nigerian man packing parcels at a table with brown cardboard boxes and shipping labels, checking his phone."],
  ["collage-3", P, "A young Nigerian woman standing outdoors in the sun, smiling at her phone, modern building behind her."],
  ["collage-4", P, "A hairstylist braiding a customer's hair in a bright salon, close and warm, faces partly turned away."],
  ["collage-5", P, "A Nigerian tailor in his workshop holding colourful Ankara fabric, rolls of cloth behind him."],
  ["collage-6", P, "A Nigerian woman recording a short product video of a skincare jar with her phone on a small tripod, ring light glow."],

  // The four steps (portrait, same people feel, simple settings)
  ["step-1", P, "A Nigerian woman at a desk with a laptop and a cup of tea in her shop's back office, starting something new, relaxed smile."],
  ["step-2", P, "A Nigerian man scrolling on his phone while standing in his small phone-accessories shop, shelves of cases behind him."],
  ["step-3", P, "A Nigerian woman photographing a handbag on a clean table with her phone, soft window light."],
  ["step-4", P, "A happy Nigerian shop owner receiving a parcel pickup from a delivery rider at her shop door, checking her phone with a pleased look."],
];

const only = process.argv.slice(2);
await mkdir(OUT, { recursive: true });

for (const [name, size, subject] of IMAGES) {
  if (only.length && !only.includes(name)) continue;
  const file = `${OUT}/${name}.webp`;
  try { await access(file); console.log("skip (exists)", file); continue; } catch {}
  process.stdout.write(`making ${name} (${size}, ${QUALITY}) ... `);
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-image-1", prompt: `${subject} ${STYLE}`, size, quality: QUALITY,
      output_format: "webp", output_compression: 85, n: 1,
    }),
  });
  const j = await res.json();
  if (!res.ok) { console.log("FAILED:", j?.error?.message || res.status); continue; }
  await writeFile(file, Buffer.from(j.data[0].b64_json, "base64"));
  console.log("saved");
}
console.log(`Done. Files are in ./${OUT}`);
