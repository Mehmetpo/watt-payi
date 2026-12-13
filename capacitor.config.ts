import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mehmetcebe.wattpayi',
  appName: 'Watt Payı',
  webDir: 'dist',
  // Dark-only UI: no white flash behind the WebView, light status-bar icons.
  backgroundColor: '#0B0C0E',
  plugins: {
    SystemBars: { style: 'DARK' },
    // Stays up until the web page has painted (main.tsx hides it); the
    // duration is only the fallback if that never happens.
    SplashScreen: { launchShowDuration: 3000, launchAutoHide: true, launchFadeOutDuration: 0, backgroundColor: '#0B0C0E' },
  },
};

export default config;
