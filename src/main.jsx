import 'bootstrap/dist/css/bootstrap.css';
import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './styles.css';

const root = document.getElementById('root');
const preview = document.getElementById('product-preview');
const app = (
  <React.StrictMode>
    <BrowserRouter>
      <App preview={preview && JSON.parse(preview.textContent)} />
    </BrowserRouter>
  </React.StrictMode>
);

if (root.hasChildNodes()) {
  for (const control of root.querySelectorAll('[inert]')) control.inert = false;
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}
