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
  },
};

export default defineConfig({
  css: { postcss: { plugins: [trimBootstrap] } },
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
