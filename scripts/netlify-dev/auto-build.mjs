import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { buildWeb } from '../build-netlify-web.mjs'
import { packProcessor } from './pack-processor.mjs'

const here = fileURLToPath(new URL('.',import.meta.url))
const src = fileURLToPath(new URL('../../',import.meta.url))
const {projectId,authDomain,apiKey,appId,messagingSenderId}=JSON.parse(process.env.MCN_WEB)
const cfg={projectId,authDomain,apiKey,appId,messagingSenderId}
if(Object.values(cfg).some(v=>v!==undefined&&(typeof v!=='string'||!/^[a-zA-Z0-9_.:-]{1,160}$/.test(v))))throw Error('Configuração pública inválida')
if(process.env.VERCEL_ENV==='production')throw Error('Compilação exclusiva de homologação')
if(cfg.projectId!=='catalogo-imoveis-dev'||cfg.authDomain!=='catalogo-imoveis-dev.firebaseapp.com'||!cfg.apiKey||!cfg.appId)throw Error('Dev')
const tmp=mkdtempSync(join(src,'node_modules','netlify-qa-'))

const out = join(tmp,'public')
const fn = join(tmp,'functions')
mkdirSync(fn)
// Tailwind and PostCSS resolve configuration from the project root.
process.chdir(src)
await buildWeb(src, out, cfg)
for(const f of readdirSync(join(out,'assets')))if(f.endsWith('.js')&&/catalogo-imoveis\.firebaseapp|catalogo-imoveis\.appspot|PRIVATE KEY/.test(readFileSync(join(out,'assets',f),'utf8')))throw Error('Conteúdo indevido')
copyFileSync(join(src,'public/placeholder-carrossel.jpg'),join(out,'placeholder-carrossel.jpg'))
copyFileSync(join(src,'public/default-placeholder.jpg'),join(out,'default-placeholder.jpg'))
writeFileSync(join(out,'_redirects'),'/catalogo-publico/catalogo.json /.netlify/functions/catalog 200!\n/api/admin /.netlify/functions/admin 200!\n/* /index.html 200\n')
writeFileSync(join(out,'_headers'),`/*
  X-Robots-Tag: noindex, nofollow
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'; img-src 'self' data: blob:
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/gestao-monica
  Cache-Control: private, no-store
/gestao-monica/*
  Cache-Control: private, no-store
/index.html
  Cache-Control: no-cache
/default-placeholder.jpg
  Cache-Control: no-cache
/placeholder-carrossel.jpg
  Cache-Control: no-cache
`)

const runtime = join(tmp,'processor/node_modules')
for (const arch of ['x64','arm64']) {
  const modules = join(here,'node_modules','.mcn-linux-'+arch,'node_modules')
  const shared = arch === 'x64' ? ['sharp','detect-libc','semver','@img/colour'] : []
  for (const name of [...shared,'@img/sharp-linux-'+arch,'@img/sharp-libvips-linux-'+arch]) {
    cpSync(join(modules,name), join(runtime,name), {recursive:true})
  }
}
packProcessor(tmp)
writeFileSync(join(tmp,'netlify.toml'),'[functions]\n  node_bundler = "esbuild"\n')
writeFileSync(join(tmp,'package.json'),'{"private":true,"type":"commonjs"}')
for (const [name,entry] of [['admin','admin-entry'],['catalog','public'],['media','media']]) {
  const media = name === 'media'
  const result = await build({
    entryPoints:[join(here,entry+'.mjs')], bundle:true, platform:'node', target:'node22',
    format:media ? 'esm' : 'cjs', metafile:true,
    outfile:media ? join(fn,'media.mjs') : join(tmp,name+'.cjs')
  })
  if (Object.keys(result.metafile.inputs).some(path => path.endsWith('catalogo-dev.json') || path.endsWith('_publishCatalog.js')))
    throw Error('Dependência indevida no servidor Dev')
  if (!media) copyFileSync(join(here,name+'-function.mjs'),join(fn,name+'.mjs'))
}
console.log(tmp)
