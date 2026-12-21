import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import sharp from 'sharp'
import * as crypto from 'node:crypto'

const origin='https://mcn-catalogo-sp-24bck.netlify.app'
const email='admin@example.invalid'
const env={SITE_ID:'example-site',MCN_PUBLIC_ORIGIN:origin,MCN_RELEASE:'commercial',
  FIREBASE_STORAGE_ENABLED:'false',FIREBASE_EXPECTED_PROJECT_ID:'mcn-catalogo-sp-24bck',ADMIN_EMAILS:email}
const context={site:{id:env.SITE_ID},deploy:{published:true,context:'production'}}

function memoryStore(){
  const data=new Map()
  async function put(key,value,{onlyIfNew,onlyIfMatch}={}){
    const old=data.get(key)
    if((onlyIfNew&&old)||(onlyIfMatch&&old?.etag!==onlyIfMatch))return {modified:false}
    data.set(key,{data:value,etag:crypto.randomUUID()})
    return {modified:true}
  }
  return {set:put,setJSON:put,getWithMetadata:async k=>data.get(k),
    get:async k=>data.get(k)?.data,getMetadata:async k=>data.get(k)?{}:null}
}

test('painel Spark isolado: sessão, foto, rascunho, publicação e lixeira',async()=>{
  const stores=new Map()
  function getStore({name}){
    if(!stores.has(name))stores.set(name,memoryStore())
    return stores.get(name)
  }
  const claims={uid:'test',email,email_verified:true,auth_time:100,firebase:{sign_in_provider:'password'}}
  const account={email,localId:claims.uid,emailVerified:true,validSince:'90'}
  const modules={
    'node:crypto':crypto,
    'firebase-admin/app':{getApps:()=>[],initializeApp:()=>({})},
    'firebase-admin/auth':{getAuth:()=>({verifyIdToken:async()=>claims})},
    '@netlify/blobs':{getStore},'@netlify/cache':{purgeCache:async()=>{}}
  }
  let doc,archive
  async function fetch(url,{headers,body}){
    if(url==='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=fixture')
      return Response.json({users:[account]})
    assert.equal(headers.Authorization,'Bearer fixture')
    assert.ok(url.startsWith('https://firestore.googleapis.com/v1/projects/'+env.FIREBASE_EXPECTED_PROJECT_ID+'/'))
    if(archive&&url.endsWith(archive.name))return Response.json(archive)
    if(url.endsWith(':runQuery')&&JSON.parse(body).structuredQuery.from[0].collectionId==='imoveis_netlify_lixeira'){
      assert.equal(JSON.parse(body).structuredQuery.limit,20)
      return Response.json([{document:archive}])
    }
    if(url.endsWith(':runQuery'))return Response.json(doc?[{document:doc}]:[])
    if(url.endsWith(':commit')){
      const {writes}=JSON.parse(body)
      if(writes.length===2){
        assert.equal(writes[1].currentDocument.updateTime,doc.updateTime)
        archive=writes[0].update
        archive.fields.deletedAt={timestampValue:'2026-12-21T12:00:00Z'}
        doc=null
      }else{
        if(doc && writes[0].currentDocument.exists===false)return Response.json({error:{status:'ALREADY_EXISTS'}},{status:409})
        assert.equal(writes[0].currentDocument.exists,!!doc)
        doc={...writes[0].update,updateTime:'version'}
      }
      return Response.json({})
    }
    assert.ok(url.endsWith('/imoveis_netlify/casa'))
    return Response.json(doc)
  }
  // Bundle the actual server entry. Only the external services are simulated.
  const result=await build({entryPoints:[fileURLToPath(new URL('./spark-entry.mjs',import.meta.url))],
    bundle:true,write:false,platform:'node',format:'cjs',external:Object.keys(modules),
    define:{MCN_NETLIFY_SITE:JSON.stringify(env.SITE_ID),MCN_CANDIDATE:'true',MCN_WEB_KEY:'"fixture"'}})
  const module={exports:{}}
  runInNewContext(result.outputFiles[0].text,{module,require:name=>modules[name],process:{env},
    fetch,Headers,Response,URL,AbortSignal,Buffer})
  async function request(status,method,query='',body){
    const req=new Request(origin+'/api/admin'+query,{method,headers:{origin,authorization:'Bearer fixture',
      'content-type':'application/json'},body:JSON.stringify(body)})
    const response=await module.exports.handle(req,()=>sharp,context)
    const data=await response.json()
    assert.equal(response.status,status,data.error)
    assert.match(response.headers.get('cache-control'),/no-store/)
    return data
  }
  account.disabled=true
  await request(401,'GET','?action=session')
  assert.equal(stores.size,0)
  account.disabled=false
  assert.equal((await request(200,'GET','?action=session')).email,email)
  const jpeg=await sharp({create:{width:320,height:200,channels:3,background:'green'}}).jpeg().toBuffer()
  const photo=await request(201,'POST','?action=upload',{type:'image/jpeg',data:jpeg.toString('base64')})
  const thumb=await request(200,'GET','?action=thumbnail&id='+photo.url.split('/')[2])
  assert.equal(thumb.thumbnail,photo.thumbnail)
  const draft={id:'casa',nome:'Casa teste',descricao:'',marca:'',prazoEntrega:'',areaMin:50,areaMax:60,
    preco:10,quartos:1,destaqueOrdem:1,destaque:false,suite:false,vagaGaragem:false,foto:photo.url,fotos:[photo.url]}
  await request(201,'POST','',draft)
  await request(200,'PATCH','?id=casa',{...draft,nome:'Casa editada'})
  assert.equal((await request(200,'GET')).imoveis[0].nome,'Casa editada')
  const published=()=>getStore({name:'mcn-catalog-v1'}).get('published')
  assert.equal(await published(),undefined)
  assert.equal((await request(202,'POST','?action=publish')).total,1)
  await request(429,'POST','?action=publish')
  await request(200,'DELETE','?id=casa')
  assert.equal(archive.fields.originalId.stringValue,'casa')
  assert.equal((await request(200,'GET')).imoveis.length,0)
  assert.equal((await published()).entries[0].property.nome,'Casa editada')
  const revision=(await published()).revision
  const [copy]=(await request(200,'GET','?action=trash')).copies
  assert.equal(copy.nome,'Casa editada')
  const path='?action=restore&id='+copy.archiveId
  await request(201,'POST',path)
  assert.equal(doc.fields.foto.stringValue,photo.url)
  await request(200,'PATCH','?id=casa',{...draft,nome:'Nova versão'})
  await request(409,'POST',path)
  assert.equal(doc.fields.nome.stringValue,'Nova versão')
  assert.equal((await published()).revision,revision)
  await request(403,'GET',path)
})
