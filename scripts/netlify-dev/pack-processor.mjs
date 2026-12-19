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
 writeFileSync(join(dir,'processor.json'),JSON.stringify(files))
}
