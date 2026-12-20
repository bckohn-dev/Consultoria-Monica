import {origin,allowedRequest,unavailable} from './profile.mjs'
import { staging } from './adapter.mjs'

export async function handle(request, processor, context) {
  if (!allowedRequest(request,context) || new URL(request.url).origin !== origin)
    return unavailable()
  const run = staging(async () => {
    const { createHandler } = await import('./admin-service.mjs')
    return createHandler(processor)
  }, process.env, true)
  return run(request)
}
