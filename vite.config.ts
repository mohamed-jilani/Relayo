import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { APP_NAME } from './src/config.ts'

// « vite build » : l'application installable. « --mode apercu » : une seule page HTML à partager.
export default defineConfig(({ mode }) => {
  const apercu = mode === 'apercu'
  return {
    // iOS 16.4 est la première version qui reçoit les notifications d'une application web.
    build: { outDir: apercu ? 'dist-apercu' : 'dist', target: ['safari16.4', 'chrome111'], cssTarget: ['safari16.4', 'chrome111'] },
    publicDir: apercu ? false : 'public',
    plugins: [
      react(),
      { name: 'nom-application', transformIndexHtml: (html: string) => html.replaceAll('%APP_NAME%', APP_NAME) },
      apercu
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            // /__/ appartient à Firebase (fenêtre de connexion) : ne jamais y servir l'application.
            workbox: { navigateFallbackDenylist: [/^\/__\//], globPatterns: ['**/*.{js,css,html,woff2,png,svg}'] },
            manifest: {
              name: APP_NAME, short_name: APP_NAME, lang: 'fr', display: 'standalone', start_url: '/',
              description: "Planning des missions pour chefs d'équipe de ménage",
              background_color: '#ffffff', theme_color: '#0b5d63',
              icons: [
                { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
          }),
    ],
  }
})
