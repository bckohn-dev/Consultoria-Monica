import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { join } from 'node:path'

export function buildWeb(src, outDir, config, commercial = false, candidateOrigin = '') {
  return build({
    root: join(src,'scripts/netlify-dev/web'),
    mode: commercial ? 'netlify-commercial' : 'netlify-dev',
    configFile: false,
    envFile: false,
    publicDir: false,
    envPrefix: 'MCN_NO_BROWSER_ENV_',
    logLevel: 'error',
    define: { 'import.meta.env.MCN_CANDIDATE_ORIGIN': JSON.stringify(candidateOrigin), 'import.meta.env.VITE_FIREBASE_CONFIG': JSON.stringify(JSON.stringify(config)) },
    resolve: { alias: { '@': join(src,'src') } },
    plugins: [
      vue(),
      ...(commercial ? [{
        name: 'commercial-html',
        transformIndexHtml: {
          order: 'pre',
          handler: html => html.replace(/<div data-dev-banner[^>]*>[^<]*<\/div>/, '')
        }
      }] : [])
    ],
    build: { outDir, sourcemap: false, emptyOutDir: true }
  })
}
