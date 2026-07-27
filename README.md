# Smart Catalog

Modern product catalog for a physical shop. Customers can discover products and build a selection list before visiting; there is no checkout or online payment flow.

## Step 1 foundation

This step includes:

- Express server entry point
- Static frontend delivery from `public/`
- Versioned `/api` route namespace
- Health endpoint at `/api/health`
- Basic 404 handling for pages and API routes
- Configuration through environment variables

## Run locally

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

Verify the API with:

```bash
curl http://localhost:3000/api/health
```

## Edit the shop and products

The catalog is file-based, so no database setup is required for product changes:

- Website settings: `public/data/site.json`
- Product list: `public/data/products.json`
- Product images: `public/uploads/`

After editing a JSON file, refresh the browser. Keep `products.json` as an array, even when it contains only one product. Visitors can add a product to their selection, change its quantity, and see the total item count and total price automatically:

```json
[
  {
    "id": "atlas-ceramic-mug",
    "name": "Atlas ceramic mug",
    "image": "/uploads/atlas-ceramic-mug.jpg",
    "price": 18.5,
    "currency": "USD",
    "inStock": true,
    "note": "Hand-thrown stoneware with a quiet finish.",
    "category": "Home rituals",
    "brand": "Atelier North",
    "tag": "Staff pick"
  }
]
```

For the website name and logo, edit `public/data/site.json`. Set `logo` to an image path such as `/uploads/logo.png`; leave it empty to use the built-in icon.

Use `inStock: true` or `inStock: false`. Price must be a number, not a quoted string. Image paths are relative to the `public/` directory.

For products with color or shade choices, add a `colors` array to that product in `public/data/products.json`. The customer chooses the color on the product card before clicking **Add to selection**. They can change it again in the selection list.

```json
{
  "id": "bella-matte-lipstick",
  "name": "Bella Matte Lipstick",
  "colors": ["Classic Red", "Rose Pink", "Nude", "Coral"]
}
```

Add the `colors` field to any existing product; do not create a second product just for each color.

Use simple category names so they are easy to understand: `Cosmetic`, `Electronic`, `Fashion`, `Home`, `Food`, or `Other`. Clicking a category filters the products. The Favorite button saves products in the browser and shows them in the Favorites section.

## Automatic image importer

Run the importer whenever new images arrive:

```bash
npm run import-products
```

The importer scans `public/uploads`, reads package text with Tesseract OCR when it is installed, detects product and brand information, groups colors/fragrances/flavors/sizes into variants, skips duplicate image content, and renames only high-confidence images without re-encoding them.

Generated files:

- `public/data/products.json` — sorted catalog products
- `public/data/review.json` — images that need human confirmation
- `public/data/import-report.json` — Added, Updated, Duplicate, and Needs Review results
- `data/import-manifest.json` — image hashes used to prevent repeat imports

If Tesseract is not on the system PATH, set its executable location before running:

```powershell
$env:TESSERACT_CMD = 'C:\Program Files\Tesseract-OCR\tesseract.exe'
npm.cmd run import-products
```

The importer uses a 90% confidence gate by default. OCR is always attempted first (two Tesseract layout passes), then an optional package-design/logo adapter is consulted through `CATALOG_VISION_CMD`. Images below the gate remain in `review.json`; they are never renamed or added to the catalog. Set `TESSERACT_LANG` when the package text is not English.

Generated files also include `public/data/rename-map.json`, which records every planned or completed source-to-target rename. Product records preserve the existing shop fields and add structured attributes such as `productLine`, `productType`, `size`, `flavor`, `color`, `variant`, `spf`, `volume`, `gender`, `collection`, and `confidence`. `detectedCategory` contains the detailed category while the legacy `category` field remains compatible with the site filters.

Use `npm.cmd run import-products -- --dry-run` to inspect the report without renaming images or changing the catalog. The threshold accepts either a fraction (`--threshold=0.9`) or a percentage (`--threshold=90`).

## Planned structure

```text
smart-catalog-node/
├── public/              # HTML, CSS, browser JavaScript, UI components, assets
├── src/
│   ├── api/             # REST routes and controllers
│   ├── config/          # Environment and app configuration
│   └── db/              # SQLite implementation with a PostgreSQL-friendly boundary
├── data/                # Local SQLite files (ignored by git)
├── uploads/             # Local image uploads (ignored by git)
├── server.js            # Process entry point
└── package.json
```
