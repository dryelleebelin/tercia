import react from "@astrojs/react";
import { defineConfig } from "astro/config";

export default defineConfig({
  integrations: [react()],
  devToolbar: { enabled: false },
  vite: {
    // O Three.js passa de 500 kB, mas só é baixado depois da primeira pintura.
    build: { chunkSizeWarningLimit: 800 },
  },
});
