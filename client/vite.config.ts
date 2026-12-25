import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

function resolveCdnBaseUrl(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed) return "/";
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    base: resolveCdnBaseUrl(env.VITE_CDN_BASE_URL),
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src")
      }
    },
    build: {
      chunkSizeWarningLimit: 500,
      rollupOptions: {
        output: {
          manualChunks: {
            "react-vendor": ["react", "react-dom", "react-router-dom"],
            "query-form": ["@tanstack/react-query", "axios", "react-hook-form", "zod"],
            charts: ["recharts"],
            icons: ["lucide-react"]
          }
        }
      }
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: "http://localhost:5000",
          changeOrigin: true
        },
        "/uploads": {
          target: "http://localhost:5000",
          changeOrigin: true
        }
      }
    }
  };
});
