import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { SurfaceApp } from './surfaces/SurfaceApp';
import './styles.css';

const surface = new URLSearchParams(window.location.search).get('surface');

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    {surface ? <SurfaceApp surface={surface} /> : <App />}
  </StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD && !window.desktop) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
