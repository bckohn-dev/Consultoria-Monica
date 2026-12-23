import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { it, expect, vi, afterEach } from 'vitest'
import { createWebHistory, RouterView } from 'vue-router'
import { createSiteRouter } from '../index.js'
import { catalogApi } from '../../services/catalogApi.js'

vi.mock('../../services/catalogApi.js', () => ({ catalogApi: { get: vi.fn() } }))
vi.mock('../../components/Header.vue', () => ({ default: { template: '<header />' } }))
vi.mock('../../components/Footer.vue', () => ({ default: { template: '<footer />' } }))

const items = [
  { id: 'a', nome: 'Primeiro', preco: 200, quartos: 2 },
  { id: 'b', nome: 'Segundo', preco: 100, quartos: 2 },
  { id: 'c', nome: 'Terceiro', preco: 50, quartos: 1 },
]
let history
afterEach(() => {
  history?.destroy()
  window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
})

it.each(['navegador', 'link', 'link do painel'])('restaura o catálogo pelo %s antes de outro clique', async mode => {
  vi.stubGlobal('scrollTo', vi.fn())
  window.history.replaceState(null, '', mode === 'link do painel' ? '/catalogo/' : '/catalogo')
  history = createWebHistory()
  const router = createSiteRouter(history)
  catalogApi.get.mockImplementation(async (url, { params }) => ({
    data: params ? items.filter(i => !params.quartos || String(i.quartos) === params.quartos)
      : items.find(i => url.endsWith('/' + i.id)),
  }))
  render(RouterView, { global: { plugins: [router] } })
  await screen.findByText('3 imóveis encontrados')
  await fireEvent.update(screen.getByLabelText('Quartos'), '2')
  await screen.findByText('2 imóveis encontrados')
  await fireEvent.update(screen.getByLabelText('Ordenar por'), 'menor')
  await fireEvent.click(screen.getByLabelText('Ver fotos e detalhes de Segundo'))
  await screen.findByRole('heading', { level: 1, name: 'Segundo' })
  if (mode !== 'navegador') await fireEvent.click(screen.getByText('Voltar ao catálogo'))
  else window.history.back()
  await screen.findByText('2 imóveis encontrados')
  expect(screen.getByLabelText('Ordenar por').value).toBe('menor')
  expect(screen.getByLabelText('Quartos').value).toBe('2')
  expect(screen.getAllByRole('article')[0].textContent).toContain('Segundo')
  await fireEvent.click(screen.getByLabelText('Ver detalhes do imóvel Primeiro'))
  await waitFor(() => expect(router.currentRoute.value.path).toBe('/imovel/a'))
  await screen.findByRole('heading', { level: 1, name: 'Primeiro' })
  await router.push('/catalogo')
  await screen.findByText('3 imóveis encontrados')
  expect(screen.getByLabelText('Ordenar por').value).toBe('')
})

it('restaura a posição sem animar o alvo durante o clique', () => {
  history = createWebHistory()
  const scroll = createSiteRouter(history).options.scrollBehavior
  expect(scroll({}, {}, { left: 0, top: 740 })).toEqual({ left: 0, top: 740, behavior: 'instant' })
  expect(scroll({ hash: '#catalogo' }, {}, null)).toEqual({ el: '#catalogo', top: 24 })
})
