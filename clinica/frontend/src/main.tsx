import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/playfair-display/400-italic.css';
import '@fontsource/allura/400.css';
import './index.css';
import App from './App';
import { AuthProvider } from '@/lib/auth';
import { CatalogProvider } from '@/lib/catalog';
import { CookieConsentProvider } from '@/components/CookieConsent';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CatalogProvider>
          <CookieConsentProvider>
            <App />
          </CookieConsentProvider>
        </CatalogProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
