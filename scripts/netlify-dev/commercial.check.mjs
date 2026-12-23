import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {checkSite, commercialAccess, commercial, records} from './profile.mjs'
import {validateRelease} from './automatic.mjs'
import {renderPage} from './pages.mjs'
import {propertyMetadata,routeMetadata} from '../../shared/pageMetadata.js'

const site='00000000-0000-4000-8000-000000000001'
const origin='https://mcnimobiliaria.com.br'
const context={site:{id:site},deploy:{context:'production',published:true}}
const env={SITE_ID:site,MCN_PUBLIC_ORIGIN:origin,MCN_RELEASE:'commercial',
  FIREBASE_EXPECTED_PROJECT_ID:'mcn-catalogo-sp-24bck',
  ADMIN_EMAILS:'fake@example.invalid',FIREBASE_STORAGE_ENABLED:'false'}
const foto='/media/'+'a'.repeat(64)+'/full.webp'

test('o perfil padrão permanece no Dev e a identidade comercial é específica',()=>{
  assert.equal(commercial,false)
  assert.equal(records,'imoveis_netlify_qa24')
  for(const id of [null,site,'','invalid','00000000-0000-0000-0000-000000000000'])assert.throws(()=>checkSite(id))
  assert.ok(commercialAccess(env,site))
  for(const key of Object.keys(env)) assert.ok(!commercialAccess({...env,[key]:''},site),key)
  for(const change of [{FIREBASE_ADMIN_PRIVATE_KEY:'forbidden'},{FIREBASE_ADMIN_PROJECT_ID:'catalogo-imoveis'},{VERCEL_ENV:'preview'},{MCN_DEV_ORIGIN:'x'},{CATALOG_PUBLISH_HOOK:'x'},
    {FIREBASE_ADMIN_CLIENT_EMAIL:'legacy@example.invalid'},{FIREBASE_ADMIN_PROJECT_ID:'catalogo-imoveis-dev'},
    {FIREBASE_STORAGE_ENABLED:'true'},{SITE_ID:'other'},{ADMIN_EMAILS:'  '}])
    assert.ok(!commercialAccess({...env,...change},site))
})

test('pacote comercial recusa preview, domínio divergente, ambiente ausente e site incorreto',async()=>{
  const result=await build({entryPoints:[fileURLToPath(new URL('./profile.mjs',import.meta.url))],
    bundle:true,write:false,platform:'node',format:'esm',define:{MCN_NETLIFY_SITE:JSON.stringify(site)}})
  const profile=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
  assert.ok(profile.commercial)
  assert.equal(profile.records,'imoveis_netlify')
  const req=new Request(origin+'/api/admin')
  assert.ok(profile.allowedRequest(req,context))
  for(const ctx of [null,{}, {...context,site:{id:'different'}},
    {...context,deploy:{context:'deploy-preview',published:true}},
    {...context,deploy:{context:'production',published:false}}])
    assert.equal(profile.allowedRequest(req,ctx),false)
  assert.equal(profile.allowedRequest(new Request('https://example.netlify.app'),context),false)
})

test('publicação comercial exige fotos disponíveis e recusa versão vazia',async()=>{
  const store={getMetadata:async()=>({})}
  const batch=url=>[{property:{foto:url,fotos:[url]}}]
  await validateRelease(batch(foto),store)
  await assert.rejects(validateRelease([],store))
  await assert.rejects(validateRelease(batch('https://example.invalid/a.jpg'),store))
  await assert.rejects(validateRelease(batch(foto),{getMetadata:async name=>!name.endsWith('card.webp')}))
})

test('SEO comercial preserva a privacidade de administração e erros',()=>{
  const html='<title>MCN</title><meta name="description" content="">'
  const item=renderPage(html,propertyMetadata({id:'teste',nome:'Teste',foto}),true)
  assert.ok(item.includes(origin+foto))
  assert.ok(item.includes(origin+'/imovel/teste'))
  assert.doesNotMatch(item,/noindex|netlify\.app/)
  for(const route of ['Admin','Login','NotFound']){
    const text=renderPage(html,routeMetadata(route),true)
    assert.match(text,/noindex/)
    assert.doesNotMatch(text,/og:image|canonical/)
  }
})
test('candidato Spark aceita somente o domínio isolado',async()=>{
  const result=await build({entryPoints:[fileURLToPath(new URL('./profile.mjs',import.meta.url))],
    bundle:true,write:false,platform:'node',format:'esm',define:{MCN_NETLIFY_SITE:JSON.stringify(site),MCN_CANDIDATE:'true'}})
  const p=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
  assert.ok(p.allowedRequest(new Request(p.candidateOrigin),context))
  assert.ok(!p.allowedRequest(new Request(origin),context))
  assert.ok(!p.active(env))
  assert.ok(p.active({...env,MCN_PUBLIC_ORIGIN:p.candidateOrigin}))
})
