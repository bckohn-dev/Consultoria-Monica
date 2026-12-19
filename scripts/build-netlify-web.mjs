import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { join } from 'node:path'

export function buildWeb(src, outDir, config) {
  return build({
    root: join(src,'scripts/netlify-dev/web'),
    mode: 'netlify-dev',
    configFile: false,
    envFile: false,
    publicDir: false,
    envPrefix: 'MCN_NO_BROWSER_ENV_',
    logLevel: 'error',
    define: { 'import.meta.env.VITE_FIREBASE_CONFIG': JSON.stringify(JSON.stringify(config)) },
    resolve: { alias: { '@': join(src,'src') } },
    plugins: [vue()],
    build: { outDir, sourcemap: false, emptyOutDir: true }
  })
}
