import { defineConfig } from 'wxt';
import react from '@wxt-dev/module-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'Xevilo — Screen Recorder & Multi-Device Mockup Studio',
    short_name: 'Xevilo',
    description:
      'Studio-grade Chrome screen recorder & multi-device mockup studio. Capture, frame in realistic devices, style backgrounds, and export MP4.',
    version: '1.0.0',
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    permissions: ['activeTab', 'tabs', 'storage', 'unlimitedStorage', 'scripting', 'tabCapture', 'desktopCapture', 'offscreen', 'downloads'],
  },
});
