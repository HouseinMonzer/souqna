/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// robots.txt keeps private pages out of search results and points crawlers at the sitemap the API
// builds from live data. Link previews need absolute URLs, so og:image/og:url use VITE_SITE_URL.
const PRIVATE_PATHS = ['/admin', '/dashboard', '/checkout', '/account', '/cart', '/subscribe', '/forgot-password', '/reset-password', '/verify-email', '/verify-pending', '/auth/']

function seoFiles(): Plugin {
  let apiUrl = ''
  let siteUrl = ''
  return {
    name: 'souqna-seo-files',
    configResolved(config) {
      apiUrl = String(config.env.VITE_API_URL || '').replace(/\/+$/, '')
      siteUrl = String(config.env.VITE_SITE_URL || '').replace(/\/+$/, '')
    },
    transformIndexHtml() {
      const image = `${siteUrl}/og-image.png`
      return [
        { tag: 'meta', attrs: { property: 'og:image', content: image }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'twitter:image', content: image }, injectTo: 'head' },
        ...(siteUrl ? [{ tag: 'meta', attrs: { property: 'og:url', content: `${siteUrl}/` }, injectTo: 'head' as const }] : []),
      ]
    },
    generateBundle() {
      const lines = ['User-agent: *', 'Allow: /', ...PRIVATE_PATHS.map(p => `Disallow: ${p}`)]
      if (/^https?:\/\//.test(apiUrl)) lines.push('', `Sitemap: ${apiUrl}/sitemap.xml`)
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: lines.join('\n') + '\n' })
    },
  }
}

export default defineConfig({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [
    react(),
    tailwindcss(),
    seoFiles(),
  ],
  build: {
    target: 'es2020',
    sourcemap: false,
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react-vendor'
          if (/[\\/]node_modules[\\/](i18next|react-i18next)/.test(id)) return 'i18n-vendor'
          if (/[\\/]node_modules[\\/]zustand[\\/]/.test(id)) return 'state-vendor'
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
  server: {
    // Lets the client call /api/* on its own origin in dev (VITE_API_URL can stay empty)
    proxy: {
      '/api': { target: process.env.API_PROXY_TARGET || 'http://localhost:4000', changeOrigin: true },
    },
    warmup: {
      clientFiles: [
        './src/main.tsx',
        './src/App.tsx',
        './src/pages/HomePage.tsx',
        './src/components/layout/Navbar.tsx',
      ],
    },
  },
})
