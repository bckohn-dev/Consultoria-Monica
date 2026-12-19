import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/vue';
import { createMemoryHistory } from 'vue-router';
import { createSiteRouter } from '../index.js';
import { OWNER_ENTRY_PATH, OWNER_PANEL_PATH } from '../../config/adminRoutes.js';
import { catalogApi } from '../../services/catalogApi.js';

const auth = vi.hoisted(() => ({ currentUser: null, authStateReady: vi.fn(), request: vi.fn() }));
vi.mock('../../services/adminApi', () => ({ adminAuth: auth, adminRequest: auth.request }));
vi.mock('../../services/catalogApi.js', () => ({ catalogApi: { get: vi.fn() } }));
vi.mock('../../components/Header.vue', () => ({ default: { template: '<header />' } }));
vi.mock('../../components/Footer.vue', () => ({ default: { template: '<footer />' } }));
vi.mock('../../views/HomePage.vue', () => ({ default: { template: '<main>Home</main>' } }));
vi.mock('../../views/CatalogPage.vue', () => ({ default: { template: '<main>Catálogo</main>' } }));
vi.mock('../../views/SobrePage.vue', () => ({ default: { template: '<main>Sobre</main>' } }));
vi.mock('../../views/PrivacyPage.vue', () => ({ default: { template: '<main>Privacidade</main>' } }));
vi.mock('../../views/LoginPage.vue', () => ({ default: { template: '<main>Login</main>' } }));
vi.mock('../../views/AdminPage.vue', () => ({ default: { template: '<main>Admin</main>' } }));
vi.mock('../../views/NotFoundPage.vue', () => ({ default: { template: '<main>Não encontrada</main>' } }));

const brand = 'MCN Consultoria Imobiliária';
const origin = 'https://mcnimobiliaria.com.br';
const description = () => document.head.querySelector('meta[name="description"]')?.content;
const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute('href');
const property = { id: 'public-slug', nome: 'Apartamento de teste', descricao: 'Descrição pública.\\nDetalhes publicados.', quartos: 2, preco: 300000, foto: '/default-placeholder.jpg' };
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
beforeEach(() => {
  vi.resetAllMocks();
  auth.currentUser = null;
  auth.authStateReady.mockResolvedValue();
  auth.request.mockResolvedValue({});
  window.scrollTo = vi.fn();
  document.title = brand;
  document.head.querySelectorAll('meta[name="description"], link[rel="canonical"], meta[data-route-privacy]').forEach(node => node.remove());
  const meta = document.createElement('meta');
  meta.name = 'description';
  meta.content = 'Encontre seu novo imóvel com a Mônica Consultoria Imobiliária. Explore o catálogo e conte com atendimento próximo em cada etapa.';
  document.head.appendChild(meta);
});
async function visit(path) {
  const router = createSiteRouter(createMemoryHistory());
  await router.push(path);
  const view = render({ template: '<router-view />' }, { global: { plugins: [router] } });
  await router.isReady();
  return { ...view, router };
}

