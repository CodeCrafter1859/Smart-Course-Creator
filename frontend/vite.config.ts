import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  envDir: fileURLToPath(new URL('../backend/', import.meta.url)),
  envPrefix: 'VITE_API_ORIGIN',
  plugins: [react(), tailwindcss(),],
})
