import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Forward /api calls to the FastAPI backend during development.
    proxy: { "/api": "http://localhost:8000" },
  },
});
