import {origin,allowedRequest,photos,catalog,tag} from './profile.mjs'
import {getStore} from '@netlify/blobs'
import {readPhoto} from './photo-core.mjs'
export default async (request,context)=>{
 const url=new URL(request.url)
 const deny=(status=404)=>new Response(null,{status,headers:{'cache-control':'private, no-store'}})
 const match=url.pathname.match(/^\/media\/([a-f0-9]{64})\/(card|full|mini)\.webp$/)
 if(!match||url.origin!==origin||!allowedRequest(request,context)||!['GET','HEAD'].includes(request.method))return deny()
 try{
   const store=name=>getStore({name,consistency:'strong'})
   const data=await readPhoto(store(photos),store(catalog),match[1],match[2]==='mini'?'thumb':match[2])
   if(!data)return deny()
   return new Response(request.method==='HEAD'?null:data,{headers:{'content-length':String(data.byteLength),'content-type':'image/webp','x-content-type-options':'nosniff','x-robots-tag':'noindex','cache-control':'public, max-age=0, must-revalidate','netlify-cdn-cache-control':'public, max-age=30, must-revalidate','netlify-cache-tag':tag}})
 }catch{return deny(503)}
}
export const config={path:'/media/*'}
