import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeProductImage } from '../scripts/importer/product-parser.js';
import { productKey, slugify } from '../scripts/importer/file-utils.js';

test('parses brand, product family, category, size, and variants from OCR text', () => {
  const result = analyzeProductImage({
    file: 'photo.jpg',
    relativeName: 'photo.jpg',
    ocrText: 'Vaseline\nLip Therapy\nOriginal Care\nCocoa Butter\nNET WT. 17g',
    ocrEngine: 'tesseract'
  });

  assert.equal(result.brand, 'Vaseline');
  assert.match(result.name, /Vaseline/i);
  assert.equal(result.category, 'Cosmetic');
  assert.ok(result.variants.some((variant) => variant.size === '17g'));
  assert.ok(result.confidence >= 0.72);
});

test('creates stable catalog keys and clean filenames', () => {
  assert.equal(slugify('Mentholatum Acnes Creamy Wash'), 'mentholatum_acnes_creamy_wash');
  assert.equal(productKey('Nivea Lip Balm 200ml Cherry'), 'nivea_lip_balm');
});
