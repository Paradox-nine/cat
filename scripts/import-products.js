#!/usr/bin/env node
import { detectOcr } from './importer/ocr.js';
import { importProducts } from './importer/catalog.js';

const dryRun = process.argv.includes('--dry-run');
const thresholdArgument = process.argv.find((argument) => argument.startsWith('--threshold='));
const threshold = thresholdArgument ? Number.parseFloat(thresholdArgument.split('=')[1]) : undefined;

function printSection(title, entries) {
  console.log(`\n${title}: ${entries.length}`);
  for (const entry of entries.slice(0, 20)) {
    const label = entry.product || entry.file;
    const detail = entry.reason || entry.image || entry.duplicateOf || '';
    console.log(`  - ${label}${detail ? ` — ${detail}` : ''}`);
  }
  if (entries.length > 20) console.log(`  ... and ${entries.length - 20} more`);
}

try {
  const ocr = await detectOcr();
  console.log(`OCR: ${ocr.available ? `available (${ocr.command})` : 'not found; images below 90% will go to review.json'}`);
  const result = await importProducts({ ocr, dryRun, threshold: Number.isFinite(threshold) ? threshold : undefined });
  printSection('Added', result.report.added);
  printSection('Updated', result.report.updated);
  printSection('Skipped', result.report.skipped);
  printSection('Duplicates', result.report.duplicate);
  printSection('Review Needed', result.report.needsReview);
  console.log(`\n${dryRun ? 'Dry run complete.' : 'Import complete.'}`);
  console.log(`Products: ${result.products.length}`);
  console.log(`Review file: public/data/review.json (${result.reviews.length} pending)`);
  console.log(`Summary: ${JSON.stringify(result.report.summary)}`);
} catch (error) {
  console.error(`Import failed: ${error.message}`);
  process.exitCode = 1;
}
