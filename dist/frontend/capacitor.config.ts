import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.myapp2',
  appName: 'MyLocalApp2',
  webDir: 'dist',
  server: {
    // let the WebView load the page with http://
    androidScheme: 'http',
    // also allow requests to other http:// endpoints
    cleartext: true
  }
};

export default config;
