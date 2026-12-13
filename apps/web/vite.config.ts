import { fileURLToPath } from 'node:url'
import { pickableThemes } from '@app/api/invitation-model'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

import { weddingBrand, weddingOrigin } from './src/lib/brand.ts'

const api = process.env.API_URL ?? 'http://localhost:3000'

/** The public pages for search engines. Invitations, the Studio and the API are left out on purpose. */
function sitemap() {
  const paths = [
    '/',
    '/tema',
    ...pickableThemes.map((theme) => `/tema/${theme.id}`),
    '/coba/booth',
    '/coba/kamera',
    '/kontak',
    '/privasi',
    '/ketentuan',
  ]
  const urls = paths.map((path) => `  <url><loc>${weddingOrigin}${path}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

/**
 * Two files that come from the build: sitemap.xml, and 404.html, a copy of index.html. Cloudflare serves
 * 404.html with a 404 status for unknown paths, and the app then shows its own not found page.
 */
function siteFiles(): Plugin {
  return {
    name: 'site-files',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') throw new Error('index.html is missing from the build')
      this.emitFile({ type: 'asset', fileName: '404.html', source: index.source })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
    },
  }
}

export default defineConfig({
  envDir: '../..',
  plugins: [
    react(),
    tailwindcss(),
    siteFiles(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: weddingBrand,
        short_name: weddingBrand,
        theme_color: '#f6f0e5',
        background_color: '#f6f0e5',
        display: 'standalone',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api/, /^\/rpc/],
        // 404.html is for the server only: the app shell is already cached as index.html.
        globIgnores: ['404.html'],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    proxy: { '/api': api, '/rpc': api },
  },
})
