import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the browser only talks to Vite (:3000); Vite forwards API
// calls to the API gateway, so the browser never makes a cross-origin request.
const gateway = 'http://localhost:4004';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': gateway,
      '/auth': gateway,
    },
  },
});
