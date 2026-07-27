import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_CONFIDENCE_THRESHOLD, DEFAULT_CURRENCY, MANIFEST_FILE, PRODUCTS_FILE,
  RENAME_MAP_FILE, REPORT_FILE, REVIEW_FILE, UPLOADS_DIR
} from './constants.js';
import { analyzePackageDesign } from './visual.js';
import { analyzeProductImage } from './product-parser.js';
import { readTextFromImage } from './ocr.js';
import { listImages, productKey, publicImagePath, readJson, relativeUploadPath, sha256, slugify, sortProducts, writeJson } from './file-utils.js';

function allProductImages(products) {
  return products.flatMap((product) => [product.image, ...(Array.isArray(product.variants) ? product.variants.map((variant) => variant.image) : [])]).filter(Boolean);
}

function existingProductKey(product) {
  return productKey(`${product.brand || ''} ${product.productLine || product.name || product.id || ''}`);
}

function findMatchingProduct(products, candidate) {
  const candidateKey = candidate.baseKey || productKey(`${candidate.brand} ${candidate.name}`);
  if (!candidateKey || candidate.brand === 'Unknown') return null;
  return products.find((product) => {
    const key = existingProductKey(product);
    const sameBrand = product.brand && product.brand.toLowerCase() === candidate.brand.toLowerCase();
    return sameBrand && key && (key === candidateKey || key.includes(candidateKey) || candidateKey.includes(key));
  }) || null;
}

function candidateVariant(candidate, imagePath) {
  const name = candidate.variant || candidate.size || candidate.color || candidate.flavor || 'Additional image';
  return {
    name, image: imagePath,
    ...(candidate.size ? { size: candidate.size } : {}),
    ...(candidate.volume ? { volume: candidate.volume } : {}),
    ...(candidate.flavor ? { flavor: candidate.flavor } : {}),
    ...(candidate.color ? { color: candidate.color } : {}),
    ...(candidate.variant ? { variant: candidate.variant } : {}),
    ...(candidate.spf ? { spf: candidate.spf } : {}),
    ...(candidate.gender ? { gender: candidate.gender } : {}),
    ...(candidate.collection ? { collection: candidate.collection } : {}),
    confidence: candidate.confidence
  };
}

function makeProduct(candidate, imagePath) {
  const product = {
    id: candidate.id || slugify(candidate.name), name: candidate.name, image: imagePath,
    price: 0, currency: DEFAULT_CURRENCY, inStock: true, note: '', category: candidate.category,
    brand: candidate.brand, tag: '', confidence: candidate.confidence,
    productLine: candidate.productLine, productName: candidate.productName, productType: candidate.productType, detectedCategory: candidate.detectedCategory,
    size: candidate.size, flavor: candidate.flavor, color: candidate.color, variant: candidate.variant,
    spf: candidate.spf, volume: candidate.volume, gender: candidate.gender, collection: candidate.collection,
    variants: [candidateVariant(candidate, imagePath)]
  };
  return Object.fromEntries(Object.entries(product).filter(([, value]) => value !== '' && value !== undefined));
}

function hasImage(product, imagePath) {
  return product.image === imagePath || (Array.isArray(product.variants) && product.variants.some((variant) => variant.image === imagePath));
}

function variantSignature(variant) {
  return productKey([variant.variant, variant.name, variant.size, variant.flavor, variant.color, variant.volume, variant.spf].filter(Boolean).join(' '));
}

function mergeIntoExisting(product, candidate, imagePath) {
  if (hasImage(product, imagePath)) return false;
  for (const field of ['productLine', 'productName', 'productType', 'size', 'flavor', 'color', 'variant', 'spf', 'volume', 'gender', 'collection']) {
    if (!product[field] && candidate[field]) product[field] = candidate[field];
  }
  if ((!product.category || product.category === 'Other') && candidate.category && candidate.category !== 'Other') product.category = candidate.category;
  if (!product.confidence || candidate.confidence > product.confidence) product.confidence = candidate.confidence;
  product.variants = Array.isArray(product.variants) ? product.variants : [];
  const incoming = candidateVariant(candidate, imagePath);
  const signature = variantSignature(incoming);
  const isDescriptiveVariant = signature && signature !== 'additional_image';
  if (product.variants.some((variant) => variant.image === imagePath || (isDescriptiveVariant && variantSignature(variant) === signature))) return false;
  product.variants.push(incoming);
  return true;
}

