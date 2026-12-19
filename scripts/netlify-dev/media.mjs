import {getStore} from '@netlify/blobs'
import {readPhoto} from './photo-core.mjs'
export default async request=>{
 const url=new URL(request.url)
 const deny=(status=404)=>new Response(null,{status,headers:{'cache-control':'private, no-store'}})
 const match=url.pathname.match(/^\/media\/([a-f0-9]{64})\/(card|full|mini)\.webp$/)
 if(!match||url.host!=='mcn-painel-dev-24bck.netlify.app'||request.method!=='GET')return deny()
 try{
   const store=name=>getStore({name,consistency:'strong'})
   const data=await readPhoto(store('mcn-images-qa'),store('mcn-dev-v1'),match[1],match[2]==='mini'?'thumb':match[2])
   if(!data)return deny()
   return new Response(data,{headers:{'content-type':'image/webp','x-content-type-options':'nosniff','x-robots-tag':'noindex','cache-control':'public, max-age=0, must-revalidate','netlify-cdn-cache-control':'public, max-age=30, must-revalidate','netlify-cache-tag':'mcn-qa-catalog'}})
 }catch{return deny(503)}
}
export const config={path:'/media/*'}
