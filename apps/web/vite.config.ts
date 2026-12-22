/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import type { Plugin } from 'vite'

// In development the gateway (http://localhost:8080) serves the API and short-link redirects.
const gateway = process.env.GATEWAY_URL ?? 'http://localhost:8080'

// Content-Security-Policy as a <meta> tag in the production build, so it travels with the page wherever it is
// hosted (Vercel, nginx, the single-container server) without also applying to proxied short-link responses.
// frame-ancestors cannot be set from <meta>; X-Frame-Options: DENY covers it.
const csp = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.sentry.io https://*.posthog.com https://accounts.google.com",
  'frame-src https://accounts.google.com https://challenges.cloudflare.com',
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const cspMeta = (): Plugin => ({
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }],
})

export default defineConfig({
  plugins: [react(), tailwindcss(), cspMeta()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: {
    port: 5173,
    proxy: { '/api': { target: gateway, changeOrigin: false } },
  },
  build: {
    sourcemap: true,
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: 'charts', test: /node_modules[\\/](recharts|d3-|victory|decimal\.js|es-toolkit|@reduxjs|immer|reselect)/ },
            { name: 'vendor', test: /node_modules[\\/](@tanstack|i18next|react-i18next|@radix-ui|sonner|zod|react-hook-form|@hookform)/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
})
