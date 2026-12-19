import { createHash } from 'node:crypto'
import { key } from './photo-core.mjs'

const sizes = [['thumb',160,15000], ['card',800,80000], ['full',1800,250000]]

// The expected id comes from the archived property, independently of the backup.
export async function restorePhoto(id, backup, target, sharp) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw Error('Identificador inválido')
  const hash = createHash('sha256')
  const files = []
  for (const [size, side, limit] of sizes) {
    const bytes = Buffer.from(backup[size] ?? [])
    if (!bytes.length || bytes.length > limit) throw Error('Tamanho inválido')
    hash.update(bytes)
    files.push({path:key(id,size), bytes, side})
  }
  if (hash.digest('hex') !== id) throw Error('Cópia divergente')
  for (const {bytes,side} of files) {
    const input = sharp(bytes, {limitInputPixels:side*side, failOn:'warning'})
    const m = await input.metadata()
    if (m.format !== 'webp' || Math.max(m.width,m.height)>side || m.pages>1)
      throw Error('Imagem incompatível')
    await input.raw().toBuffer()
  }
  for (const {path,bytes} of files) {
    await target.set(path,bytes,{onlyIfNew:true})
    const read = await target.get(path,{type:'arrayBuffer'})
    if (!read || !bytes.equals(Buffer.from(read))) throw Error('Conflito na restauração')
  }
  await target.setJSON('ready/'+id,{ready:true},{onlyIfNew:true})
  return '/media/'+id+'/full.webp'
}
