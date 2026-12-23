import {test} from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {savePhoto,readPhoto,validatePhotos,refId,prepare} from './photo-core.mjs'
import {commit} from './commit.mjs'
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

test('reduz apenas a variante detalhada sem aumentar os limites',async()=>{
 const width=1600,height=1050
 const pixels=Buffer.alloc(width*height*3)
 let seed=42
 for(let i=0;i<pixels.length;i++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0
   pixels[i]=seed>>>24
 }
 const jpeg=await sharp(pixels,{raw:{width,height,channels:3}}).jpeg({quality:78}).toBuffer()
 const {output}=await prepare(jpeg,sharp)
 for(const [size,side,limit] of [['thumb',160,15000],['card',800,80000],['full',1600,250000]]){
   const bytes=output[size]
   assert.ok(bytes.length<=limit)
   const image=await sharp(bytes).metadata()
   assert.equal(image.format,'webp')
   assert.ok(image.width<=side)
   assert.ok(Math.abs(image.height-image.width*height/width)<=1)
   if(size==='full')assert.ok(image.width<width)
 }
})

test('encerra após sete tentativas sem gravar uma foto fora do orçamento',async()=>{
 let attempts=0
 const encoder={
   metadata:async()=>({width:1600,height:900,format:'jpeg'}),
   clone(){return this},rotate(){return this},resize(){return this},webp(){return this},
   async toBuffer(){attempts++;return Buffer.alloc(15001)}
 }
 await assert.rejects(savePhoto({set:assert.fail,setJSON:assert.fail},
   Buffer.from([255,216,255]),()=>encoder),{status:413})
 assert.equal(attempts,7)
})
