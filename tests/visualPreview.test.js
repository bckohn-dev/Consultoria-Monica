import {test,expect} from 'vitest'
import {galleryThumbnail} from '../src/utils/galleryThumbnail.js'
import {visualPreview} from '../scripts/visualPreview.mjs'

test('miniaturas usam apenas o caminho local de mídia publicado', () => {
  const base = '/media/' + 'a'.repeat(64)
  for (const variant of ['full','card'])
    expect(galleryThumbnail(base+'/'+variant+'.webp')).toBe(base+'/mini.webp')
  for (const src of ['https://example.org'+base+'/full.webp','/default-placeholder.jpg',
    '/catalogo-publico/images/test.jpg',base+'/thumb.webp',base+'/full.webp?x=1',undefined])
    expect(galleryThumbnail(src)).toBe(src)
})

test.each(['feature/netlify-dev-photos','feature/netlify-commercial-config','feature/netlify-spark','fix/catalog-back-navigation'])('prévia visual sem credenciais em %s', branch => {
  const env = { VERCEL_ENV:'preview', VERCEL_GIT_COMMIT_REF:branch }
  expect(visualPreview(env)).toBe(true)
  expect(visualPreview({...env,VERCEL_GIT_COMMIT_REF:branch+'-other'})).toBe(false)
  expect(visualPreview({...env,VERCEL_ENV:'production'})).toBe(false)
  expect(visualPreview({...env,VERCEL_GIT_COMMIT_REF:'development'})).toBe(false)
  for(const key of ['FIREBASE_ADMIN_PRIVATE_KEY','FIREBASE_ADMIN_CLIENT_EMAIL','FIREBASE_ADMIN_PROJECT_ID','CATALOG_PUBLISH_HOOK'])
    expect(()=>visualPreview({...env,[key]:'mock'})).toThrow()
})
