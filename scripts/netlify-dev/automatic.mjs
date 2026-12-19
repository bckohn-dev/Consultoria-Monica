import {getStore} from '@netlify/blobs'
import {purgeCache} from '@netlify/cache'
import {releaseData,releaseQuery} from './_catalogRelease.js'
import {commit} from './commit.mjs'
export function publishHook(){
 return process.env.MCN_DEV_ORIGIN==='https://mcn-painel-dev-24bck.netlify.app' && process.env.FIREBASE_ADMIN_PROJECT_ID==='catalogo-imoveis-dev' && process.env.VERCEL_ENV==='development'
}
export async function publishCatalog(db){
 if(!publishHook())throw Object.assign(Error('Ambiente incorreto'),{status:403})
 const result=await commit(getStore({name:'mcn-dev-v1',consistency:'strong'}),async()=>releaseData((await releaseQuery(db).get()).docs).records)
 try{
   await purgeCache({tags:['mcn-qa-catalog']})
   return {...result,cacheRefreshed:true}
 }catch{return {...result,cacheRefreshed:false}}
}
