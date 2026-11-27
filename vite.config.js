import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The inventory app runs on your own computer (or any static host) and talks to the hub on Render
// (VITE_HUB_URL in .env.local). `npm run dev` opens it on http://localhost:5175.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5175, open: true },
  preview: { port: 5175, open: true },
})
