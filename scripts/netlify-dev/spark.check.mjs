import test from 'node:test'
import assert from 'node:assert/strict'
import {verifyAccount,authenticate} from './spark-auth.mjs'
import {sparkDatabase} from './spark-db.mjs'
import {limit} from './spark-entry.mjs'

const token={uid:'user',email:'a@example.invalid',email_verified:true,auth_time:40,firebase:{sign_in_provider:'password'}}
const account={localId:'user',email:token.email,emailVerified:true,validSince:'39'}
test('exige e-mail confirmado, provedor permitido e conta ainda válida',async()=>{
  const check=(t,a)=>verifyAccount({...token,...t},{...account,...a},[token.email])
  check()
  check({firebase:{sign_in_provider:'google.com'}})
  for(const diff of [{email_verified:false},{email:'b@example.invalid'},{firebase:{}},{auth_time:38}])
    assert.throws(()=>check(diff))
  for(const diff of [{emailVerified:false},{localId:'other'},{validSince:undefined},{disabled:true}])
    assert.throws(()=>check({},diff))
  await assert.rejects(authenticate(null),{status:401})
})
test('operações REST usam token da sessão e precondições',async()=>{
  const calls=[]
  const db=sparkDatabase({raw:'fixture',uid:'user'},async(url,options)=>{
    assert.ok(url.startsWith('https://firestore.googleapis.com/v1/projects/mcn-catalogo-sp-24bck/'))
    assert.equal(options.headers.Authorization,'Bearer fixture')
    assert.equal(options.redirect,'error')
    const doc={name:url.split('/v1/')[1],updateTime:'version1',fields:{id:{stringValue:'casa'}}}
    if(options.body)calls.push(JSON.parse(options.body))
    return Response.json(url.endsWith(':runQuery')?[{document:{...doc,name:'test/casa'}}]:doc)
  })
  await db.save('casa',{fotos:['a'],preco:2},true)
  await db.save('casa',{preco:4},false)
  await db.archive('casa')
  assert.equal(calls[0].writes[0].currentDocument.exists,false)
  assert.equal(calls[1].writes[0].currentDocument.exists,true)
  assert.equal(calls[2].writes.length,2)
  assert.equal(calls[2].writes[1].currentDocument.updateTime,'version1')
  assert.equal(calls[2].writes[0].update.fields.deletedBy.stringValue,'user')
  assert.equal((await db.list())[0].data().id,'casa')
  await assert.rejects(db.archive('bad/id'))
})
test('conflito de versão não repete exclusão',async()=>{
  const db=sparkDatabase({},async()=>Response.json({error:{status:'FAILED_PRECONDITION'}},{status:400}))
  await assert.rejects(db.save('a',{},false),{status:409})
})
test('limite por usuário não libera gravação em conflito',async()=>{
  const store={getWithMetadata:async()=>null,setJSON:async()=>({modified:false})}
  await assert.rejects(limit(store,'test'),{status:429})
  store.setJSON=async()=>({modified:true})
  await limit(store,'test')
  store.getWithMetadata=async()=>({data:{count:60,start:0}})
  await assert.rejects(limit(store,'test',1),{status:429})
})
