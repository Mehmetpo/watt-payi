import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mehmetcebe.wattpayi',
  appName: 'Watt Payı',
  webDir: 'dist',
  // Dark-only UI: no white flash behind the WebView, light status-bar icons.
  backgroundColor: '#0B0C0E',
  plugins: { SystemBars: { style: 'DARK' } },
};

export default config;
