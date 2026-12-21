import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { buildWeb } from '../build-netlify-web.mjs'
import {candidateOrigin,checkSite} from './profile.mjs'
import {renderPage} from './pages.mjs'
import {routeMetadata} from '../../shared/pageMetadata.js'
import { packProcessor } from './pack-processor.mjs'

const here = fileURLToPath(new URL('.',import.meta.url))
const src = fileURLToPath(new URL('../../',import.meta.url))
const args = process.argv.slice(2)
if(args.some(arg=>!['--commercial','--candidate','--rehearse'].includes(arg)))throw Error('Opção de compilação desconhecida')
const live = args.includes('--commercial')
const rehearsal = args.includes('--rehearse')
const candidate = args.includes('--candidate')
if((candidate || rehearsal) && !live)throw Error('Selecione o perfil comercial')
if(live && (process.env.FIREBASE_ADMIN_PRIVATE_KEY || process.env.FIREBASE_ADMIN_CLIENT_EMAIL ||
    process.env.MCN_DEV_ORIGIN || process.env.VERCEL_ENV || process.env.CONTEXT ||
    process.env.CATALOG_PUBLISH_HOOK))throw Error('Use compilação local isolada, sem credenciais')
const site = rehearsal ? '00000000-0000-4000-8000-000000000001' : live ? checkSite(process.env.MCN_COMMERCIAL_SITE_ID) : ''
const mock = {projectId:'mcn-catalogo-sp-24bck',authDomain:'mcn-catalogo-sp-24bck.firebaseapp.com',
  apiKey:'fixture-only',appId:'fixture-only'}
const {projectId,authDomain,apiKey,appId,messagingSenderId}=rehearsal ? mock : JSON.parse(process.env.MCN_WEB)
const cfg={projectId,authDomain,apiKey,appId,messagingSenderId}
if(Object.values(cfg).some(v=>v!==undefined&&(typeof v!=='string'||!/^[a-zA-Z0-9_.:-]{1,160}$/.test(v))))throw Error('Configuração pública inválida')
if(process.env.VERCEL_ENV==='production')throw Error('Compilação exclusiva de homologação')
const project = live ? 'mcn-catalogo-sp-24bck' : 'catalogo-imoveis-dev'
if(cfg.projectId!==project || cfg.authDomain!==project+'.firebaseapp.com' || !cfg.apiKey || !cfg.appId ||
   (live && !rehearsal && (cfg.apiKey==='fixture-only'||cfg.appId==='fixture-only')))throw Error('Configuração pública incompatível')
const tmp=mkdtempSync(join(src,'node_modules',live ? (rehearsal?'netlify-offline-':'netlify-commercial-') : 'netlify-qa-'))

const out = join(tmp,'public')
const fn = join(tmp,'functions')
mkdirSync(fn)
// Tailwind and PostCSS resolve configuration from the project root.
process.chdir(src)
await buildWeb(src, out, cfg, live, candidate ? candidateOrigin : '')
for(const f of readdirSync(join(out,'assets')))if(f.endsWith('.js')&&(live ? /catalogo-imoveis-dev|mcn-painel-dev-24bck|PRIVATE KEY/ : /catalogo-imoveis\.firebaseapp|catalogo-imoveis\.appspot|PRIVATE KEY/).test(readFileSync(join(out,'assets',f),'utf8')))throw Error('Conteúdo indevido')
copyFileSync(join(src,'public/placeholder-carrossel.jpg'),join(out,'placeholder-carrossel.jpg'))
copyFileSync(join(src,'public/default-placeholder.jpg'),join(out,'default-placeholder.jpg'))
const template = readFileSync(join(out,'index.html'),'utf8')
if(live && template.includes('FIREBASE DEV'))throw Error('Banner de teste')
if(candidate)writeFileSync(join(out,'robots.txt'),'User-agent: *\nDisallow: /\n')
else if(live)writeFileSync(join(out,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: https://mcnimobiliaria.com.br/sitemap.xml\n')
mkdirSync(join(out,'pages'))
for (const [path,route] of Object.entries({
  'index.html':'Home','pages/catalogo.html':'Catalogo','pages/sobre.html':'Sobre',
  'pages/privacidade.html':'Privacidade','pages/login.html':'Login',
  'pages/admin.html':'Admin','404.html':'NotFound'
})) writeFileSync(join(out,path),renderPage(template,routeMetadata(route),live && !candidate,candidate ? candidateOrigin : undefined))
writeFileSync(join(out,'_redirects'),'/catalogo-publico/catalogo.json /.netlify/functions/catalog 200!\n/api/admin /.netlify/functions/admin 200!\n/catalogo /pages/catalogo.html 200\n/sobre /pages/sobre.html 200\n/privacidade /pages/privacidade.html 200\n/gestao-monica /pages/login.html 200\n/gestao-monica/imoveis /pages/admin.html 200\n')
writeFileSync(join(out,'_headers'),`/*
${live && !candidate ? '  Cross-Origin-Opener-Policy: same-origin-allow-popups' : '  X-Robots-Tag: noindex, nofollow'}
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'; img-src 'self' data: blob:
/pages/admin*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: private, no-store
/pages/login*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: private, no-store
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/gestao-monica
  X-Robots-Tag: noindex, nofollow
  Cache-Control: private, no-store
/gestao-monica/*
  X-Robots-Tag: noindex, nofollow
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
for (const [name,entry] of [['admin',live?'spark-entry':'admin-entry'],['catalog','public'],['media','media'],['pages','pages']]) {
  const standalone = name === 'media' || name === 'pages'
  const result = await build({
    entryPoints:[join(here,entry+'.mjs')], bundle:true, platform:'node', target:'node22',
    define:{MCN_WEB_KEY:JSON.stringify(cfg.apiKey),MCN_CANDIDATE:JSON.stringify(candidate),MCN_NETLIFY_SITE:JSON.stringify(site),...(name==='pages'?{MCN_DEV_HTML:JSON.stringify(template)}:{})},
    format:standalone ? 'esm' : 'cjs', metafile:true,
    outfile:standalone ? join(fn,name+'.mjs') : join(tmp,name+'.cjs')
  })
  if (Object.keys(result.metafile.inputs).some(path => (live && path.endsWith('_firebaseAdmin.js')) || path.endsWith('catalogo-dev.json') || path.endsWith('_publishCatalog.js')))
    throw Error('Dependência indevida no servidor Dev')
  if (!standalone) copyFileSync(join(here,name+'-function.mjs'),join(fn,name+'.mjs'))
}
if(rehearsal){
  writeFileSync(join(tmp,'OFFLINE-ONLY.txt'),'Ensaio com configuração fictícia. Não publicar.')
  writeFileSync(join(tmp,'netlify.toml'),'[build]\n  command = "exit 1"\n  publish = "DO-NOT-DEPLOY"\n')
}
console.log(tmp)
