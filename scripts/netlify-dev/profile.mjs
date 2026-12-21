import {createHash} from 'node:crypto'
import {publicOrigin} from '../../shared/publicUrls.js'
import {devOrigin} from '../../shared/netlifyDevMetadata.js'

// Only the dedicated commercial bundle defines this constant. Runtime settings
// and browser requests cannot switch a staging bundle to commercial operation.
export const commercial = typeof MCN_NETLIFY_SITE !== 'undefined' && !!MCN_NETLIFY_SITE
export const candidate = commercial && typeof MCN_CANDIDATE !== 'undefined' && MCN_CANDIDATE
export const candidateOrigin = 'https://mcn-catalogo-sp-24bck.netlify.app'
export const origin = candidate ? candidateOrigin : commercial ? publicOrigin : devOrigin
export const catalog = commercial ? 'mcn-catalog-v1' : 'mcn-dev-v1'
export const photos = commercial ? 'mcn-images-v1' : 'mcn-images-qa'
export const tag = commercial ? 'mcn-public-catalog' : 'mcn-qa-catalog'
export const records = commercial ? 'imoveis_netlify' : 'imoveis_netlify_qa24'

// The public repository only needs a denylist fingerprint for the staging site.
const isStagingSite = id => createHash('sha256').update(id).digest('hex') ===
  '873fd17426301abbed93ee7bfa90ae45e5a204fb8b534d6e7b33862fe70da8d1'

export function checkSite(id) {
  if (typeof id!=='string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ||
      id==='00000000-0000-4000-8000-000000000001' || isStagingSite(id) || /^0+-0+-0+-0+-0+$/.test(id))
    throw Error('Projeto comercial ausente ou inválido')
  return id
}

export function commercialAccess(env, expected) {
  return Boolean(expected && env.SITE_ID===expected &&
    env.MCN_PUBLIC_ORIGIN===(candidate ? candidateOrigin : publicOrigin) && env.MCN_RELEASE==='commercial' &&
    !env.FIREBASE_ADMIN_PROJECT_ID && !env.FIREBASE_ADMIN_CLIENT_EMAIL &&
    !env.GOOGLE_APPLICATION_CREDENTIALS && !env.FIREBASE_ADMIN_PRIVATE_KEY &&
    env.FIREBASE_EXPECTED_PROJECT_ID==='mcn-catalogo-sp-24bck' &&
    env.FIREBASE_STORAGE_ENABLED==='false' && !env.FIREBASE_STORAGE_BUCKET &&
    !env.VERCEL_ENV && !env.MCN_DEV_ORIGIN && !env.CATALOG_PUBLISH_HOOK &&
    !env.CATALOG_SEED_SNAPSHOT && env.ADMIN_EMAILS?.split(',').some(v=>v.trim()))
}
export const active = env => commercial && commercialAccess(env, MCN_NETLIFY_SITE)
export function allowedRequest(request,context) {
  return !commercial || (context?.site?.id===MCN_NETLIFY_SITE &&
    context?.deploy?.context==='production' && context.deploy.published===true && new URL(request.url).origin===origin)
}
export function unavailable() {
  return new Response(null,{status:403,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}})
}