describe('Public and reserved page metadata', () => {
  it.each([
    ['/', brand, '/'],
    ['/catalogo', 'Catálogo de imóveis | ' + brand, '/catalogo'],
    ['/sobre', 'Sobre a consultoria | ' + brand, '/sobre'],
    ['/privacidade', 'Privacidade e cookies | ' + brand, '/privacidade'],
  ])('describes %s with its own title and canonical URL', async (path, title, url) => {
    await visit(path);
    expect(document.title).toBe(title);
    expect(canonical()).toBe(origin + url);
    expect(description()).toBeTruthy();
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });

  it('does not carry filter queries or fragments into the canonical URL', async () => {
    await visit('/catalogo?garagem=false&origem=teste#catalogo');
    expect(canonical()).toBe(origin + '/catalogo');
  });

  it.each([
    [OWNER_ENTRY_PATH, 'Acesso administrativo | ' + brand, false],
    [OWNER_PANEL_PATH, 'Gestão do catálogo | ' + brand, true],
    ['/pagina-inexistente', 'Página não encontrada | ' + brand, false],
  ])('keeps %s without a public canonical and preserves noindex', async (path, title, owner) => {
    if (owner) auth.currentUser = { uid: 'owner' };
    const { router } = await visit('/catalogo');
    await router.push(path);
    expect(document.title).toBe(title);
    expect(canonical()).toBeUndefined();
    expect(document.head.querySelector('meta[data-route-privacy]')?.content).toContain('noindex');
  });

  it('does not change metadata or remove noindex when navigation is refused', async () => {
    const { router } = await visit(OWNER_ENTRY_PATH);
    const title = document.title, text = description();
    router.beforeEach(() => false);
    await router.push('/catalogo');
    expect(router.currentRoute.value.path).toBe(OWNER_ENTRY_PATH);
    expect(document.head.querySelector('meta[data-route-privacy]')?.content).toContain('noindex');
    expect(document.title).toBe(title);
    expect(description()).toBe(text);
    expect(canonical()).toBeUndefined();
  });

  it('updates a single description and canonical repeatedly across public routes', async () => {
    const { router } = await visit('/catalogo');
    const catalogDescription = description();
    await router.push('/sobre');
    expect(description()).not.toBe(catalogDescription);
    await router.push('/privacidade');
    await router.push('/');
    expect(document.title).toBe(brand);
    expect(canonical()).toBe(origin + '/');
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });
});

describe('Published property metadata', () => {
  it('uses the published slug for document-ID aliases without another data request', async () => {
    catalogApi.get.mockResolvedValue({ data: property });
    await visit('/imovel/document-id');
    await screen.findByRole('heading', { name: property.nome });
    expect(document.title).toBe(property.nome + ' | ' + brand);
    expect(description()).toBe('Descrição pública. Detalhes publicados.');
    expect(canonical()).toBe(origin + '/imovel/public-slug');
    expect(catalogApi.get).toHaveBeenCalledTimes(1);
  });

  it('clears the previous property metadata while another property is loading', async () => {
    const next = deferred();
    catalogApi.get.mockResolvedValueOnce({ data: property }).mockReturnValueOnce(next.promise);
    const { router } = await visit('/imovel/first');
    await screen.findByRole('heading', { name: property.nome });
    const previousDescription = description();
    await router.push('/imovel/second');
    await screen.findByRole('status');
    expect(document.title).toBe('Imóvel | ' + brand);
    expect(description()).not.toBe(previousDescription);
    expect(canonical()).toBeUndefined();
    next.resolve({ data: { ...property, id: 'second', nome: 'Segundo imóvel' } });
    await screen.findByRole('heading', { name: 'Segundo imóvel' });
    expect(canonical()).toBe(origin + '/imovel/second');
  });

  it('ignores an old response after the visitor changes the property', async () => {
    const old = deferred(), current = deferred();
    catalogApi.get.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const { router } = await visit('/imovel/first');
    await router.push('/imovel/second');
    current.resolve({ data: { ...property, id: 'second', nome: 'Segundo imóvel' } });
    await screen.findByRole('heading', { name: 'Segundo imóvel' });
    old.resolve({ data: property });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(document.title).toBe('Segundo imóvel | ' + brand);
    expect(canonical()).toBe(origin + '/imovel/second');
  });

  it('does not overwrite the destination metadata when an old property response arrives', async () => {
    const old = deferred();
    catalogApi.get.mockReturnValueOnce(old.promise);
    const { router } = await visit('/imovel/first');
    await router.push('/sobre');
    old.resolve({ data: property });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(document.title).toBe('Sobre a consultoria | ' + brand);
    expect(canonical()).toBe(origin + '/sobre');
  });

  it('writes property copy as text and encodes the canonical path segment', async () => {
    const name = '<img data-injected src=x> "Teste"';
    catalogApi.get.mockResolvedValue({ data: { ...property, id: 'São Paulo & teste', nome: name, descricao: '<meta data-injected> Texto público.' } });
    await visit('/imovel/encoded');
    await screen.findByRole('heading', { name });
    expect(document.title).toBe(name + ' | ' + brand);
    expect(description()).toBe('<meta data-injected> Texto público.');
    expect(canonical()).toBe(origin + '/imovel/' + encodeURIComponent('São Paulo & teste'));
    expect(document.head.querySelector('[data-injected]')).toBeNull();
  });

  it('keeps metadata generic on a transport failure and never declares the valid URL noindex', async () => {
    catalogApi.get.mockRejectedValue(new Error('Temporary failure'));
    await visit('/imovel/first');
    await screen.findByRole('alert');
    expect(document.title).toBe('Imóvel | ' + brand);
    expect(canonical()).toBeUndefined();
    expect(document.head.querySelector('meta[data-route-privacy]')).toBeNull();
  });
});


