/**
 * Pull partner votes from the store (Blob or local JSON) back into Obsidian.
 *
 * Usage:
 *   npx tsx scripts/pull.ts [folder] [--env /path/to/.env] [--dry-run]
 *
 * - folder defaults to current directory
 * - --env defaults to <project>/.env.local
 *
 * Safety: ONLY updates partner_vote and partner_comment in frontmatter.
 * Never touches the body or any other frontmatter fields.
 *
 * Examples from your Obsidian vault:
 *   npx tsx ~/Work/side_projects/property-tracker/scripts/pull.ts ./Properties
 *   npx tsx ~/Work/side_projects/property-tracker/scripts/pull.ts ./Properties --env ~/Work/side_projects/property-tracker/.env.prod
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

function updateFile(filePath: string, vote: string, comment: string): boolean {
  const raw = fs.readFileSync(filePath, "utf-8");
  const { data, content } = matter(raw);

  const oldVote = data.partner_vote || "pending";
  const oldComment = data.partner_comment || "";

  if (oldVote === vote && oldComment === comment) {
    return false;
  }

  data.partner_vote = vote;
  data.partner_comment = comment;

  const updated = matter.stringify(content, data);
  fs.writeFileSync(filePath, updated, "utf-8");
  return true;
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

  const store = await getStore();
  console.log("Reading properties from store...");
  const remoteProperties = await store.getAll();
  console.log(`Got ${remoteProperties.length} properties`);

  const remoteByUrl = new Map<string, Property>();
  for (const p of remoteProperties) {
    remoteByUrl.set(p.url, p);
  }

  const files = fs
    .readdirSync(folder)
    .filter((f) => f.endsWith(".md"))
    .map((f) => path.join(folder, f));

  let updated = 0;
  let skipped = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file, "utf-8");
    const { data } = matter(raw);

    if (!data.url) {
      skipped++;
      continue;
    }

    const remote = remoteByUrl.get(data.url);
    if (!remote) {
      skipped++;
      continue;
    }

    if (dryRun) {
      const oldVote = data.partner_vote || "pending";
      if (
        oldVote !== remote.partner_vote ||
        (data.partner_comment || "") !== remote.partner_comment
      ) {
        console.log(
          `  Would update ${path.basename(file)}: ${oldVote} -> ${remote.partner_vote}` +
            (remote.partner_comment ? ` ("${remote.partner_comment}")` : "")
        );
        updated++;
      }
    } else {
      const changed = updateFile(
        file,
        remote.partner_vote,
        remote.partner_comment
      );
      if (changed) {
        console.log(
          `  Updated ${path.basename(file)}: -> ${remote.partner_vote}` +
            (remote.partner_comment ? ` ("${remote.partner_comment}")` : "")
        );
        updated++;
      }
    }
  }

  console.log(
    `\n${dryRun ? "Would update" : "Updated"} ${updated} files, ${skipped} skipped.`
  );
}

main();
