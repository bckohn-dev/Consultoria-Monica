import {getStore} from '@netlify/blobs'
import {createHash} from 'node:crypto'
import {allowedRequest,unavailable,photos,commercial} from './profile.mjs'
import {staging} from './adapter.mjs'
import {authenticate} from './spark-auth.mjs'
import {sparkDatabase} from './spark-db.mjs'
import {documentId,imageInput} from '../../api/_propertyValidation.js'
import {devServices} from './photo-services.mjs'
import {publishDocuments} from './automatic.mjs'

export async function limit(store,uid,now=Date.now()){
  const key=createHash('sha256').update(uid).digest('hex')
  const old=await store.getWithMetadata(key,{type:'json'})
  const current=old && now-old.data.start<60000 ? old.data : {start:now,count:0}
  if(current.count<60){
    const result=await store.setJSON(key,{start:current.start,count:current.count+1},
      old?{onlyIfMatch:old.etag}:{onlyIfNew:true})
    if(result.modified)return
  }
  throw Object.assign(Error('Aguarde antes de tentar novamente.'),{status:429})
}

export async function panel(req,res,processor){
  try{
    const user=await authenticate(req.headers.authorization)
    const flags={preview:false,uploadsEnabled:true,publishEnabled:true}
    const {method,query:{action,id},body}=req
    if(action==='session')return res.json({...flags,email:user.email})
    const db=sparkDatabase(user)
    const services=devServices(getStore({name:photos,consistency:'strong'}),processor)
    if(action==='trash')return res.json({copies:await db.trash()})
    if(action==='thumbnail')return await services.thumbnail(id,res)
    if(method==='GET'){
      const docs=await db.list()
      return res.json({...flags,imoveis:docs.map(d=>({...d.data(),docId:d.id}))})
    }
    await limit(getStore({name:'mcn-write-limits',consistency:'strong'}),user.uid)
    if(action==='restore')return res.status(201).json(await db.restore(id,services.validate))
    if(action==='publish')return res.status(202).json(await publishDocuments(db.list))
    if(action==='upload'){
      const {bytes,type}=imageInput(body)
      return await services.upload(bytes,type,res)
    }
    const creating=method==='POST'
    const key=documentId(creating?body?.id:id)
    if(method==='DELETE'){
      await db.archive(key)
      return res.json({ok:true,deletedId:key})
    }
    if(!/^[a-z0-9-]{1,100}$/.test(key))return res.status(400).json({error:'Identificador inválido.'})
    const data=await services.validate(body)
    await db.save(key,data,creating)
    return res.status(creating?201:200).json({ok:true,id:key,changes:{...data,id:key}})
  }catch(e){
    if(e.status===429)res.setHeader('Retry-After','60')
    if([400,401,403,404,409,413,429].includes(e.status))return res.status(e.status).json({error:e.message})
    return res.status(503).json({error:'Serviço indisponível. Tente novamente.'})
  }
}

export function handle(request,processor,context){
  if(!commercial||!allowedRequest(request,context))return unavailable()
  return staging(async()=> (req,res)=>panel(req,res,processor),process.env,true)(request)
}
