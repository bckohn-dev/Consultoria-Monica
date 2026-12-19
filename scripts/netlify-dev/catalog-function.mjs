import service from '../catalog.cjs'

export default async function catalog(request) {
  const result = await service.handler({
    rawUrl: request.url, httpMethod: request.method,
    headers: Object.fromEntries(request.headers)
  })
  return new Response(result.body, {status: result.statusCode, headers: result.headers})
}
