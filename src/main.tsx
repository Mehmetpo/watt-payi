import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { I18nProvider } from './i18n/I18nContext';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/global.css';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { initTextScale } from './lib/textScale';

initTextScale();

// A launch always starts on Home, never on whatever screen was last open.
if (Capacitor.isNativePlatform() && window.location.pathname !== '/') {
  window.history.replaceState(null, '', '/');
}

// The page now shows the same frame as the native launch screen: swap to it.
if (Capacitor.isNativePlatform()) {
  requestAnimationFrame(() => void SplashScreen.hide({ fadeOutDuration: 0 }));
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </I18nProvider>
  </React.StrictMode>
);
