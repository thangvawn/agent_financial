import {defineConfig} from 'vite';
export default defineConfig({
  base: '/trading-office/',
  build: {outDir:'../../../frontend/public/trading-office',emptyOutDir:true,
    rollupOptions:{output:{manualChunks:{three:['three','three/addons/controls/OrbitControls.js'],markdown:['markdown-it']}}}}
});
