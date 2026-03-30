/**
 * Push properties from Obsidian markdown files to the store (Blob or local JSON).
 *
 * Usage:
 *   npx tsx scripts/push.ts [folder] [--env /path/to/.env] [--dry-run]
 *
 * - folder defaults to current directory
 * - --env defaults to <project>/.env.local
 *
 * Examples from your Obsidian vault:
 *   npx tsx ~/Work/side_projects/property-tracker/scripts/push.ts ./Properties
 *   npx tsx ~/Work/side_projects/property-tracker/scripts/push.ts ./Properties --env ~/Work/side_projects/property-tracker/.env.prod
 */

import fs from "fs";
import path from "path";
import matter from "gray-matter";
import type { Property } from "../lib/types";

// --- Parse args ---

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const envIdx = args.indexOf("--env");
const envVal = envIdx !== -1 ? args[envIdx + 1] : undefined;
const envPath = envVal
  ? path.resolve(envVal)
  : path.join(__dirname, "..", ".env.local");

// Skip flags and their values to find the positional folder arg
const skipSet = new Set<number>();
args.forEach((a, i) => {
  if (a === "--dry-run") skipSet.add(i);
  if (a === "--env") { skipSet.add(i); skipSet.add(i + 1); }
});
const positional = args.find((_, i) => !skipSet.has(i));
const folder = path.resolve(positional || ".");

// --- Load .env ---

function loadEnv(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv(envPath);

// --- Now import store (after env is loaded) ---

async function getStore() {
  const { store } = await import("../lib/store");
  return store;
}

// --- Helpers ---

function slugFromUrl(url: string): string {
  return url
    .replace(/https?:\/\//, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/-+$/, "")
    .substring(0, 80);
}

function parsePropertyFile(filePath: string): Property | null {
  const raw = fs.readFileSync(filePath, "utf-8");
  const { data, content } = matter(raw);

  if (!data.url) {
    console.warn(`  Skipping ${path.basename(filePath)}: no url in frontmatter`);
    return null;
  }

  return {
    id: slugFromUrl(data.url),
    url: data.url,
    price: Number(data.price) || 0,
    bedrooms: Number(data.bedrooms) || 0,
    area: data.area || "",
    source: data.source || "unknown",
    notes: content.trim(),
    date_added: data.date_added || new Date().toISOString().split("T")[0],
    partner_vote: data.partner_vote || "pending",
    partner_comment: data.partner_comment || "",
  };
}

// --- Main ---

async function main() {
  console.log(`Env:    ${envPath}`);
  console.log(`Folder: ${folder}`);
  console.log(`Store:  ${process.env.BLOB_READ_WRITE_TOKEN ? "Vercel Blob" : "local JSON"}\n`);

  if (!fs.existsSync(folder)) {
    console.error(`Folder not found: ${folder}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(folder)
    .filter((f) => f.endsWith(".md"))
    .map((f) => path.join(folder, f));

  console.log(`Found ${files.length} markdown files`);

  const properties: Property[] = [];
  for (const file of files) {
    const prop = parsePropertyFile(file);
    if (prop) {
      properties.push(prop);
      console.log(`  + ${prop.area} - £${prop.price} (${prop.source})`);
    }
  }

  if (dryRun) {
    console.log(`\nDry run: would push ${properties.length} properties`);
    console.log(JSON.stringify(properties, null, 2));
    return;
  }

  const store = await getStore();
  console.log(`\nPushing ${properties.length} properties...`);
  for (const p of properties) {
    await store.upsert(p);
  }
  console.log(`Done: ${properties.length} properties pushed.`);
}

main();
