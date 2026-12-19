import {test} from 'node:test'
import assert from 'node:assert/strict'
import {commit} from './commit.mjs'
const read=async()=>[{documentId:'test',property:{id:'test',foto:'remote',fotos:['private']}}]
test('publicação protegida',async()=>{
 let data=null
 const store={getWithMetadata:async()=>data&&{data,etag:'v'},get:async()=>data,setJSON:async(k,v,o)=>{assert.deepEqual(o,data?{onlyIfMatch:'v'}:{onlyIfNew:true});data=v;return {modified:true}}}
 const now=Date.now()
 await commit(store,read,now)
 assert.deepEqual(data.entries[0].property.fotos,[])
 await assert.rejects(commit(store,read,now+1),{status:429})
 await assert.rejects(commit(store,async()=>[{documentId:'x',property:{}}],now+120001),{status:409})
 await assert.rejects(commit({...store,setJSON:async()=>({modified:false})},read,now+120001),{status:409})
 assert.equal(data.revision,String(now))
 await commit(store,async()=>[],now+120001)
 assert.equal(data.entries.length,0)
 data.count=10
 await assert.rejects(commit(store,read,now+240002),{status:429})
})
