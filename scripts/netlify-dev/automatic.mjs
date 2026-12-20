import {commercial,active,records,catalog,tag,photos} from './profile.mjs'
import {refId,key} from './photo-core.mjs'
import {getStore} from '@netlify/blobs'
import {purgeCache} from '@netlify/cache'
import {releaseData} from '../../api/_catalogRelease.js'
export const collection = db => db.collection(records)
import {commit} from './commit.mjs'
export function publishHook(){
 if(commercial)return active(process.env)
 return process.env.MCN_DEV_ORIGIN==='https://mcn-painel-dev-24bck.netlify.app' && process.env.FIREBASE_ADMIN_PROJECT_ID==='catalogo-imoveis-dev' && process.env.VERCEL_ENV==='development'
}
export function publishCatalog(db){
 return publishDocuments(async()=> (await collection(db).limit(501).get()).docs)
}
export async function publishDocuments(read){
 if(!publishHook())throw Object.assign(Error('Ambiente incorreto'),{status:403})
 const result=await commit(getStore({name:catalog,consistency:'strong'}),async()=>{
   const docs=await read()
   const batch=releaseData(docs).records
   if(commercial){
     const store=getStore({name:photos,consistency:'strong'})
     await validateRelease(batch,store)
   }
   return batch
 })
 try{
   await purgeCache({tags:[tag]})
   return {...result,cacheRefreshed:true}
 }catch{return {...result,cacheRefreshed:false}}
}

export async function validateRelease(batch,store) {
  const urls = new Set()
  for (const {property} of batch) {
    for (const url of [property.foto,...(property.fotos || [])]) {
      if(url && url!=='/default-placeholder.jpg')urls.add(url)
    }
  }
  if(!batch.length || urls.size>200)
    throw Object.assign(Error('Confira a quantidade de imóveis e fotos antes de publicar.'),{status:409})
  // Bounded concurrency. Never replace the current manifest with an incomplete set.
  const ids = Array.from(urls,refId)
  if(ids.some(id=>!id)) throw Object.assign(Error('Migre as fotos antes de publicar.'),{status:409})
  for(let offset=0;offset<ids.length;offset+=4){
    const paths=ids.slice(offset,offset+4).flatMap(id=>['ready/'+id,
      ...['thumb','card','full'].map(size=>key(id,size))])
    const found=await Promise.all(paths.map(path=>store.getMetadata(path)))
    if(!found.every(Boolean))throw Object.assign(Error('Há fotos incompletas.'),{status:409})
  }
}
