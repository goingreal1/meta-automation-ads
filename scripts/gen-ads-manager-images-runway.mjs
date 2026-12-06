// Generates the 11 photos for ads-manager.revoracrm.app (home page) with Runway.
// Needs Node 18+. No packages to install.
//
//   RUNWAYML_API_SECRET=key_... node scripts/gen-ads-manager-images-runway.mjs
//   RUNWAYML_API_SECRET=key_... node scripts/gen-ads-manager-images-runway.mjs hero step-1   (only these)
//
// Get the key at dev.runwayml.com (API keys). The account needs API credits.
// Files land in ./ads-manager-images (skips files that already exist, so re-running is safe).
// Delete one file and re-run to get a new version of just that image.

import { mkdir, writeFile, access } from "node:fs/promises";

const KEY = process.env.RUNWAYML_API_SECRET;
if (!KEY) { console.error("Set RUNWAYML_API_SECRET first."); process.exit(1); }

const API = "https://api.dev.runwayml.com/v1";
const HEAD = { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "X-Runway-Version": "2024-11-06" };
const MODEL = process.env.MODEL || "gen4_image";
const OUT = "ads-manager-images";

const STYLE =
  "Editorial lifestyle photograph, photorealistic, natural daylight, clean uncluttered background, " +
  "soft warm colour grade, authentic candid moment, real people, shallow depth of field, shot on a 35mm lens. " +
  "No text, no logos, no brand names, no watermarks. Any phone screen is blank or a plain colour.";

const WIDE = "1920:1080", TALL = "1080:1440"; // 16:9 and 3:4

const IMAGES = [
  ["hero", WIDE, "A confident Nigerian woman in her 30s, wearing a smart blazer, standing in her bright hair and wig boutique, looking at her phone and smiling softly, wigs on stands blurred behind her. Calm, uncluttered centre of the frame."],

  ["collage-1", TALL, "A Nigerian woman arranging wigs on mannequin heads on a wooden shelf in her small boutique, warm light."],
  ["collage-2", TALL, "A young Nigerian man packing parcels at a table with brown cardboard boxes and shipping labels, checking his phone."],
  ["collage-3", TALL, "A young Nigerian woman standing outdoors in the sun, smiling at her phone, modern building behind her."],
  ["collage-4", TALL, "A hairstylist braiding a customer's hair in a bright salon, close and warm, faces partly turned away."],
  ["collage-5", TALL, "A Nigerian tailor in his workshop holding colourful Ankara fabric, rolls of cloth behind him."],
  ["collage-6", TALL, "A Nigerian woman recording a short product video of a skincare jar with her phone on a small tripod, ring light glow."],

  ["step-1", TALL, "A Nigerian woman at a desk with a laptop and a cup of tea in her shop's back office, starting something new, relaxed smile."],
  ["step-2", TALL, "A Nigerian man scrolling on his phone while standing in his small phone-accessories shop, shelves of cases behind him."],
  ["step-3", TALL, "A Nigerian woman photographing a handbag on a clean table with her phone, soft window light."],
  ["step-4", TALL, "A happy Nigerian shop owner receiving a parcel pickup from a delivery rider at her shop door, checking her phone with a pleased look."],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.argv.slice(2);
await mkdir(OUT, { recursive: true });

async function make(name, ratio, subject) {
  const file = `${OUT}/${name}.png`;
  try { await access(file); console.log("skip (exists)", file); return; } catch {}
  process.stdout.write(`making ${name} (${ratio}) ... `);

  const start = await fetch(`${API}/text_to_image`, {
    method: "POST", headers: HEAD,
    body: JSON.stringify({ model: MODEL, ratio, promptText: `${subject} ${STYLE}` }),
  });
  const task = await start.json();
  if (!start.ok) { console.log("FAILED to start:", task?.error || start.status); return; }

  for (let i = 0; i < 90; i++) { // up to ~4.5 minutes
    await sleep(3000);
    const r = await fetch(`${API}/tasks/${task.id}`, { headers: HEAD });
    const t = await r.json();
    if (t.status === "SUCCEEDED") {
      const img = await fetch(t.output[0]);
      await writeFile(file, Buffer.from(await img.arrayBuffer()));
      console.log("saved");
      return;
    }
    if (t.status === "FAILED" || t.status === "CANCELED") { console.log("FAILED:", t.failure || t.status); return; }
  }
  console.log("timed out");
}

for (const [name, ratio, subject] of IMAGES) {
  if (only.length && !only.includes(name)) continue;
  await make(name, ratio, subject);
}
console.log(`Done. Files are in ./${OUT}`);
