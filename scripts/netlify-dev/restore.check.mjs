import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {prepare,key} from './photo-core.mjs'
import {restorePhoto} from './restore.mjs'
const sharp=createRequire(import.meta.url)(process.env.MCN_CLI_MODULES+'/sharp')
test('recupera somente a cópia íntegra, sem substituir conflitos ou publicar',async()=>{
  const image=await sharp({create:{width:120,height:60,channels:3,background:'red'}}).jpeg().toBuffer()
  const {id,output}=await prepare(image,sharp)
  const data=new Map()
  const target={get:k=>data.get(k),set(k,v,o){assert.ok(o.onlyIfNew);if(!data.has(k))data.set(k,v)},setJSON(k,v,o){this.set(k,v,o)}}
  const recover=backup=>restorePhoto(id,backup,target,sharp)
  await assert.rejects(recover({...output,card:undefined}),/Tamanho/)
  await assert.rejects(recover({...output,card:Buffer.from('x')}),/divergente/)
  assert.equal(data.size,0)
  data.set(key(id,'full'),Buffer.from('old'))
  await assert.rejects(recover(output),/Conflito/)
  assert.equal(data.has('ready/'+id),false)
  assert.equal(data.get(key(id,'full')).toString(),'old')
  data.clear()
  for(let i=0;i<2;i++)assert.equal(await recover(output),'/media/'+id+'/full.webp')
  assert.equal(data.size,4)
  assert.ok(data.get('ready/'+id).ready)
})
