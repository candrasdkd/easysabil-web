import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/common/ErrorBoundary';
import { BrowserRouter } from 'react-router';

// Tangani otomatis jika chunk file versi lama 404 karena ada deployment baru:
// muat ulang sekali. Kalau baru saja dimuat ulang (masih gagal), error
// dibiarkan sampai ke ErrorBoundary yang menampilkan tombol "Muat ulang",
// bukan ditelan sehingga layar kosong.
window.addEventListener('vite:preloadError', (event) => {
  const lastReload = sessionStorage.getItem('last_chunk_reload');
  const now = Date.now();
  if (!lastReload || now - Number(lastReload) > 10000) {
    event.preventDefault();
    sessionStorage.setItem('last_chunk_reload', String(now));
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fullScreen>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
