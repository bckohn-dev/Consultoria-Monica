import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {publishHook,publishCatalog} from '../../api/_publishCatalog.js';
import {readOrInitializeRelease} from '../../api/_catalogRelease.js';
const hook='https://api.vercel.com/v1/integrations/deploy/prj_Fictitious/test_token';
let state,db,request,frozen;
beforeEach(()=>{
 vi.stubEnv('CATALOG_PUBLISH_HOOK',hook);vi.stubEnv('VERCEL_ENV','preview');state={};
 frozen={schemaVersion:1,records:[],capturedAt:1};
 db={
   collection:name=>({doc:()=>({name}),limit:()=>({query:true})}),
   runTransaction:async action=>action({
     get:async ref=>ref.query ? {docs:[{id:'new',data:()=>({nome:'Novo'})}]} :
       ref.name==='catalog_releases' ? {exists:!!frozen,data:()=>frozen} : {exists:true,data:()=>state},
     update:(_,fields)=>Object.assign(frozen,fields),
     set:(ref,value)=>{if(ref.name==='catalog_releases')frozen=value;else state=value;}
   })
 };
 request=vi.fn(async()=>({ok:true,json:async()=>({job:{id:'test',state:'PENDING'}})}));
});
afterEach(()=>vi.unstubAllEnvs());
describe('Manual publication',()=>{
 it.each(['','http://api.vercel.com/v1/integrations/deploy/prj_X/x','https://evil.test/x',hook+'?leak=1',hook+'#x',hook.replace('https://','https://user:secret@')])('rejects invalid secret/SSRF target',value=>{vi.stubEnv('CATALOG_PUBLISH_HOOK',value);expect(publishHook()).toBeNull();});
 it('reserves a shared environment quota and never returns hook credentials',async()=>{
  const result=await publishCatalog(db,{request,now:1000000});expect(result).toEqual({requested:true});
  expect(frozen.records[0].documentId).toBe("new");expect(frozen.pendingUntil).toBeUndefined();
  expect(state.count).toBe(1);expect(request.mock.calls[0][1]).toMatchObject({method:'POST',redirect:'error'});
  await expect(publishCatalog(db,{request,now:1000001})).rejects.toMatchObject({status:429,retryAfter:120});expect(request).toHaveBeenCalledOnce();
 });
 it('blocks more than ten deployments per UTC day',async()=>{
  state={day:'1970-01-01',count:10,lastAttempt:1};await expect(publishCatalog(db,{request,now:1000000})).rejects.toMatchObject({status:429,retryAfter:85400});expect(request).not.toHaveBeenCalled();
 });
 it('does not retry ambiguous failures or leak sensitive errors',async()=>{
  request.mockRejectedValue(new Error(hook));await expect(publishCatalog(db,{request,now:1000000})).rejects.toMatchObject({status:503});expect(state.count).toBe(1);
  await expect(publishCatalog(db,{request,now:1000001})).rejects.toMatchObject({status:429});expect(request).toHaveBeenCalledOnce();
 });
});

it.each(['rejected','timeout','invalid'])('preserves the last release on %s',async mode=>{
 request.mockImplementation(async()=>{
   expect(frozen.records).toEqual([]);
   if(mode==='timeout')throw new Error('timeout');
   return {ok:mode==='invalid',json:async()=>({job:{state:'FAILED'}})};
 });
 await expect(publishCatalog(db,{request,now:1000000})).rejects.toMatchObject({status:503});
 expect((await readOrInitializeRelease(db)).capturedAt).toBe(1);
 expect(request).toHaveBeenCalledOnce();
});
it('waits for acceptance when a build starts early',async()=>{
 vi.useFakeTimers();
 try {
  let build;
  request.mockImplementation(async()=>{
   build=readOrInitializeRelease(db);
   await vi.advanceTimersByTimeAsync(10);
   return {ok:true,json:async()=>({job:{id:'ok',state:'QUEUED'}})};
  });
  await publishCatalog(db,{request});
  await vi.advanceTimersByTimeAsync(5000);
  expect((await build).records[0].documentId).toBe('new');
 }finally{vi.useRealTimers()}
});
it('keeps the longer cooldown across midnight UTC',async()=>{
 state={day:'1970-01-01',count:10,lastAttempt:86390000};
 await expect(publishCatalog(db,{request,now:86399000})).rejects.toMatchObject({retryAfter:111});
 await publishCatalog(db,{request,now:86510000});
 expect(state.count).toBe(1);
});
it('does not replace a newer reservation',async()=>{
 request.mockImplementation(async()=>{
   frozen.pendingUntil+=1000;
   return {ok:true,json:async()=>({job:{id:'late',state:'RUNNING'}})};
 });
 await expect(publishCatalog(db,{request})).rejects.toMatchObject({status:503});
 expect(frozen.capturedAt).toBe(1);
});
it('requires an initialized baseline before sending a request',async()=>{
 frozen=null;
 await expect(publishCatalog(db,{request})).rejects.toMatchObject({status:503});
 expect(request).not.toHaveBeenCalled();
});

it('only uses the old release after an unconfirmed reservation expires',async()=>{
 vi.useFakeTimers();
 try {
  request.mockRejectedValue(new Error('timeout'));
  await expect(publishCatalog(db,{request})).rejects.toMatchObject({status:503});
  const build=readOrInitializeRelease(db);
  await vi.advanceTimersByTimeAsync(30000);
  expect((await build).capturedAt).toBe(1);
 }finally{vi.useRealTimers()}
});
