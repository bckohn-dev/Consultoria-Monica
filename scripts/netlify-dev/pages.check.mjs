import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pageResponse} from './pages.mjs'
const site='https://mcn-painel-dev-24bck.netlify.app'
const fixture={schemaVersion:1,entries:[{documentId:'old',property:{id:'teste'}}]}
const template='<title>Teste</title><meta name="description" content=""><body>app</body>'
const run=(path,options={},read=async()=>fixture)=>pageResponse(new Request(site+path,options),template,read)

test('detalhe existe apenas enquanto publicado e erros não são compartilhados',async()=>{
  for(const path of ['/imovel/teste/','/imovel/old']){
    const res=await run(path)
    assert.equal(res.status,200)
    assert.equal(res.headers.get('Netlify-Cache-Tag'),'mcn-qa-catalog')
    assert.ok((await res.text()).includes(site+'/imovel/teste'))
  }
  const removed=await run('/imovel/teste',{},async()=>({...fixture,entries:[]}))
  assert.equal(removed.status,404)
  assert.equal(removed.headers.get('Cache-Control'),'private, no-store')
  assert.equal((await run('/imovel/a%2Fb',{},assert.fail)).status,404)
  assert.equal((await run('/imovel/teste',{},async()=>null)).status,503)
})
test('XML isolado e sem indexação, inclusive em HEAD',async()=>{
  const res=await run('/sitemap.xml')
  assert.match(res.headers.get('Content-Type'),/^application\/xml/)
  assert.match(res.headers.get('X-Robots-Tag'),/noindex/)
  const xml=await res.text()
  assert.ok(xml.includes(site+'/imovel/teste'))
  assert.doesNotMatch(xml,/mcnimobiliaria|gestao-monica|old/)
  assert.equal(await (await run('/sitemap.xml',{method:'HEAD'})).text(),'')
  assert.equal((await run('/sitemap.xml',{headers:{cookie:'a=b'}})).headers.get('Netlify-CDN-Cache-Control'),null)
})
test('rejeita outros ambientes e escrita antes de consultar o catálogo',async()=>{
  assert.equal((await pageResponse(new Request('https://example.org/sitemap.xml'),'app',assert.fail)).status,403)
  assert.equal((await run('/sitemap.xml',{method:'POST'},assert.fail)).status,403)
})

test('prévia usa somente a capa publicada e escapa texto no HTML inicial',async()=>{
  const foto='/media/'+'a'.repeat(64)+'/full.webp'
  const render=async photo=>{
    const property={id:'teste',nome:'Casa & Jardim',descricao:'"><script>alert(1)</script>',foto:photo}
    return (await run('/imovel/teste?utm_source=x',{},async()=>({schemaVersion:1,entries:[{property}]}))).text()
  }
  const html=await render(foto)
  assert.ok(html.includes('Casa &amp; Jardim'))
  assert.ok(html.includes('property="og:image" content="'+site+foto+'"'))
  assert.ok(html.includes('name="twitter:image" content="'+site+foto+'"'))
  assert.ok(html.includes('rel="canonical" href="'+site+'/imovel/teste"'))
  assert.doesNotMatch(html,/<script>|utm_source|mcnimobiliaria/)
  const fallback=await render('https://example.org/image.jpeg')
  assert.doesNotMatch(fallback,/example.org/)
  assert.ok(fallback.includes(site+'/default-placeholder.jpg'))
  const missing=await (await run('/imovel/ausente')).text()
  assert.doesNotMatch(missing,/canonical|og:image/)
  assert.match(missing,/noindex/)
})
