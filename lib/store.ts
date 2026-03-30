import type { Property } from "./types";

const BLOB_NAME = "properties.json";

interface Store {
  getAll(): Promise<Property[]>;
  upsert(property: Property): Promise<void>;
  updateVote(
    id: string,
    vote: Property["partner_vote"],
    comment: string
  ): Promise<boolean>;
}

// --- Vercel Blob backend ---

async function blobRead(): Promise<Record<string, Property>> {
  const { list, getDownloadUrl } = await import("@vercel/blob");
  const blobs = await list({ prefix: BLOB_NAME, limit: 1 });
  const match = blobs.blobs.find((b) => b.pathname === BLOB_NAME);
  if (!match) return {};
  const downloadUrl = await getDownloadUrl(match.url);
  const res = await fetch(downloadUrl);
  return res.json();
}

async function blobWrite(data: Record<string, Property>): Promise<void> {
  const { put } = await import("@vercel/blob");
  await put(BLOB_NAME, JSON.stringify(data), {
    access: "private",
    addRandomSuffix: false,
  });
}

const blobStore: Store = {
  async getAll() {
    return Object.values(await blobRead());
  },

  async upsert(property) {
    const data = await blobRead();
    data[property.id] = { ...data[property.id], ...property };
    await blobWrite(data);
  },

  async updateVote(id, vote, comment) {
    const data = await blobRead();
    if (!data[id]) return false;
    data[id].partner_vote = vote;
    data[id].partner_comment = comment;
    await blobWrite(data);
    return true;
  },
};

// --- Local JSON file backend ---

function localRead(): Record<string, Property> {
  const fs = require("fs");
  const path = require("path");
  const file = path.join(process.cwd(), "data", "properties.json");
  if (!fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function localWrite(data: Record<string, Property>) {
  const fs = require("fs");
  const path = require("path");
  const dir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "properties.json"),
    JSON.stringify(data, null, 2),
    "utf-8"
  );
}

const jsonStore: Store = {
  async getAll() {
    return Object.values(localRead());
  },

  async upsert(property) {
    const data = localRead();
    data[property.id] = { ...data[property.id], ...property };
    localWrite(data);
  },

  async updateVote(id, vote, comment) {
    const data = localRead();
    if (!data[id]) return false;
    data[id].partner_vote = vote;
    data[id].partner_comment = comment;
    localWrite(data);
    return true;
  },
};

// --- Pick backend based on env ---

const useBlob = !!process.env.BLOB_READ_WRITE_TOKEN;

export const store: Store = useBlob ? blobStore : jsonStore;
