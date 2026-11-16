import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const root = path.dirname(fileURLToPath(import.meta.url))
export default defineConfig({
  root,
  plugins: [react()],
  base: '/',
  server: {
    host: '127.0.0.1', port: 5193, strictPort: true,
    fs: { allow: [path.resolve(root, '../..')] },
    proxy: { '/financials': 'http://127.0.0.1:8000' },
  },
  build: { outDir: path.resolve(root, '../../../output/qa/earnings-quality-preview/dist'), emptyOutDir: true },
})
