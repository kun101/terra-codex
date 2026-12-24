import { readFile, writeFile } from 'node:fs/promises';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from '../src/App.jsx';
import { CART_STORAGE_KEY, PROMO_STORAGE_KEY } from '../src/context/StoreContext.jsx';

// Match StoreProvider's local state before the first paint and hydration.
// Only touch text and attributes, never interpret storage values as HTML.
const restore = `<script>
// Keep links usable, but avoid native form submissions or lost edits before hydration.
for (const control of document.querySelectorAll('#root button, #root input, #root select')) {
  control.inert = true;
}
try {
  if (localStorage.getItem('${PROMO_STORAGE_KEY}') === '1') {
    document.querySelector('.promo-banner').remove();
  }
  const cart = JSON.parse(localStorage.getItem('${CART_STORAGE_KEY}'));
  if (Array.isArray(cart)) {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.querySelector('.cart-count').textContent = count;
    document.querySelector('.cart-link').setAttribute('aria-label', 'Cart, ' + count + ' items');
  }
} catch {}
</script>`;

const pages = {};
function render(path, preview) {
  const markup = renderToString(
    <StaticRouter location={path}>
      <App preview={preview} />
    </StaticRouter>,
  );
  const data = preview
    ? `<script type="application/json" id="product-preview">${JSON.stringify(preview).replaceAll('<', '\\u003c')}</script>`
    : '';
  pages[path] = `<div id="root">${markup}</div>${restore}${data}`;
}

render('/');
render('/shop');
const products = JSON.parse(await readFile('server/data/products.json', 'utf8'));
for (const { slug, category, categoryLabel, name, materials, image } of products) {
  render('/product/' + slug, { slug, category, categoryLabel, name, materials, image });
}
await writeFile('dist/.pages.json', JSON.stringify(pages));
