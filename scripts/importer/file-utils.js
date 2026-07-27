import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { IMAGE_EXTENSIONS } from './constants.js';

export async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

export async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export async function sha256(file) {
  const buffer = await fs.readFile(file);
  return createHash('sha256').update(buffer).digest('hex');
}

export async function listImages(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listImages(absolutePath));
    } else if (IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(absolutePath);
    }
  }
  return files.sort((a, b) => a.localeCompare(b));
}

export function normalizeText(value = '') {
  return String(value)
    .normalize('NFKC')
    .replace(/[|*_~`]+/g, ' ')
    .replace(/[^\p{L}\p{N}.'%+&/-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(value = '') {
  return normalizeText(value)
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
}

export function productKey(value = '') {
  return slugify(value)
    .replace(/_\d+(?:\.\d+)?(?:ml|g|kg|l|oz|pcs?|pack)(?=_|$)/g, '')
    .replace(/_(?:spf_?\d+|cocoa_butter|cocoa_radiant|rosy_lips|original_care|vitamin_b3|black|white|blue|red|pink|green|purple|brown|orange|yellow|gold|silver|original|strawberry|cherry|watermelon|aloe|cocoa|rosy|sensitive|deep|bright|fresh|floral|mint|lemon|lavender|vanilla|honey|men|women|unisex|kids|baby)(?=_|$)/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function publicImagePath(file) {
  return `/uploads/${path.basename(file).replaceAll('\\', '/')}`;
}

export function relativeUploadPath(imagePath) {
  return imagePath?.replace(/^\/uploads\//, '').replaceAll('/', path.sep);
}

export function sortProducts(products) {
  return [...products].sort((a, b) => {
    const first = `${a.name || ''} ${a.id || ''}`.toLocaleLowerCase();
    const second = `${b.name || ''} ${b.id || ''}`.toLocaleLowerCase();
    return first.localeCompare(second);
  });
}

export function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
