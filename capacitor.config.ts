import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.retrovault.arcade',
  appName: 'RetroVault',
  webDir: 'dist',
  android: {
    backgroundColor: '#0a0b10',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#0a0b10',
    },
  },
};

export default config;
