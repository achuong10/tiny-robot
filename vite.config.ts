import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Generated/ignored preview copies must not become part of this suite.
  test: { include: ["tests/**/*.test.{ts,tsx}"] },
  clearScreen: false,
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
  preview: { host: "127.0.0.1", port: 1421, strictPort: true },
  // React, PixiJS and the game share one ~680 kB chunk; it loads from local disk in the desktop shell.
  build: { target: ["es2022", "chrome105", "safari15"], chunkSizeWarningLimit: 800 },
});

