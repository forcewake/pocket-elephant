import { defineConfig } from 'vite'

export default defineConfig({
  base: '/pocket-elephant/',
  optimizeDeps: { exclude: ['@electric-sql/pglite', '@electric-sql/pglite-pgvector'] },
  worker: { format: 'es' },
  build: { target: 'es2022', assetsInlineLimit: 0 }
})
