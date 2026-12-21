import {photos} from './profile.mjs'
import {getStore} from '@netlify/blobs'
import {devServices} from './photo-services.mjs'
export {devServices}
export async function createHandler(processor) {
  const { handleAdmin } = await import('../../api/_adminHandler.js')
  const images = getStore({name: photos, consistency: 'strong'})
  const services = devServices(images, processor)
  return (req, res) => handleAdmin(req, res, services)
}
