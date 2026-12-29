import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";

export default defineConfig({
  server: {
    host: "::",
    port: 8081,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "icon.svg",
        "favicon-64x64.png",
        "apple-touch-icon.png",
        "pwa-192x192.png",
        "pwa-512x512.png",
        "pwa-maskable-512x512.png",
        "assets/hero-finance.svg",
        "assets/goals-banner.svg",
        "assets/avatar-cartoon.svg",
        "assets/pin-vault.svg",
        "assets/receipt-scan.svg",
        "assets/money-tip.svg",
        "assets/empty-wallet.svg",
        "assets/analytics-art.svg",
        "assets/avatars/rakha.jpg",
        "assets/avatars/sasa.jpg",
        "assets/avatars/boy.svg",
        "assets/avatars/girl.svg",
        "assets/avatars/cat.svg",
        "assets/avatars/panda.svg",
        "assets/avatars/bunny.svg",
        "assets/avatars/shiba.svg",
        "assets/avatars/frog.svg",
        "assets/avatars/robot.svg",
      ],
      manifest: {
        name: "Rakha Finance — Pencatatan Keuangan Pribadi",
        short_name: "Rakha Finance",
        description:
          "Aplikasi PWA mobile pencatatan keuangan pribadi, scan foto struk, manajemen sumber dana, target tabungan, dan laporan bulanan.",
        theme_color: "#0284c7",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait-primary",
        scope: "/",
        start_url: "/",
        lang: "id-ID",
        categories: ["finance", "productivity"],
        icons: [
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        navigateFallback: "/index.html",
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts",
              expiration: {
                maxEntries: 12,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    minify: "esbuild",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-supabase": ["@supabase/supabase-js"],
          "vendor-charts": ["recharts"],
          "vendor-motion": ["framer-motion"],
          "vendor-query": ["@tanstack/react-query"],
        },
      },
    },
  },
});
