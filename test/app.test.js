import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('serves the catalog page and public catalog data', async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const home = await fetch(`${baseUrl}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /data-product-grid/);

  const products = await fetch(`${baseUrl}/data/products.json`);
  assert.equal(products.status, 200);
  const productData = await products.json();
  assert.ok(Array.isArray(productData));
  if (productData[0]?.image) {
    const image = await fetch(`${baseUrl}${productData[0].image}`);
    assert.equal(image.status, 200);
  }

  const site = await fetch(`${baseUrl}/data/site.json`);
  assert.equal(site.status, 200);
  assert.equal(typeof (await site.json()).name, 'string');
});

test('returns a JSON error for an unknown API route', async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));

  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/missing`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'API route not found' });
});
