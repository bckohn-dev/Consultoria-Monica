import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'

// Bundle only the generated Linux dependencies. Never include an upload or environment file.
export function packProcessor(dir){
 const root=join(dir,'processor/node_modules')
 const files={}
 function visit(p){
  for(const e of readdirSync(join(root,p),{withFileTypes:true})){
   const key=p?p+'/'+e.name:e.name
   if(e.isDirectory()) visit(key)
   else if(e.isFile() && /\.(?:c?js|mjs|json|node|so\.[\d.]+)$|\/LICENSE$/.test(key)){
    if(!/^(?:sharp|semver|detect-libc|@img\/(?:colour|sharp-(?:libvips-)?linux-(?:arm64|x64)))\//.test(key))throw Error('Unexpected dependency')
    files[key]=gzipSync(readFileSync(join(root,key))).toString('base64')
   }
  }
 }
 visit('')
 const dest=join(dir,'functions/admin.mjs')
 const code=readFileSync(dest,'utf8')
 if(code.includes('installProcessor'))throw Error('Already packaged')
 writeFileSync(dest,`import * as fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createRequire as nativeRequire} from 'node:module'
function installProcessor(){
 const base=fs.mkdtempSync(join(tmpdir(),'mcn-'))
 const archive=${JSON.stringify(files)}
 for(const [key,value] of Object.entries(archive)){
  if(key.startsWith('@img/sharp-')&&!key.includes('linux-'+process.arch+'/'))continue
  const path=join(base,'node_modules',key)
  fs.mkdirSync(dirname(path),{recursive:true})
  fs.writeFileSync(path,gunzipSync(Buffer.from(value,'base64')),{flag:'wx'})
 }
 return nativeRequire(join(base,'load.cjs'))('sharp')
}
let processor
globalThis.mcnProcessor=()=>processor??=installProcessor()
`+code)
}
