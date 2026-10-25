import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
  preview: { host: "127.0.0.1", port: 1421, strictPort: true },
  // PixiJS makes one ~550 kB chunk; it loads from local disk in the desktop shell.
  build: { target: ["es2022", "chrome105", "safari15"], chunkSizeWarningLimit: 800 },
});

