import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const api = loadEnv(mode, '..', 'ECOMIND_').ECOMIND_API_PROXY || 'http://127.0.0.1:8000'
  return {
    plugins: [react(), tailwindcss()],
    envDir: '..',
    server: {
      host: '127.0.0.1',
      proxy: { '/api': api, '/docs': api, '/openapi.json': api },
    },
    build: { rollupOptions: { output: { manualChunks: { charts: ['recharts'], motion: ['framer-motion'] } } } },
  }
})
