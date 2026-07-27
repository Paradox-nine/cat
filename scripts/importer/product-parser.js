import path from 'node:path';
import {
  CATEGORY_RULES,
  COLOR_WORDS,
  FLAVOR_WORDS,
  GENERIC_FILENAME_PATTERN,
  GENDER_WORDS,
  KNOWN_BRANDS,
  PRODUCT_TYPE_RULES,
  VARIANT_WORDS
} from './constants.js';
import { normalizeText, productKey, slugify } from './file-utils.js';

const NOISE_WORDS = new Set([
  'the', 'and', 'with', 'for', 'from', 'new', 'best', 'worlds', 'number', 'brand',
  'care', 'helps', 'moisturize', 'dry', 'lips', 'net', 'wt', 'made', 'in', 'use',
  'daily', 'formula', 'natural', 'beauty', 'skin', 'volume', 'size'
]);

function titleCase(value) {
  return normalizeText(value).split(' ').map((word) => {
    if (word.length <= 3 && /^[a-z]+$/i.test(word)) return word.toUpperCase();
    return `${word[0]?.toUpperCase() || ''}${word.slice(1).toLowerCase()}`;
  }).join(' ').trim();
}

function textLines(text) {
  return String(text || '').split(/\r?\n/).map((line) => normalizeText(line))
    .filter((line) => line.length >= 2 && line.length <= 120);
}

function findBrand(text, visual = {}) {
  if (visual.brand) return titleCase(visual.brand);
  const lower = text.toLowerCase();
  return [...KNOWN_BRANDS].sort((a, b) => b.length - a.length)
    .find((brand) => lower.includes(brand.toLowerCase())) || '';
}

function findProductType(text, visual = {}) {
  if (visual.productType) return titleCase(visual.productType);
  const lower = text.toLowerCase();
  return Object.entries(PRODUCT_TYPE_RULES).sort((a, b) => b[1].join('').length - a[1].join('').length)
    .find(([, terms]) => terms.some((term) => lower.includes(term)))?.[0] || '';
}

function findCategory(text, productType) {
  if (productType && ['Coffee', 'Snack'].includes(productType)) return 'Food';
  if (productType && productType === 'Medicine') return 'Other';
  if (productType && productType !== 'Other') return 'Cosmetic';
  const lower = text.toLowerCase();
  if (/(coffee|café|cafe)/i.test(lower)) return 'Coffee';
  if (/(snack|biscuit|cookie|candy|chocolate|chips)/i.test(lower)) return 'Snack';
  if (/(medicine|tablet|capsule|syrup)/i.test(lower)) return 'Medicine';
  if (/\bbaby\b|newborn/i.test(lower)) return 'Baby Care';
  let best = { category: 'Other', score: 0 };
  for (const [category, terms] of Object.entries(CATEGORY_RULES)) {
    const score = terms.reduce((total, term) => total + (lower.includes(term) ? 1 : 0), 0);
    if (score > best.score) best = { category, score };
  }
  return best.category === 'Cosmetic' ? 'Other' : best.category;
}

function firstMatch(text, regex) {
  return text.match(regex)?.[1] || '';
}

function findSizes(text) {
  return [...new Set([...text.matchAll(/\b(\d+(?:\.\d+)?)\s?(ml|g|kg|l|oz|pcs?|pack)\b/gi)]
    .map((match) => `${match[1]}${match[2].toLowerCase()}`))];
}

function findSpf(text) {
  const match = text.match(/\bSPF\s*([0-9]{1,3})\b/i);
  return match ? `SPF ${match[1]}` : '';
}

function findVolume(text) {
  return firstMatch(text, /\b(\d+(?:\.\d+)?)\s?(ml|l|fl\.?\s?oz)\b/i)
    .replace(/\s+/g, '').toLowerCase();
}

function wordsFound(text, words) {
  const lower = text.toLowerCase();
  return words.filter((word) => lower.includes(word.toLowerCase())).map(titleCase)
    .filter((value, index, values) => values.indexOf(value) === index);
}

function findGender(text) {
  return wordsFound(text, GENDER_WORDS)[0] || '';
}

function findColors(text) {
  return wordsFound(text, COLOR_WORDS);
}

function findFlavors(text) {
  return wordsFound(text, FLAVOR_WORDS);
}

function findVariant(text, sizes, colors, flavors, spf, visual = {}) {
  if (visual.variant) return titleCase(visual.variant);
  const terms = [...new Set([...flavors, ...colors, ...wordsFound(text, VARIANT_WORDS)])]
    .filter((term) => !['Original'].includes(term));
  const variant = terms.filter((term, index) => terms.indexOf(term) === index).join(' ');
  return [variant, spf, sizes[0]].filter(Boolean).join(' ').trim();
}

