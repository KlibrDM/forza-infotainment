import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // During `npm run dev`, proxy the WebSocket + API to the Python app so the
  // frontend can always use same-origin URLs (exactly like in production).
  const backend = env.VITE_DEV_BACKEND ?? "http://localhost:8080";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      host: true,
      proxy: {
        // The Python app rejects cross-origin WebSocket handshakes. `changeOrigin`
        // rewrites Host to the backend, so rewrite Origin to match (dev only).
        "/ws": { target: backend, ws: true, changeOrigin: true, headers: { origin: new URL(backend).origin } },
        "/api": { target: backend, changeOrigin: true },
      },
    },
    build: {
      chunkSizeWarningLimit: 900,
    },
  };
});
