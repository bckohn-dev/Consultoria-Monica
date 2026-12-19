import {createRequire} from 'node:module'
import {resolve,join} from 'node:path'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,mkdtempSync,readdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const src=resolve(process.argv[2] || '.'), req=createRequire(join(src,'package.json'))
const {projectId,authDomain,apiKey,appId,messagingSenderId}=JSON.parse(process.env.MCN_WEB)
const cfg={projectId,authDomain,apiKey,appId,messagingSenderId}
if(Object.values(cfg).some(v=>v!==undefined&&(typeof v!=='string'||!/^[a-zA-Z0-9_.:-]{1,160}$/.test(v))))throw Error('Configuração pública inválida')
if(process.env.VERCEL_ENV==='production')throw Error('Compilação exclusiva de homologação')
if(cfg.projectId!=='catalogo-imoveis-dev'||cfg.authDomain!=='catalogo-imoveis-dev.firebaseapp.com'||!cfg.apiKey||!cfg.appId)throw Error('Dev')
const tmp=mkdtempSync(join(src,'node_modules','netlify-qa-'))
const root=join(tmp,'web'),out=join(tmp,'public'),fn=join(tmp,'functions')
for(const dir of [root,out,fn])mkdirSync(dir)
writeFileSync(join(root,'index.html'),`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>MCN · Homologação</title><body><div style="background:#152241;color:white;text-align:center;padding:8px">MCN · HOMOLOGAÇÃO · FIREBASE DEV</div><div id="app"></div><script type="module" src="/start.js"></script></body></html>`)
writeFileSync(join(root,'start.js'),`import '@/main.client.js'`)
const {build}=await import(pathToFileURL(req.resolve('vite').replace(/index\.cjs$/,'dist/node/index.js')))
const vue=req('@vitejs/plugin-vue')
process.chdir(src)
const vueDev={name:'dev-panel',enforce:'pre',load(id){
 if(id.endsWith('/services/catalogApi.js'))return readFileSync(id,'utf8').replace('snapshot.entries.map(entry=>entry.property)',"snapshot.entries.map(({property})=>({...property,foto:property.foto?.replace('/full.webp','/card.webp')}))")
 if(!id.endsWith('/AdminPage.vue'))return
 return readFileSync(id,'utf8')
  .replace('const items=ref([])',readFileSync(new URL('./photo-ui.txt',import.meta.url),'utf8')+'\nconst items=ref([])')
  .replace(`:src="item.foto || '/default-placeholder.jpg'"`,':src="thumbnail(item.foto)"')
  .replace(':src="url"',':src="thumbnail(url)"')
  .replace('photos.value.push(result.url)',"privateImages.value[result.url]='data:image/webp;base64,'+result.thumbnail; if(!photos.value.includes(result.url))photos.value.push(result.url)")
  .replace("await adminRequest('post',{params:{action:'publish'}})","const result=await adminRequest('post',{params:{action:'publish'}})")
  .replace("'Publicação solicitada. Ela pode levar alguns minutos; confira o catálogo após a conclusão no Vercel.'","result.cacheRefreshed ? 'Catálogo de teste publicado no Netlify. A atualização pode levar até 30 segundos. Recarregue o catálogo para conferir.' : 'Versão publicada. Aguarde até 30 segundos e recarregue o catálogo.'")
  .replace('<label>Entrega prevista<input','<div style="min-width:0"><label>Entrega prevista<input')
  .replace('placeholder="Ex.: 31/12/2026 ou Pronto para morar" /></label>','placeholder="DD/MM/AAAA" aria-describedby="prazo-ajuda" /></label><small id="prazo-ajuda">Para entrega imediata, digite “Pronto”.</small></div>')
  .replace('<p class="admin-muted">Sem fotos,','<p v-if="uploadsEnabled" class="admin-muted">Sem fotos,')
  .replace('O envio de novas fotos está indisponível neste ambiente de teste. Você pode manter as fotos existentes ou usar a capa padrão.','Envio desativado neste teste. Mantenha as fotos atuais ou use a capa padrão.')
  .replace('<style scoped>',`<style scoped>
  .admin-shell { padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px)); }
  .admin-shell :is(input,button,textarea,select,a) { scroll-margin-bottom: calc(96px + env(safe-area-inset-bottom, 0px)); }
  #prazo-ajuda { display:block; color:#475569; margin-top:6px; font-size:14px; line-height:1.45; }
  `)
  .replace('<router-link to="/catalogo"','<a href="/catalogo/"').replace('aria-hidden="true" /></router-link></div>','aria-hidden="true" /></a></div>')
  .replace('v-if="preview" class="button-primary"','v-if="false" class="button-primary"')
}}
const plugin=vue()
await build({root,configFile:false,envFile:false,publicDir:false,logLevel:'error',resolve:{alias:{'@':join(src,'src')}},plugins:[vueDev,plugin,{name:'dev-only',enforce:'pre',load(id){if(id.replaceAll('\\','/').endsWith('/src/firebase.js'))return "import {initializeApp} from 'firebase/app';export const firebaseApp=initializeApp("+JSON.stringify(cfg)+")"}}],build:{outDir:out,sourcemap:false}})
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
const entry=readFileSync(new URL('./adapter.mjs',import.meta.url),'utf8').replace('export function staging','function staging')+`

const run=staging(async()=> (await import('./api/admin.js')).default,process.env,true)
exports.handler=async event=>{

const url=new URL(event.rawUrl)
if(url.hostname!=='mcn-painel-dev-24bck.netlify.app')return {statusCode:403,body:''}
const result=await run(new Request(url,{headers:event.headers,method:event.httpMethod,body:event.body?Buffer.from(event.body,event.isBase64Encoded?'base64':'utf8'):undefined}))
return {statusCode:result.status,headers:Object.fromEntries(result.headers),body:await result.text()}
}`
const common={bundle:true,platform:'node',target:'node22',format:'cjs',nodePaths:[process.env.MCN_CLI_MODULES],logLevel:'silent'}
const {fileURLToPath}=await import('node:url')
const {cpSync}=await import('node:fs')
const mediaCore=fileURLToPath(new URL('./photo-core.mjs',import.meta.url))
const runtime=join(tmp,'processor/node_modules')
for(const arch of ['','arm-']){
 const folder=arch?process.env.MCN_SHARP_ARM64:process.env.MCN_SHARP_X64
 for(const name of ['sharp','detect-libc','semver','@img/colour','@img/sharp-linux-'+(arch?'arm64':'x64'),'@img/sharp-libvips-linux-'+(arch?'arm64':'x64')]){
 cpSync(join(folder,'node_modules',name),join(runtime,name),{recursive:true})
 }
}
writeFileSync(join(tmp,'netlify.toml'),`[functions]
  node_bundler = "esbuild"
`)
await req('esbuild').build({...common,format:'esm',entryPoints:[fileURLToPath(new URL('./media.mjs',import.meta.url))],outfile:join(fn,'media.mjs')})
await req('esbuild').build({...common,entryPoints:[new URL('./public.mjs',import.meta.url).pathname.replace(/^\/([A-Z]:)/i,'$1').replaceAll('%20',' ')],outfile:join(fn,'catalog.js')})
await req('esbuild').build({...common,external:['sharp'],stdin:{contents:entry,resolveDir:src},plugins:[{name:'release-dev',setup(b){
 b.onResolve({filter:/^photo-core$/},()=>({path:mediaCore}))
 b.onLoad({filter:/_propertyValidation\.js$/},args=>({contents:"import {refId} from 'photo-core';\n"+readFileSync(args.path,'utf8').replace("if (url === '/default-placeholder.jpg') return url;", "if (url === '/default-placeholder.jpg'||refId(url)) return url;")} ))
 b.onLoad({filter:/[\\/]api[\\/]admin\.js$/},args=>{
   const raw=readFileSync(args.path,'utf8')
   const start=raw.indexOf("    if (req.method === 'POST' && action === 'upload')")
   const end=raw.indexOf("    if (req.method === 'POST')",start)
   if(start<0||end<0)throw Error('Contrato de mídia mudou')
   const code=raw.slice(0,start)+`    if(action==='upload'){
      const {bytes}=imageInput(body)
      let sharp
      try{sharp=loadProcessor()}catch{return res.status(503).json({error:'Processador de imagens indisponível.'})}
      try{return res.status(201).json(await savePhoto(images,bytes,sharp))}
      catch(e){if(e.status===400||e.status===413)throw e;return res.status(503).json({error:'Não foi possível gravar a foto no armazenamento.'})}
    }
`+raw.slice(end)
   return {resolveDir:join(src,'api'),contents:"import {savePhoto,readPhoto,validatePhotos} from 'photo-core';import {getStore} from '@netlify/blobs';\n"+code.replace('const uploadsEnabled = Boolean(bucketName);',`
     const images=getStore({name:'mcn-images-qa',consistency:'strong'})
     function loadProcessor(){return globalThis.mcnProcessor()}
     let uploadsEnabled=true
     if(action!=='upload')try{loadProcessor()}catch{uploadsEnabled=false}
     if(action==='thumbnail'){
       const data=await readPhoto(images,null,req.query.id,'thumb')
       return data?res.status(200).json({thumbnail:Buffer.from(data).toString('base64')}):res.status(404).json({error:'Foto ausente'})
     }`).replaceAll('const data = propertyInput(body);','const data = propertyInput(body); await validatePhotos(images,data);')}
 })
 b.onLoad({filter:/_properties\.js$/},args=>({contents:readFileSync(args.path,'utf8').replace("'imoveis_dev'","'imoveis_netlify_qa24'")}))
 b.onLoad({filter:/_publishCatalog\.js$/},()=>({contents:readFileSync(new URL('./automatic.mjs',import.meta.url),'utf8').replace("import {commit} from './commit.mjs'",readFileSync(new URL('./commit.mjs',import.meta.url),'utf8')),resolveDir:join(src,'api')}))}}],bundle:true,platform:'node',target:'node22',format:'cjs',outfile:join(fn,'admin.js'),logLevel:'silent'})
for(const name of ['admin','catalog']){
 const {renameSync}=await import('node:fs')
 const lib=join(tmp,name+'.cjs')
 renameSync(join(fn,name+'.js'),lib)
 writeFileSync(join(fn,name+'.mjs'),`import service from '../${name}.cjs'
export default async request=>{
 const r=await service.handler({rawUrl:request.url,httpMethod:request.method,headers:Object.fromEntries(request.headers),body:request.body?await request.text():null})
 return new Response(r.body,{status:r.statusCode,headers:r.headers})
}`)
}
writeFileSync(join(tmp,'package.json'),'{"private":true,"type":"commonjs"}')
const {packProcessor}=await import('./pack-processor.mjs')
packProcessor(tmp)
const server=readFileSync(join(tmp,'admin.cjs'),'utf8')
for(const marker of ['imoveis_netlify_qa24','mcn-images-qa','mcn-dev-v1','mcnProcessor','validatePhotos(images,','mcn-painel-dev-24bck.netlify.app']){
 if(!server.includes(marker))throw Error('Contrato de homologação ausente: '+marker)
}
console.log(tmp)
