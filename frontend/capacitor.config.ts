import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.ionic.starter',
  appName: 'Barangay Connect',
  webDir: 'www',
  plugins: {
    Camera: {
      presentationStyle: 'fullscreen',
      saveToGallery: false
    },
    SplashScreen: {
      launchShowDuration: 3000,
      launchAutoHide: true,
      backgroundColor: '#065DFE',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false
    }
  },
  server: {
    cleartext: true,  // allow HTTP requests
    // url: 'http://192.168.62.242:8101'// remove 'url' because app is served from local www folder
  }
};

export default config;
