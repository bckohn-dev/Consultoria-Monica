import { expect, it, vi } from 'vitest';
import { catalogSitemap, sitemapPlugin } from '../../scripts/catalogSitemap.mjs';

const entry = (id, documentId = 'internal') => ({ documentId, property: { id, nome: 'Confidencial' } });
function locations(...entries) {
  const xml = catalogSitemap({ schemaVersion: 1, entries });
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  expect(doc.documentElement.localName).toBe('urlset');
  expect(xml).not.toMatch(/internal|Confidencial|gestao-monica/);
  return [...doc.querySelectorAll('loc')].map(node => node.textContent);
}

it('lists only public pages when the approved catalog is empty', () => {
  expect(locations()).toEqual(['/', '/catalogo', '/sobre', '/privacidade']
    .map(path => 'https://mcnimobiliaria.com.br' + path));
});

it('encodes public slugs once and drops removed listings on regeneration', () => {
  const item = entry('São & <novo>?#');
  expect(locations(item, item).slice(4)).toEqual([
    'https://mcnimobiliaria.com.br/imovel/S%C3%A3o%20%26%20%3Cnovo%3E%3F%23',
  ]);
  expect(locations(entry('outro')).slice(4)).toEqual(['https://mcnimobiliaria.com.br/imovel/outro']);
});

it('omits invalid paths and slugs shadowed by earlier document IDs', () => {
  expect(locations(entry('casa', 'alias'), entry('alias'), entry('casa'),
    ...['.', '..', ' ', null, 'a/b', 'a\\b', '\ud800', 'x'.repeat(2048)].map(id => entry(id)))
    .slice(4)).toEqual(['https://mcnimobiliaria.com.br/imovel/casa']);
});

it('rejects unknown catalog formats', () => {
  expect(() => catalogSitemap({ entries: [] })).toThrow(/Invalid public catalog/);
});

it.each(['preview', 'development', undefined])('omits the sitemap outside production (%s)', async env => {
  const emitFile = vi.fn();
  await sitemapPlugin(env).generateBundle.call({ emitFile });
  expect(emitFile).toHaveBeenCalledExactlyOnceWith({
    type: 'asset', fileName: 'robots.txt', source: 'User-agent: *\nDisallow: /\n',
  });
});
