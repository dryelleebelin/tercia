import node from "@astrojs/node";
import react from "@astrojs/react";
import vercel from "@astrojs/vercel";
import { defineConfig, envField } from "astro/config";

const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export default defineConfig({
  // Só para os endereços completos dos metadados. A Vercel informa o domínio na hora do build.
  site: production ? `https://${production}` : "http://localhost:4321",
  integrations: [react()],
  // O adaptador da Vercel não serve o site pronto fora dela. Aqui e no CI quem faz isso é o do Node.
  adapter: process.env.VERCEL ? vercel() : node({ mode: "standalone" }),
  // O servidor local só confia no endereço do pedido se ele estiver nesta lista, e a conferência da
  // origem depende disso. Na Vercel, o endereço já chega conferido.
  security: { allowedDomains: [{ hostname: "localhost" }] },
  devToolbar: { enabled: false },
  env: {
    schema: {
      DATABASE_URL: envField.string({ context: "server", access: "secret" }),
      ADDRESS_HMAC_KEY: envField.string({ context: "server", access: "secret", min: 32 }),
    },
  },
  vite: {
    // O Three.js passa de 500 kB, mas só é baixado depois da primeira pintura.
    build: { chunkSizeWarningLimit: 800 },
  },
});
