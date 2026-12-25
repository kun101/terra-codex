import { expect, test } from '@playwright/test';

test('storefront catalog preserves product data and review text in scoring order', async ({ request }) => {
  const { products } = await (await request.get('/api/products')).json();
  const compact = await (await request.get('/storefront/catalog.json')).json();
  expect(compact.products.map(({ reviews, ...product }) => ({
    ...product,
    reviews: reviews.map((id) => compact.texts[id]),
  }))).toEqual(products.map(({ reviews, ...product }) => ({
    ...product,
    reviews: reviews.map(({ title, body }) => ({ title, body })),
  })));
});
