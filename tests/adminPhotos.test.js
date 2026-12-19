import {expect,test,vi} from 'vitest'
import {useAdminPhotos} from '../src/services/adminPhotos.js'

const url = '/media/' + 'd'.repeat(64) + '/full.webp'
test('o painel padrão não busca miniaturas privadas do Dev', () => {
  const request = vi.fn()
  const photos = useAdminPhotos(request,false)
  expect(photos.thumbnail('https://example.org/1.jpg')).toBe('https://example.org/1.jpg')
  expect(request).not.toHaveBeenCalled()
})
test('o painel Dev compartilha pedidos simultâneos e reutiliza a resposta de upload',async () => {
  const request = vi.fn().mockResolvedValue({thumbnail:'abc'})
  const photos = useAdminPhotos(request,true)
  expect(photos.thumbnail(url)).toBe('/default-placeholder.jpg')
  photos.thumbnail(url)
  await Promise.resolve()
  expect(photos.thumbnail(url)).toBe('data:image/webp;base64,abc')
  photos.remember({url,thumbnail:'def'})
  expect(photos.thumbnail(url)).toBe('data:image/webp;base64,def')
  expect(request).toHaveBeenCalledTimes(1)
})
