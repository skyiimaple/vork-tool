import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { macVendorAssetsPlugin } from './build/mac-vendor-assets'
import { pyodideAssetsPlugin } from './build/pyodide-assets'
export default defineConfig({
  plugins: [vue(), tailwind(), macVendorAssetsPlugin(), pyodideAssetsPlugin()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' },
  // Worker-only imports must be prebundled before the first Python run to avoid a page reload.
  optimizeDeps: { include: ['pyodide'] },
  server: {
    proxy: { '/api': { target: 'https://api.vorkweb.cn', changeOrigin: true } },
  },
  test: { environment: 'jsdom' },
})