async function buildKnownAssets(products, manifest) {
  const knownPaths = new Set(allProductImages(products).map((image) => relativeUploadPath(image)).filter(Boolean));
  const knownHashes = new Map();
  for (const image of knownPaths) {
    try { knownHashes.set(await sha256(path.join(UPLOADS_DIR, image)), image); } catch { /* stale catalog path */ }
  }
  for (const [hash, record] of Object.entries(manifest?.files || {})) {
    if (record.status === 'added' || record.status === 'updated') knownHashes.set(hash, record.file);
  }
  return { knownPaths, knownHashes };
}

async function fileExists(file) { try { await fs.access(file); return true; } catch { return false; } }

async function uniqueTargetPath(suggestedFilename, reserved, sourceFile) {
  const extension = path.extname(suggestedFilename); const stem = path.basename(suggestedFilename, extension);
  let index = 1; let target = path.join(UPLOADS_DIR, suggestedFilename);
  if (path.resolve(target) === path.resolve(sourceFile)) { reserved.add(target); return target; }
  while (reserved.has(target) || await fileExists(target)) target = path.join(UPLOADS_DIR, `${stem}_${index++}${extension}`);
  reserved.add(target); return target;
}

function reviewItem(candidate, hash, reason) {
  return {
    file: candidate.sourceName, hash, confidence: candidate.confidence, confidencePercent: candidate.confidencePercent,
    reason, reasons: candidate.reasons,
    suggestedProduct: Object.fromEntries(Object.entries({
      id: candidate.id, name: candidate.name, brand: candidate.brand, productLine: candidate.productLine,
      productType: candidate.productType, detectedCategory: candidate.detectedCategory, category: candidate.category, size: candidate.size, flavor: candidate.flavor,
      color: candidate.color, variant: candidate.variant, spf: candidate.spf, volume: candidate.volume,
      gender: candidate.gender, collection: candidate.collection, filename: candidate.suggestedFilename
    }).filter(([, value]) => value !== '' && value !== undefined)),
    ocrText: candidate.ocrText
  };
}

function addRename(renameMap, source, target, status) {
  const existing = renameMap.find((entry) => entry.source === source || entry.target === target);
  if (existing) { existing.target = target; existing.status = status; return; }
  renameMap.push({ source, target, status, renamedAt: new Date().toISOString() });
}

function normalizeThreshold(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_CONFIDENCE_THRESHOLD;
  return numeric > 1 ? numeric / 100 : numeric;
}

