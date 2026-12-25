import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Keep Bootstrap's reset and the components used by the storefront.
// Restrict pruning to the dependency so dynamic app classes stay intact.
const bootstrapClasses = new Set([
  'btn', 'btn-check', 'active', 'disabled', 'show', 'nav-link', 'container', 'small',
]);

const trimBootstrap = {
  postcssPlugin: 'trim-bootstrap',
  Once(root) {
    if (!root.source.input.file?.endsWith('bootstrap.css')) return;
    root.walkRules((rule) => {
      const selectors = rule.selectors.filter((selector) =>
        [...selector.matchAll(/\.([\w-]+)/g)].every(([, name]) => bootstrapClasses.has(name)),
      );
      if (selectors.length) rule.selectors = selectors;
      else rule.remove();
    });

    // The storefront uses Bootstrap variables only through Bootstrap's
    // own rules. Include references inside other variables and fallbacks.
    const referenced = new Set();
    root.walkDecls(({ value }) => {
      for (const [, name] of value.matchAll(/var\(\s*(--bs-[\w-]+)/g)) referenced.add(name);
    });
    root.walkDecls(/^--bs-/, (declaration) => {
      if (!referenced.has(declaration.prop)) declaration.remove();
    });
  },
};

// The storefront has a single small, shared stylesheet with root-relative
// font URLs. Send it with the HTML so first paint needs no CSS round trip.
const inlineEntryCss = {
  name: 'inline-entry-css',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      return html.replace(/<link rel="stylesheet" crossorigin href="\/([^"]+\.css)">/g, (tag, file) => {
        const asset = bundle?.[file];
        if (asset?.type !== 'asset') return tag;
        const css = Buffer.from(asset.source).toString('utf8');
        if (/<\/style/i.test(css)) return tag;
        return `<style>${css}</style>`;
      });
    },
  },
};

export default defineConfig(({ isSsrBuild }) => ({
  css: { postcss: { plugins: [trimBootstrap] } },
  plugins: [react(), inlineEntryCss],
  build: {
    outDir: isSsrBuild ? 'node_modules/.vite/prerender' : 'dist',
    copyPublicDir: !isSsrBuild,
    sourcemap: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        entryFileNames: isSsrBuild ? 'render.mjs' : 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/storefront': 'http://localhost:3000',
    },
  },
}));
