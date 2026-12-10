import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the app from /<repo-name>/; the deploy workflow sets BASE_PATH.
const base = process.env.BASE_PATH ?? '/'
const version = `${process.env.npm_package_version ?? '0.0.0'}+${process.env.GITHUB_SHA?.slice(0, 7) ?? 'dev'}`

// https://vite.dev/config/
export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Custom service worker (src/sw.ts) so we can handle push notifications.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false, // registered from React via useRegisterSW (src/app/UpdatePrompt.tsx)
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        name: 'Gym Fuel',
        short_name: 'Gym Fuel',
        description: 'Personal meal and macro tracker',
        lang: 'en',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0a0a0a',
        background_color: '#0a0a0a',
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,wasm}'], // manifest.webmanifest is added by the plugin,
        // Splash screens are only fetched by iOS at install time; don't precache them.
        globIgnores: ['**/apple-splash-*.png'],
      },
    }),
  ],
})