function removeKnownParts(value, brand, productType, sizes, variant) {
  let result = normalizeText(value);
  for (const part of [brand, productType, ...sizes, variant]) {
    if (part) result = result.replace(new RegExp(part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
  }
  return normalizeText(result);
}

function findProductLine(lines, brand, productType) {
  const candidate = lines.find((line) => {
    const lower = line.toLowerCase();
    return (!brand || !lower.includes(brand.toLowerCase())) && (!productType || lower.includes(productType.toLowerCase())) && line.split(/\s+/).length >= 2;
  });
  return candidate ? titleCase(candidate) : '';
}

function findProductName(lines, filename, brand, productType, sizes, variant) {
  const useful = lines.find((line) => {
    const lower = line.toLowerCase();
    const words = lower.split(/\s+/).filter(Boolean);
    return words.length >= 2 && !/^net\s+wt/i.test(line) && !/^made\s+in/i.test(line)
      && words.some((word) => !NOISE_WORDS.has(word.replace(/[^a-z]/g, '')))
      && (!productType || lower.includes(productType.toLowerCase()) || (brand && lower.includes(brand.toLowerCase())));
  });
  let name = useful || lines.find((line) => line.split(/\s+/).length >= 2) || '';
  name = removeKnownParts(name, '', '', sizes, variant);
  if (brand && !name.toLowerCase().includes(brand.toLowerCase())) name = `${brand} ${name}`.trim();
  if (!name && !GENERIC_FILENAME_PATTERN.test(filename)) name = path.parse(filename).name.replace(/[_-]+/g, ' ');
  return titleCase(name);
}

function buildBaseName(brand, productName, productLine, productType, sizes, variant) {
  const body = productLine || productName || productType || 'Unidentified product';
  const cleanBody = removeKnownParts(body, brand, '', sizes, variant);
  return titleCase([brand, cleanBody || productType].filter(Boolean).join(' ')).trim();
}

function confidenceScore({ ocrText, ocrEngine, brand, productName, productLine, productType, category, fields, visual }) {
  let confidence = 0;
  if (ocrEngine === 'tesseract' && ocrText.trim().length >= 8) confidence += 0.28;
  if (brand) confidence += 0.20;
  if (productName) confidence += 0.20;
  if (productLine || productType) confidence += 0.10;
  if (category && category !== 'Other') confidence += 0.08;
  if (Object.values(fields).some(Boolean)) confidence += 0.06;
  if (visual?.confidence >= 0.9) confidence += 0.08;
  return Math.min(1, Number(confidence.toFixed(2)));
}

export function analyzeProductImage({ file, relativeName, ocrText, ocrEngine, visualSignals = {} }) {
  const filename = path.basename(file);
  const normalizedOcr = normalizeText(ocrText).replace(/\s+(?=[A-Z][a-z])/g, '\n');
  const lines = textLines(ocrText);
  const filenameText = path.parse(filename).name.replace(/[_-]+/g, ' ');
  const searchText = `${ocrText}\n${filenameText}`.trim();
  const brand = findBrand(searchText, visualSignals);
  const productType = findProductType(searchText, visualSignals);
  const category = findCategory(searchText, productType);
  const sizes = findSizes(searchText);
  const size = sizes[0] || '';
  const spf = findSpf(searchText);
  const volume = findVolume(searchText);
  const colors = findColors(searchText);
  const flavors = findFlavors(searchText);
  const gender = findGender(searchText);
  const variant = findVariant(searchText, sizes, colors, flavors, spf, visualSignals);
  const productLine = visualSignals.productLine ? titleCase(visualSignals.productLine) : findProductLine(lines, brand, productType);
  const rawName = findProductName(lines, filename, brand, productType, sizes, variant);
  const productName = buildBaseName(brand, rawName, productLine, productType, sizes, variant);
  const fields = { productLine, productType, size, flavor: flavors[0] || '', color: colors[0] || '', spf, volume, gender, collection: visualSignals.collection || '' };
  const confidence = confidenceScore({ ocrText, ocrEngine, brand, productName, productLine, productType, category, fields, visual: visualSignals });
  const reasons = [];
  if (ocrEngine !== 'tesseract' || ocrText.trim().length < 8) reasons.push('OCR text was not available or was too short');
  if (!brand) reasons.push('brand was not confidently detected');
  if (!productName || /^Unidentified product$/i.test(productName)) reasons.push('product name was not confidently detected');
  if (!productType) reasons.push('product type was not confidently detected');
  if (category === 'Other') reasons.push('category was not confidently detected');

  const id = productKey(productName || `${brand} ${productType}`) || slugify(path.parse(filename).name);
  return {
    sourceFile: file,
    sourceName: relativeName,
    ocrText: String(ocrText || '').slice(0, 10000),
    ocrEngine,
    visualEngine: visualSignals.engine || 'unavailable',
    confidence,
    confidencePercent: Math.round(confidence * 100),
    reasons,
    id,
    name: productName || 'Unidentified product',
    brand: brand || 'Unknown',
    productLine,
    productName,
    productType,
    category,
    detectedCategory: productType || category,
    size,
    flavor: flavors[0] || '',
    color: colors[0] || '',
    variant,
    spf,
    volume,
    gender,
    collection: visualSignals.collection || '',
    sizes,
    colors,
    flavors,
    variants: sizes.map((value) => ({ name: variant || value, size: value })),
    suggestedFilename: `${slugify(productName || `${brand} ${productType}`) || 'unidentified-product'}${path.extname(filename).toLowerCase()}`,
    baseKey: productKey(`${brand} ${productName || productLine || productType}`)
  };
}
