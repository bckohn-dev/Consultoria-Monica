const fail=(status,message)=>Object.assign(Error(message),{status})
export async function commit(store,read,now=Date.now()){
 const previous=await store.getWithMetadata('published',{type:'json'})
 const day=new Date(now).toISOString().slice(0,10)
 const count=previous?.data.day===day?previous.data.count:0
 if(count>=10)throw fail(429,'Limite diário de publicações atingido.')
 if(previous && now-previous.data.publishedAt<120000)throw fail(429,'Aguarde dois minutos entre publicações.')
 const entries=(await read()).map(({documentId,property})=>{
   if(!/^[a-z0-9-]{1,100}$/.test(documentId)||property.id!==documentId)throw fail(409,'Identificador incompatível.')
   const allowed=url=>typeof url==='string'&&/^\/media\/[a-f0-9]{64}\/full\.webp$/.test(url)
   const fotos=[...new Set([property.foto,...(property.fotos||[])].filter(allowed))]
   const foto=fotos[0]||'/default-placeholder.jpg'
   return {documentId,property:{...property,foto,fotos},highlightPhoto:foto.replace('/full.webp','/card.webp')}
 })
 const value={schemaVersion:1,revision:String(now),publishedAt:now,entries,day,count:count+1}
 const result=await store.setJSON('published',value,previous?{onlyIfMatch:previous.etag}:{onlyIfNew:true})
 if(!result.modified)throw fail(409,'Outra publicação foi feita. Atualize o painel.')
 const saved=await store.get('published',{type:'json'})
 if(saved?.revision!==value.revision)throw fail(503,'Confira a versão no catálogo antes de repetir.')
 return {revision:value.revision,total:entries.length}
}
