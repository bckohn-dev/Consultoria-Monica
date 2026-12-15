import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { catalogApi as axios } from '../../services/catalogApi.js'
import Details from '../../views/ImovelDetalhes.vue'
vi.mock('../../services/catalogApi.js', () => ({catalogApi:{get:vi.fn()}}))
vi.mock('../Header.vue', () => ({ default: { template: '<header />' } }))
vi.mock('../Footer.vue', () => ({ default: { template: '<footer />' } }))
const property = { id: 'teste', nome: 'Jardim São Paulo', preco: 400000, quartos: 2, areaMin: 40, areaMax: 50, fotos: ['/segunda.jpg'], foto: '/capa.jpg', marca: 'vibra', vagaGaragem: true, descricao: 'Diferenciais:\\nPerto do metrô\\n\\nLazer completo.\nVisite.' }
beforeEach(() => vi.resetAllMocks())
async function setup() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/imovel/:id', component: Details }, { path: '/catalogo', component: { template: '<div />' } }] })
  await router.push('/imovel/teste')
  return render(Details, { global: { plugins: [router] } })
}
describe('Detalhes do imóvel', () => {
  it('exibe imóvel, navega entre fotos e prepara contato específico', async () => {
    axios.get.mockResolvedValue({ data: property })
    await setup()
    expect(await screen.findByRole('heading', { name: property.nome })).toBeTruthy()
    expect(screen.getByText('40 a 50 m²')).toBeTruthy()
    expect(screen.getByText('Com vaga')).toBeTruthy()
    expect(screen.getByText('Marca do empreendimento')).toBeTruthy()
    const description = screen.getByText(/Diferenciais:/).textContent
    expect(description).toBe('Diferenciais:\nPerto do metrô\n\nLazer completo.\nVisite.')
    expect(description).not.toContain('\\n')
    await fireEvent.click(screen.getByRole('button', { name: 'Próxima foto' }))
    expect(screen.getByAltText('Jardim São Paulo — foto 2').getAttribute('src')).toBe('/segunda.jpg')
    await fireEvent.click(screen.getByRole('button', { name: 'Próxima foto' }))
    expect(screen.getByAltText('Jardim São Paulo — foto 1').getAttribute('src')).toBe('/capa.jpg')
    expect(decodeURIComponent(screen.getByRole('link', { name: /Tenho interesse/ }).getAttribute('href'))).toContain(property.nome)
  })
  it('permite tentar novamente após uma falha', async () => {
    axios.get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: property })
    await setup()
    await screen.findByRole('alert')
    await fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    await screen.findByRole('heading', { name: property.nome })
    expect(axios.get).toHaveBeenCalledTimes(2)
  })
})

it('shows absent amenities correctly for legacy false strings',async()=>{
 axios.get.mockResolvedValue({data:{...property,vagaGaragem:'false',garagem:true,suite:'false'}});
 await setup();
 await screen.findByRole('heading',{name:property.nome});
 expect(screen.getByText('Sem vaga')).toBeTruthy();
 expect(screen.getByText('Sem suíte')).toBeTruthy();
 expect(screen.queryByText('Com vaga')).toBeNull();
});


it('falls back to the legacy area when the published range is null',async()=>{
 axios.get.mockResolvedValue({data:{...property,areaMin:null,areaMax:null,area:75}});
 await setup();await screen.findByRole('heading',{name:property.nome});
 expect(screen.getByText('75 m²')).toBeTruthy();
 expect(screen.queryByText(/null/)).toBeNull();
});
it('shows area on request when neither range nor legacy value is known',async()=>{
 axios.get.mockResolvedValue({data:{...property,areaMin:null,areaMax:null}});
 await setup();await screen.findByRole('heading',{name:property.nome});
 expect(screen.getByText('Sob consulta')).toBeTruthy();
 expect(screen.queryByText(/null/)).toBeNull();
});


it('normalizes an equal legacy numeric range without duplicating the area',async()=>{
 axios.get.mockResolvedValue({data:{...property,areaMin:'40',areaMax:40}});
 await setup();await screen.findByRole('heading',{name:property.nome});
 expect(screen.getByText('40 m²')).toBeTruthy();
});
it('shows price on request instead of zero for an invalid legacy value',async()=>{
 axios.get.mockResolvedValue({data:{...property,preco:false}});
 await setup();await screen.findByRole('heading',{name:property.nome});
 expect(screen.getByText('Sob consulta')).toBeTruthy();
 expect(screen.queryByText(/R\$/)).toBeNull();
});
