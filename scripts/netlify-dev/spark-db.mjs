import {randomUUID} from 'node:crypto'
import {projectId} from './spark-auth.mjs'
import {documentId} from '../../api/_propertyValidation.js'

const root='projects/'+projectId+'/databases/(default)/documents'
const collection='imoveis_netlify'
const failure=status=>Object.assign(Error('Não foi possível concluir a operação no catálogo.'),{status})
function encode(v) {
  if(typeof v==='string')return {stringValue:v}
  if(typeof v==='boolean')return {booleanValue:v}
  if(Number.isSafeInteger(v))return {integerValue:String(v)}
  if(Number.isFinite(v))return {doubleValue:v}
  if(v===null)return {nullValue:null}
  if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}}
  throw failure(400)
}
function decode(v) {
  if(v.arrayValue)return (v.arrayValue.values||[]).map(decode)
  if(v.integerValue!==undefined)return Number(v.integerValue)
  for(const k of ['stringValue','booleanValue','doubleValue','timestampValue','nullValue'])
    if(k in v)return v[k]
  throw failure(409)
}
export function sparkDatabase({raw,uid},send=fetch){
  async function call(path,body){
    const r=await send('https://firestore.googleapis.com/v1/'+root+path,{
      method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+raw,'Content-Type':'application/json'},
      body:body && JSON.stringify(body)
    })
    const result=await r.json()
    if(!r.ok){
      const status=result.error?.status
      if(['FAILED_PRECONDITION','ALREADY_EXISTS','ABORTED'].includes(status))throw failure(409)
      throw failure([401,403,404,429].includes(r.status)?r.status:503)
    }
    return result
  }
  async function list(){
    // One consistent snapshot. Reject oversized catalogs before publishing.
    const rows=await call(':runQuery',{structuredQuery:{from:[{collectionId:collection}],limit:501}})
    const docs=rows.filter(row=>row.document).map(({document:d})=>{
      const id=documentId(d.name.split('/').pop())
      const data=Object.fromEntries(Object.entries(d.fields).map(([k,v])=>[k,decode(v)]))
      if(data.id!==id)throw failure(409)
      return {id,data:()=>data}
    })
    if(docs.length>500)throw failure(409)
    return docs
  }
  async function save(id,data,create){
    const name=root+'/'+collection+'/'+documentId(id)
    const fields=Object.fromEntries(Object.entries({...data,id}).map(([k,v])=>[k,encode(v)]))
    const write={update:{name,fields},currentDocument:{exists:create?false:true},
      updateTransforms:[{fieldPath:'updatedAt',setToServerValue:'REQUEST_TIME'}]}
    if(!create)write.updateMask={fieldPaths:Object.keys(fields)}
    await call(':commit',{writes:[write]})
  }
  async function archive(id){
    const path='/'+collection+'/'+documentId(id)
    const doc=await call(path)
    if(!doc.updateTime||doc.name!==root+path)throw failure(409)
    const name=root+'/'+collection+'_lixeira/'+randomUUID()
    await call(':commit',{writes:[
      {update:{name,fields:{originalId:encode(id),deletedBy:encode(uid),data:{mapValue:{fields:doc.fields}}}},
       currentDocument:{exists:false},updateTransforms:[{fieldPath:'deletedAt',setToServerValue:'REQUEST_TIME'}]},
      {delete:doc.name,currentDocument:{updateTime:doc.updateTime}}
    ]})
  }
  const bin=collection+'_lixeira'
  async function trash(){
    const rows=await call(':runQuery',{structuredQuery:{
      from:[{collectionId:bin}],limit:20,
      orderBy:[{field:{fieldPath:'deletedAt'},direction:'DESCENDING'}],
      select:{fields:['originalId','data.nome','deletedAt'].map(fieldPath=>({fieldPath}))}
    }})
    return rows.filter(r=>r.document).map(({document:{name,fields}})=>({
      archiveId:documentId(name.split('/').pop()),id:documentId(fields.originalId.stringValue),
      nome:fields.data.mapValue.fields.nome.stringValue,deletedAt:fields.deletedAt.timestampValue
    }))
  }
  async function restore(archiveId,validate){
    const path='/'+bin+'/'+documentId(archiveId)
    const doc=await call(path)
    const id=documentId(doc.fields.originalId.stringValue)
    if(doc.name!==root+path||!(/^[a-z0-9-]{1,100}$/).test(id))throw failure(409)
    const fields=doc.fields.data.mapValue.fields
    const raw=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,decode(v)]))
    if(raw.id!==id)throw failure(409)
    const data=await validate(raw)
    // The archived version remains immutable. Create only if the ID is still free.
    await save(id,data,true)
    return {id,changes:{...data,id}}
  }
  return {list,save,archive,trash,restore}
}