export async function importProducts({ ocr, dryRun = false, threshold = DEFAULT_CONFIDENCE_THRESHOLD }) {
  const products = await readJson(PRODUCTS_FILE, []);
  if (!Array.isArray(products)) throw new Error(`${PRODUCTS_FILE} must contain a JSON array`);
  const manifestData = await readJson(MANIFEST_FILE, { files: {} });
  const manifest = manifestData && typeof manifestData === 'object' ? manifestData : { files: {} };
  manifest.files = manifest.files && typeof manifest.files === 'object' ? manifest.files : {};
  const previousReviews = await readJson(REVIEW_FILE, []);
  const renameMapData = await readJson(RENAME_MAP_FILE, []);
  const renameMap = Array.isArray(renameMapData) ? renameMapData : [];
  const { knownPaths, knownHashes } = await buildKnownAssets(products, manifest);
  const images = await listImages(UPLOADS_DIR); const runAt = new Date().toISOString(); const gate = normalizeThreshold(threshold);
  const report = {
    runAt, dryRun, threshold: gate, ocr: { available: ocr.available, engine: ocr.command || 'unavailable', language: ocr.language },
    visual: { configured: Boolean(process.env.CATALOG_VISION_CMD) }, added: [], updated: [], skipped: [], duplicate: [], needsReview: [],
    summary: { added: 0, updated: 0, skipped: 0, reviewNeeded: 0, duplicates: 0 }
  };
  const reviews = new Map(previousReviews.map((item) => [item.file, item])); const seenHashes = new Map(); const reservedTargets = new Set();
  for (const file of images) {
    const relativeName = path.relative(UPLOADS_DIR, file).replaceAll(path.sep, '/'); const hash = await sha256(file);
    let skipped;
    if (knownPaths.has(relativeName)) skipped = { file: relativeName, reason: 'Image is already referenced by products.json' };
    else if (knownHashes.has(hash)) skipped = { file: relativeName, duplicateOf: knownHashes.get(hash), reason: 'Image content matches an existing catalog image' };
    else if (seenHashes.has(hash)) skipped = { file: relativeName, duplicateOf: seenHashes.get(hash), reason: 'Duplicate image content in this import batch' };
    if (skipped) { report.duplicate.push(skipped); report.skipped.push(skipped); continue; }
    seenHashes.set(hash, relativeName);
    const ocrResult = await readTextFromImage(file, ocr);
    const visualResult = await analyzePackageDesign(file);
    const candidate = analyzeProductImage({ file, relativeName, ocrText: ocrResult.text, ocrEngine: ocrResult.engine, visualSignals: { ...visualResult.signals, engine: visualResult.engine } });
    if (candidate.confidence < gate) {
      const item = reviewItem(candidate, hash, ocrResult.error || 'Confidence is below the 90% import threshold'); reviews.set(relativeName, item); report.needsReview.push(item); continue;
    }
    const targetPath = await uniqueTargetPath(candidate.suggestedFilename, reservedTargets, file); const targetImagePath = publicImagePath(targetPath);
    const matched = findMatchingProduct(products, candidate);
    if (!dryRun && file !== targetPath) await fs.rename(file, targetPath);
    if (file !== targetPath) addRename(renameMap, relativeName, path.relative(UPLOADS_DIR, targetPath).replaceAll(path.sep, '/'), dryRun ? 'planned' : 'renamed');
    if (matched) {
      if (mergeIntoExisting(matched, candidate, targetImagePath)) {
        report.updated.push({ file: relativeName, product: matched.name, image: targetImagePath, action: 'Added image or variant to existing product', confidence: candidate.confidence });
        manifest.files[hash] = { file: targetImagePath, productId: matched.id, status: 'updated', importedAt: runAt };
      } else {
        const entry = { file: relativeName, product: matched.name, reason: 'The product already references this variant' }; report.duplicate.push(entry); report.skipped.push(entry);
      }
    } else {
      const product = makeProduct(candidate, targetImagePath); products.push(product); report.added.push({ file: relativeName, product: product.name, image: targetImagePath, confidence: candidate.confidence });
      manifest.files[hash] = { file: targetImagePath, productId: product.id, status: 'added', importedAt: runAt };
    }
    reviews.delete(relativeName);
  }
  const finalProducts = sortProducts(products); const finalReviews = [...reviews.values()].sort((a, b) => a.file.localeCompare(b.file));
  report.summary = { added: report.added.length, updated: report.updated.length, skipped: report.skipped.length, reviewNeeded: report.needsReview.length, duplicates: report.duplicate.length };
  if (!dryRun) {
    await writeJson(PRODUCTS_FILE, finalProducts); await writeJson(REVIEW_FILE, finalReviews); await writeJson(REPORT_FILE, report);
    await writeJson(RENAME_MAP_FILE, renameMap); await writeJson(MANIFEST_FILE, manifest);
  }
  return { report, products: finalProducts, reviews: finalReviews, renameMap };
}
