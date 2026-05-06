import React from 'react';
import ReactDOM from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import './index.css';

if (!window.location.hash && window.location.pathname !== '/' && window.location.pathname !== '/index.html') {
  window.history.replaceState(
    null,
    '',
    `/#${window.location.pathname}${window.location.search}`,
  );
}

console.log('React starting');
const rootElement = document.getElementById('root');
console.log('root element', rootElement);

import('./i18n')
  .then(() => {
    console.log('i18n loaded');
    return import('./App');
  })
  .then(({ default: App }) => {
    console.log('App module', App);
    if (!rootElement) throw new Error('Could not find root element to mount to');
    const root = ReactDOM.createRoot(rootElement);
    root.render(
      <React.StrictMode>
        <HelmetProvider>
          <App />
        </HelmetProvider>
      </React.StrictMode>
    );
    console.log('React render called');
  })
  .catch((err) => {
    console.error('React bootstrap error', err);
    if (rootElement) {
      rootElement.innerHTML = `<pre style="color:red;padding:1rem">Error: ${err?.message ?? err}</pre>`;
    }
  });
