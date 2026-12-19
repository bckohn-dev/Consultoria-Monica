import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {savePhoto,readPhoto,validatePhotos,refId,prepare} from './photo-core.mjs'
import {commit} from './commit.mjs'
const sharp=createRequire(import.meta.url)(process.env.MCN_CLI_MODULES+'/sharp')
test('foto privada, publicada e retirada',async()=>{
 const blobs=new Map()
 const store={set:(k,v)=>blobs.set(k,v),get:k=>blobs.get(k),setJSON:(k,v)=>blobs.set(k,v),getMetadata:k=>blobs.has(k)}
 let data
 const manifest={getWithMetadata:()=>data?{data,etag:'test'}:null,get:()=>data,setJSON:(k,v)=>{data=v;return {modified:true}}}
 const bytes=await sharp({create:{width:900,height:600,channels:3,background:'#14213d'}}).jpeg().toBuffer()
 const {url}=await savePhoto(store,bytes,sharp)
 const id=refId(url)
 assert.ok(id)
 const property={id:'teste',foto:url,fotos:[url]}
 await validatePhotos(store,property)
 await assert.rejects(validatePhotos(store,{foto:'/fake',fotos:[]}))
 assert.equal(await readPhoto(store,manifest,id,'card'),null)
 assert.equal(await readPhoto(store,manifest,id,'thumb'),null)
 assert.ok(await readPhoto(store,null,id,'thumb'))
 await commit(manifest,async()=>[{documentId:'teste',property}],1000000)
 for(const size of ['thumb','card','full'])assert.equal((await sharp(await readPhoto(store,manifest,id,size)).metadata()).format,'webp')
 assert.equal(await readPhoto(store,manifest,id,'../'),null)
 await commit(manifest,async()=>[],1200000)
 assert.equal(await readPhoto(store,manifest,id,'full'),null)
 assert.equal(await readPhoto(store,manifest,id,'thumb'),null)
})
test('bloqueia imagens inválidas ou grandes',async()=>{
 for(const bytes of [Buffer.alloc(2100000),Buffer.from([255,216,255]),await sharp({create:{width:1801,height:10,channels:3,background:'white'}}).jpeg().toBuffer()])await assert.rejects(prepare(bytes,sharp),{status:400})
})
