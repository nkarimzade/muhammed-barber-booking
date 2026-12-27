import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The build-time copy carries its packages with it (react-icons cannot be loaded by Node as it is).
  ssr: { noExternal: true },
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
