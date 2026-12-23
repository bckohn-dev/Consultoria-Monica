import {getStore} from '@netlify/blobs'
import {catalogSitemap} from '../catalogSitemap.mjs'
import {publicOrigin} from '../../shared/publicUrls.js'

import {origin,candidate,commercial,allowedRequest,unavailable,catalog,tag} from './profile.mjs'
import {netlifyTags} from '../../shared/netlifyDevMetadata.js'
import {routeMetadata,propertyMetadata} from '../../shared/pageMetadata.js'
import {pageHtml} from '../socialPages.mjs'

export const renderPage = (template,metadata,live = commercial && !candidate, base = live ? publicOrigin : origin) => {
  return pageHtml(template,metadata,live,base,(...args)=>netlifyTags(base,...args))
}
export const config = {path:['/imovel/*','/sitemap.xml']}

export async function pageResponse(request, template, read) {
  const url = new URL(request.url)
  const headers = {
    'X-Robots-Tag':'noindex, nofollow',
    'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"frame-ancestors 'none'; object-src 'none'; base-uri 'self'; img-src 'self' data: blob:",
    'Cache-Control':'private, no-store',
    'Content-Type':'text/html; charset=utf-8'
  }
  const send = (status,body=null) => new Response(request.method==='HEAD'?null:body,{status,headers})
  if(url.origin!==origin || !['GET','HEAD'].includes(request.method)) return send(403)
  const sitemap = url.pathname==='/sitemap.xml'
  const id = url.pathname.match(/^\/imovel\/([a-z0-9-]{1,100})\/?$/)?.[1]
  if(!sitemap && !id) return send(404,renderPage(template,routeMetadata('NotFound')))
  try {
    const snapshot = await read()
    if(snapshot?.schemaVersion!==1 || !Array.isArray(snapshot.entries)) return send(503)
    const match = !sitemap && snapshot.entries.find(e=>e.property.id===id || e.documentId===id)
    if(!sitemap && !match)
      return send(404,renderPage(template,routeMetadata('NotFound')))
    let body = match ? renderPage(template,propertyMetadata(match.property)) : template
    if(sitemap) {
      body = catalogSitemap(snapshot).replaceAll(publicOrigin,origin)
      headers['Content-Type']='application/xml; charset=utf-8'
    }
    if(commercial && !candidate)delete headers['X-Robots-Tag']
    if(!request.headers.has('authorization') && !request.headers.has('cookie')) {
      headers['Cache-Control']='public, max-age=0, must-revalidate'
      headers['Netlify-CDN-Cache-Control']='public, max-age=30, must-revalidate'
      headers['Netlify-Cache-Tag']=tag
    }
    return send(200,body)
  } catch { return send(503) }
}

export default (request,context) => !allowedRequest(request,context) ? unavailable() : pageResponse(request,MCN_DEV_HTML,() =>
  getStore({name:catalog,consistency:'strong'}).get('published',{type:'json'}))
