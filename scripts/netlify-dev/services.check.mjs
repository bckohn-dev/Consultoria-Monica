import test from 'node:test'
import assert from 'node:assert/strict'
import {devServices} from './admin-service.mjs'
import {propertyInput} from '../../api/_propertyValidation.js'

const id = 'b'.repeat(64)
const foto = '/media/' + id + '/full.webp'
const body = {nome:'Teste', descricao:'', marca:'', prazoEntrega:'', preco:1, quartos:1,
  areaMin:1, areaMax:2, destaqueOrdem:0, vagaGaragem:false, suite:false, destaque:false, foto, fotos:[foto]}

test('o serviço Dev não compartilha a coleção da Vercel nem permite seed', () => {
  const services = devServices({}, null)
  assert.equal(services.collection({collection:name=>name}), 'imoveis_netlify_qa24')
  assert.equal(services.archiveName(), 'imoveis_netlify_qa24_lixeira')
  assert.equal(services.seed, undefined)
  assert.equal(services.uploadsEnabled(), false)
})

test('só o adaptador Dev permite mídia local pronta', async () => {
  assert.throws(()=>propertyInput(body), {status:400})
  const services = devServices({getMetadata:key=>key==='ready/'+id}, null)
  assert.equal((await services.validate(body)).foto, foto)
  await assert.rejects(services.validate({...body, foto:foto.replace(id,'c'.repeat(64))}), {status:400})
  await assert.rejects(services.validate({...body, foto:foto.replace('full','thumb')}), {status:400})
})
