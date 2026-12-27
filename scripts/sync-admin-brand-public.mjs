/**
 * Copy root `public/brand` into fm-admin's public folder (single source of truth).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'public/brand');
const dest = path.join(root, 'apps/admin/public/brand');

await fs.mkdir(path.dirname(dest), { recursive: true });
await fs.rm(dest, { recursive: true, force: true });
await fs.cp(src, dest, { recursive: true });
console.log('sync-admin-brand-public: ok');