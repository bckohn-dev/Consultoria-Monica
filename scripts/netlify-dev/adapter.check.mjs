import {staging} from './adapter.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
const base='https://mcn-invalid-test.netlify.app'
const env={MCN_DEV_ORIGIN:base,FIREBASE_ADMIN_PROJECT_ID:'catalogo-imoveis-dev',
  FIREBASE_ADMIN_CLIENT_EMAIL:'mock@catalogo-imoveis-dev.iam.gserviceaccount.com',
  VERCEL_ENV:'development',FIREBASE_STORAGE_ENABLED:'false'}
for(const [label,status,change={},path='',options={}] of [
  ['produção',503,{VERCEL_ENV:'production'}],['outro projeto',503,{FIREBASE_ADMIN_PROJECT_ID:'other'}],
  ['credencial divergente',503,{FIREBASE_ADMIN_CLIENT_EMAIL:'other'}],
  ['hook herdado',503,{CATALOG_PUBLISH_HOOK:'invalid'}],['storage',503,{FIREBASE_STORAGE_ENABLED:'true'}],
  ['host',503,{MCN_DEV_ORIGIN:'https://other.netlify.app'}],['seed',403,{},'?action=seed'],
  ['publicação sem destino',403,{},'?action=publish',{method:'POST'}],
  ['duplicado',400,{},'?id=a&id=b'],['anônimo',401,{},'',{headers:{}}],
  ['origem',403,{},'',{method:'POST',headers:{origin:'https://other.invalid'}}],
  ['limite',413,{},'',{method:'POST',body:'x'.repeat(65537)}],
  ['sessão',200,{},'?action=session'],['registro',201,{},'',{method:'POST',body:'{}'}]
]) test(label,async()=>{
  let calls=0
  const run=staging(async()=>{calls++;return (req,res)=>res.status(req.method==='POST'?201:200).json({})},{...env,...change})
  const r=await run(new Request(base+'/api/admin'+path,{headers:{origin:base,authorization:'Bearer mock','content-type':'application/json'},...options}))
  assert.equal(r.status,status)
  assert.equal(calls,status<300?1:0)
  assert.match(r.headers.get('cache-control'),/no-store/)
})
