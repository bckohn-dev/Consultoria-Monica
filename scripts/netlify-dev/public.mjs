import {getStore} from '@netlify/blobs'
export async function handler(event){
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Robots-Tag':'noindex'}
 if(event.httpMethod!=='GET'||new URL(event.rawUrl).hostname!=='mcn-painel-dev-24bck.netlify.app')return {statusCode:403,headers,body:'{}'}
 try{

   const data=await getStore({name:'mcn-dev-v1',consistency:'strong'}).get('published',{type:'json'})
   const {schemaVersion,revision,publishedAt,entries}=data??{schemaVersion:1,revision:'initial',publishedAt:0,entries:[]}
   if(!event.headers.authorization&&!event.headers.cookie){
     headers['Cache-Control']='public, max-age=0, must-revalidate'
     headers['Netlify-CDN-Cache-Control']='public, max-age=30, must-revalidate'
     headers['Netlify-Cache-Tag']='mcn-qa-catalog'
   }
   return {statusCode:200,headers,body:JSON.stringify({schemaVersion,revision,publishedAt,entries})}
 }catch{return {statusCode:503,headers,body:'{}'}}
}
