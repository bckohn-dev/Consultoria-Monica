import { it, expect } from 'vitest';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pageHtml, socialPages } from '../../scripts/socialPages.mjs';
import { propertyMetadata, routeMetadata } from '../../shared/pageMetadata.js';

const template = readFileSync('index.html', 'utf8');
const parse = html => new DOMParser().parseFromString(html, 'text/html');
const origin = 'https://mcnimobiliaria.com.br';
const foto = '/catalogo-publico/images/' + 'b'.repeat(64) + '.webp';

it('embeds escaped public text, canonical and CDN cover before JavaScript', () => {
  const nome = 'Casa </title><script data-injected> & $&';
  const descricao = 'Luz "natural" <meta data-injected>';
  const doc = parse(pageHtml(template, propertyMetadata({ id: 'casa', nome, descricao, foto }), true));
  expect(doc.title).toContain(nome);
  expect(doc.querySelector('[data-injected]')).toBeNull();
  expect(doc.querySelector('meta[property="og:description"]').content).toBe(descricao);
  expect(doc.querySelector('meta[property="og:image"]').content).toBe(origin + foto);
  expect(doc.querySelector('meta[property="og:url"]').content).toBe(origin + '/imovel/casa');
  expect(doc.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  expect(doc.querySelector('meta[name="robots"]')).toBeNull();
});

it.each(['https://external.invalid/image', foto + '?token=secret', '../image', null])('rejects a non-CDN photo %s', photo => {
  const doc = parse(pageHtml(template, propertyMetadata({ id: 'casa', foto: photo }), true));
  expect(doc.querySelector('meta[property="og:image"]').content).toBe(origin + '/default-placeholder.jpg');
});

it.each(['Login', 'NotFound'])('omits social tags and canonical on %s', name => {
  const doc = parse(pageHtml(template, routeMetadata(name), true));
  expect(doc.querySelector('[data-social], link[rel="canonical"]')).toBeNull();
  expect(doc.querySelector('[data-route-privacy]').content).toContain('noindex');
});

it('generates legacy links with the public canonical and follows first match', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcn-html-'));
  try {
    mkdirSync(join(dir, 'catalogo-publico'));
    writeFileSync(join(dir, 'index.html'), template);
    writeFileSync(join(dir, 'catalogo-publico/catalogo.json'), JSON.stringify({ schemaVersion: 1, entries: [
      { documentId: 'legacy', property: { id: 'public', nome: 'Casa', foto } },
      { documentId: 'other', property: { id: 'legacy', nome: 'Outro' } },
    ] }));
    await socialPages('preview').writeBundle({ dir });
    const doc = parse(readFileSync(join(dir, 'pages/imovel-legacy.html'), 'utf8'));
    expect(doc.title).toContain('Casa');
    expect(doc.querySelector('link[rel="canonical"]').href).toBe(origin + '/imovel/public');
    expect(doc.querySelector('meta[name="robots"]').content).toContain('noindex');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('checks detail files before returning the dedicated 404 page', () => {
  const { routes } = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const detail = routes.find(r => r.dest === '/pages/imovel-$1.html');
  expect(detail.check).toBe(true);
  expect('/imovel/casa/'.replace(new RegExp('^' + detail.src), detail.dest)).toBe('/pages/imovel-casa.html');
  expect(routes.at(-1)).toMatchObject({ status: 404, dest: '/404.html' });
});
