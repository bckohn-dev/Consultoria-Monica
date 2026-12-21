import {commercial,active,origin as target} from './profile.mjs'
export function staging(load, env = process.env, dedicatedRelease = false) {
  return async request => {
    const headers = new Headers({'cache-control':'private, no-store','x-robots-tag':'noindex'})
    const fail = status => Response.json({error:'Solicitação indisponível.'},{status,headers})
    const url = new URL(request.url)
    if (commercial ? (!dedicatedRelease || url.origin!==target || !active(env)) : !/^https:\/\/[a-z0-9-]+\.netlify\.app$/.test(env.MCN_DEV_ORIGIN || '') ||
        env.MCN_DEV_ORIGIN !== url.origin ||
        env.FIREBASE_ADMIN_PROJECT_ID !== 'catalogo-imoveis-dev' ||
        !/^[a-z0-9-]+@catalogo-imoveis-dev\.iam\.gserviceaccount\.com$/.test(env.FIREBASE_ADMIN_CLIENT_EMAIL || '') ||
        env.VERCEL_ENV !== 'development' || env.FIREBASE_STORAGE_ENABLED !== 'false' ||
        env.CATALOG_PUBLISH_HOOK || env.CATALOG_SEED_SNAPSHOT) return fail(503)
    const method = request.method
    if (!['GET','POST','PATCH','DELETE'].includes(method)) return fail(405)
    const origin = request.headers.get('origin')
    if ((origin !== null || method !== 'GET') && origin !== url.origin) return fail(403)
    const query = Object.create(null)
    for (const [key,value] of url.searchParams) {
      if (!['action','id'].includes(key) || key in query) return fail(400)
      query[key] = value
    }
    if (query.action && !(method === 'GET' && (query.action === 'session'||(dedicatedRelease&&(query.action==='thumbnail'||(commercial&&query.action==='trash'))))) &&
        !(method === 'POST' && (query.action === 'upload'||(dedicatedRelease && (query.action==='publish'||(commercial&&query.action==='restore')))))) return fail(403)
    const authorization = request.headers.get('authorization')
    if (!authorization) return fail(401)
    let body
    if (request.body) {
      if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return fail(415)
      try {
        const chunks = []
        let size = 0
        for await (const chunk of request.body) {
          if ((size += chunk.length) > (dedicatedRelease&&query.action==='upload'?2800100:65536)) return fail(413)
          chunks.push(chunk)
        }
        body = JSON.parse(Buffer.concat(chunks).toString())
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400)
      } catch { return fail(400) }
    }
    try {
      let status = 200
      const response = {
        setHeader(k,v) {headers.set(k,v)},
        status(n) {status=n;return this},
        json(data) {return Response.json(data,{status,headers})}
      }
      const handler = await load()
      return await handler({method,query,body,headers:{authorization,origin,host:url.host}},response)
    } catch {return fail(503)}
  }
}
