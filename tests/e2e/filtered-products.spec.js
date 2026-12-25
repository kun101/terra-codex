import { expect, test } from '@playwright/test';

test('filtered lists preserve complete products and encode empty results', async ({ request }) => {
  const { products } = await (await request.get('/api/products')).json();
  const vases = products
    .filter((product) => product.category === 'vases')
    .sort((a, b) => a.price - b.price || a.slug.localeCompare(b.slug));
  const response = await request.get('/api/products?category=vases&sort=price-asc');
  expect(response.headers()['content-type']).toContain('application/json');
  expect(await response.json()).toEqual({ products: vases, total: vases.length });
  const empty = await request.get('/api/products?q=nonexistent-product');
  expect(await empty.json()).toEqual({ products: [], total: 0 });
});
