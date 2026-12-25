import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// /api goes to `python api/local.py`. To use the deployed backend instead, set
// API_TARGET=https://dxxxx.cloudfront.net before npm run dev.
const target = process.env.API_TARGET ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": { target, changeOrigin: true } } },
});
