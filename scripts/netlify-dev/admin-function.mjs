import service from '../admin.cjs'
import archive from '../processor.json' with { type: 'json' }
import * as fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createRequire as nativeRequire} from 'node:module'
function installProcessor(){
 const base=fs.mkdtempSync(join(tmpdir(),'mcn-'))
 for(const [key,value] of Object.entries(archive)){
  if(key.startsWith('@img/sharp-')&&!key.includes('linux-'+process.arch+'/'))continue
  const path=join(base,'node_modules',key)
  fs.mkdirSync(dirname(path),{recursive:true})
  fs.writeFileSync(path,gunzipSync(Buffer.from(value,'base64')),{flag:'wx'})
 }
 return nativeRequire(join(base,'load.cjs'))('sharp')
}
let processor

function getProcessor() {
  return processor ??= installProcessor()
}
export default (request,context) => service.handle(request, getProcessor,context)
