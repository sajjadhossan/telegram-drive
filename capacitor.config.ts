import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tgdrive.mtproto',
  appName: 'TGDrive MTProto',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
