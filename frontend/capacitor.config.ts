import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pkpos.app',
  appName: 'PK POS',
  webDir: 'dist',
  /*
  server: {
    // UNTUK LIVE RELOAD DI EMULATOR ANDROID:
    url: 'http://10.0.2.2:3000',
    cleartext: true, // Allow HTTP (non-HTTPS) connections
  },
  */
  android: {
    allowMixedContent: true, // Allow HTTP API calls from HTTPS context
    backgroundColor: '#151515',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      androidSplashResourceName: 'splash',
      backgroundColor: '#151515',
    },
  },
};

export default config;