it('preserves resolved property metadata on duplicate navigation', async () => {
  catalogApi.get.mockResolvedValue({ data: property });
  const { router } = await visit('/imovel/public-slug');
  await screen.findByRole('heading', { name: property.nome });
  await router.push('/imovel/public-slug');
  expect(document.title).toBe(property.nome + ' | ' + brand);
  expect(canonical()).toBe(origin + '/imovel/public-slug');
  expect(catalogApi.get).toHaveBeenCalledTimes(1);
});

it('bounds long metadata without breaking Unicode or altering the visible property name', async () => {
  const name = '名'.repeat(120);
  catalogApi.get.mockResolvedValue({ data: { ...property, nome: name, descricao: '😀 '.repeat(120) } });
  await visit('/imovel/long');
  await screen.findByRole('heading', { name });
  expect(document.title.endsWith(' | ' + brand)).toBe(true);
  expect(Array.from(document.title.split(' | ')[0]).length).toBeLessThanOrEqual(80);
  expect(Array.from(description()).length).toBeLessThanOrEqual(160);
  expect(description()).not.toContain('�');
});


it('preserves resolved property metadata when only the query or fragment changes', async () => {
  catalogApi.get.mockResolvedValue({ data: property });
  const { router } = await visit('/imovel/public-slug');
  await screen.findByRole('heading', { name: property.nome });
  const text = description();
  await router.push('/imovel/public-slug?origem=teste#fotos');
  expect(document.title).toBe(property.nome + ' | ' + brand);
  expect(description()).toBe(text);
  expect(canonical()).toBe(origin + '/imovel/public-slug');
  expect(catalogApi.get).toHaveBeenCalledTimes(1);
});

it('keeps a confirmed missing property out of search until leaving the detail', async () => {
  catalogApi.get.mockRejectedValueOnce(Object.assign(new Error(), { code: 'PROPERTY_NOT_FOUND' }));
  const { router } = await visit('/imovel/removido');
  await screen.findByRole('heading', { name: 'Imóvel não encontrado.' });
  expect(screen.queryByText('Tentar novamente')).toBeNull();
  expect(document.title).toContain('Página não encontrada');
  expect(canonical()).toBeUndefined();
  await router.push('/imovel/removido?origem=teste');
  expect(document.head.querySelector('meta[data-route-privacy]').content).toContain('noindex');
  expect(document.head.querySelector('meta[data-social]')).toBeNull();
  catalogApi.get.mockResolvedValueOnce({ data: property });
  await router.push('/imovel/public-slug');
  await screen.findByRole('heading', { name: property.nome });
  expect(document.head.querySelector('meta[data-route-privacy]')).toBeNull();
  expect(document.head.querySelector('meta[property="og:url"]').content).toBe(canonical());
  await router.push(OWNER_ENTRY_PATH);
  expect(document.head.querySelector('meta[data-social]')).toBeNull();
});

it('recovers a temporary failure with a new cover and no stale tags', async () => {
  const foto = '/catalogo-publico/images/' + 'a'.repeat(64) + '.jpg';
  catalogApi.get.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ data: { ...property, foto } });
  await visit('/imovel/public-slug');
  (await screen.findByRole('button', { name: 'Tentar novamente' })).click();
  await screen.findByRole('heading', { name: property.nome });
  expect(document.head.querySelectorAll('meta[property="og:image"]')).toHaveLength(1);
  expect(document.head.querySelector('meta[property="og:image"]').content).toBe(origin + foto);
});
