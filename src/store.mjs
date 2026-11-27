// Tiny JSON-file store. The Sprite's disk persists, so this is the MVP
// memory: seen bounty slugs, the judol queue, digests. No database, no
// external service. Files under data/ are gitignored except *.example.*
// (see .gitignore) — real user data never goes into the public repo.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { config } from './config.mjs';

async function ensureDir() {
  await fs.mkdir(config.dataDir, { recursive: true });
}

export async function readJson(name, fallback) {
  try {
    const raw = await fs.readFile(path.join(config.dataDir, name), 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function writeJson(name, value) {
  await ensureDir();
  const tmp = path.join(config.dataDir, `.${name}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, path.join(config.dataDir, name));
}

export async function appendJsonl(name, obj) {
  await ensureDir();
  await fs.appendFile(
    path.join(config.dataDir, name),
    JSON.stringify({ ...obj, at: new Date().toISOString() }) + '\n',
    'utf8',
  );
}
