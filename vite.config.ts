import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

  // Caminho base para publicação no GitHub Pages
  base: "/product-cost/",

  // Diretório de saída da compilação
  build: {
    outDir: "dist",
  },

  // Configuração do servidor de desenvolvimento
  server: {
    port: 5173,
  },
});
