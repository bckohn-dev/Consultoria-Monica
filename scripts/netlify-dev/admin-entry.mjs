import { staging } from './adapter.mjs'

export async function handle(request, processor) {
  if (new URL(request.url).hostname !== 'mcn-painel-dev-24bck.netlify.app')
    return new Response(null, {status: 403})
  const run = staging(async () => {
    const { createHandler } = await import('./admin-service.mjs')
    return createHandler(processor)
  }, process.env, true)
  return run(request)
}
