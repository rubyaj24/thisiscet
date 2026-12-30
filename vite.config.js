import { defineConfig } from 'vite';

export default defineConfig({
  assetsInclude: ['**/*.glb', '**/*.gltf'],
  server: {
    // Image drops into the pending folder crashed the Windows file watcher (EBUSY); images don't need HMR
    watch: { ignored: ['**/public/images/pending/**'] },
  },
});
