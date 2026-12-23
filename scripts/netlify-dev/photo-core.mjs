import {createHash} from 'node:crypto'
const re=/^\/media\/([0-9a-f]{64})\/full\.webp$/
export const refId=url=>typeof url==='string'?url.match(re)?.[1]:undefined
export const key=(id,size)=>'v1/'+id+'/'+size+'.webp'
const fail=(status,message)=>Object.assign(Error(message),{status})
export async function prepare(bytes,sharp){
 if(bytes.length>2097152||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw fail(400,'Envie uma foto JPEG otimizada.')
 try{
 const input=sharp(bytes,{limitInputPixels:3240000,failOn:'warning'})
 const m=await input.metadata()
 if(m.format!=='jpeg'||m.width>1800||m.height>1800||m.pages>1)throw Error()
 const output={}
 for(const [size,width,budget] of [['thumb',160,15000],['card',800,80000],['full',1800,250000]]){
   // Keep the original encodings whenever they fit. Retry only this variant,
   // always from the source JPEG, with a bounded number of smaller sizes.
   const side = Math.min(width, Math.max(m.width,m.height))
   const attempts = [[side,84],[side,74],[side,64],[side,54],
     [Math.floor(side*0.8),62],[Math.floor(side*0.6),60],[Math.floor(side*0.4),54]]
   for(const [target,quality] of attempts){
     if(target<1) break
     output[size]=await input.clone().rotate()
       .resize({width:target,height:target,fit:'inside',withoutEnlargement:true})
       .webp({quality}).toBuffer()
     if(output[size].length<=budget)break
   }
   if(output[size].length>budget)throw fail(413,'Foto muito detalhada. Escolha uma versão menor.')
 }
 const id=createHash('sha256').update(output.thumb).update(output.card).update(output.full).digest('hex')
 return {id,output}
 }catch(e){if(e.status===413)throw e;throw fail(400,'Não foi possível processar esta foto.')}
}
export async function savePhoto(store,bytes,sharp){
 const {id,output}=await prepare(bytes,sharp)
 await Promise.all(Object.entries(output).map(([size,data])=>store.set(key(id,size),data,{onlyIfNew:true})))
 await store.setJSON('ready/'+id,{ready:true},{onlyIfNew:true})
 return {url:'/media/'+id+'/full.webp',thumbnail:output.thumb.toString('base64')}
}
export async function validatePhotos(store,property){
 const urls=[...new Set([property.foto,...property.fotos])].filter(s=>s&&s!=='/default-placeholder.jpg')
 await Promise.all(urls.map(async url=>{
   const id=refId(url)
   if(!id||!(await store.getMetadata('ready/'+id)))throw fail(400,'Imagem não disponível neste ambiente.')
 }))
}
export async function readPhoto(store,manifest,id,size){
 if(!/^[a-f0-9]{64}$/.test(id)||!['full','card','thumb'].includes(size))return null
 if(manifest){
   const published=await manifest.get('published',{type:'json'})
   if(!published?.entries.some(({property:p})=>[p.foto,...(p.fotos||[])].some(url=>refId(url)===id)))return null
 }
 return store.get(key(id,size),{type:'arrayBuffer'})
}
