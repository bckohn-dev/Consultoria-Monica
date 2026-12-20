import {photos,records} from './profile.mjs'
import { getStore } from '@netlify/blobs'
import { propertyInput } from '../../api/_propertyValidation.js'
import { collection, publishCatalog, publishHook } from './automatic.mjs'
import { readPhoto, refId, savePhoto, validatePhotos } from './photo-core.mjs'

export function devServices(images, processor) {
  return {
    collection, publishCatalog, publishHook,
    archiveName: () => records+'_lixeira',
    uploadsEnabled: () => typeof processor === 'function',
    async validate(body) {
      const data = propertyInput(body, refId)
      await validatePhotos(images, data)
      return data
    },
    async thumbnail(id, res) {
      const data = await readPhoto(images, null, id, 'thumb')
      return data
        ? res.status(200).json({thumbnail: Buffer.from(data).toString('base64')})
        : res.status(404).json({error: 'Foto ausente'})
    },
    async upload(bytes, type, res) {
      try {
        return res.status(201).json(await savePhoto(images, bytes, processor()))
      } catch (error) {
        if (error.status === 400 || error.status === 413) throw error
        return res.status(503).json({error: 'Não foi possível processar ou gravar a foto.'})
      }
    },
  }
}

export async function createHandler(processor) {
  const { handleAdmin } = await import('../../api/_adminHandler.js')
  const images = getStore({name: photos, consistency: 'strong'})
  const services = devServices(images, processor)
  return (req, res) => handleAdmin(req, res, services)
}
