import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { propertyPath, publicOrigin } from '../shared/publicUrls.js';

export function catalogSitemap(snapshot) {
  if (snapshot?.schemaVersion !== 1 || !Array.isArray(snapshot.entries)) {
    throw new Error('Invalid public catalog for sitemap');
  }
  const paths = new Set(['/', '/catalogo', '/sobre', '/privacidade']);
  for (const entry of snapshot.entries) {
    const id = entry.property.id;
    const path = propertyPath(id);
    if (!path || /[/\\]/.test(id) || (publicOrigin + path).length >= 2048) continue;
    // The public reader resolves the first matching document ID or slug.
    const match = snapshot.entries.find(item => item.documentId === id || item.property.id === id);
    if (match === entry) paths.add(path);
  }
  const urls = [...paths].map(path => '  <url><loc>' + publicOrigin + path + '</loc></url>');
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n');
}

export function sitemapPlugin(environment) {
  let directory;
  return {
    name: 'mcn-catalog-sitemap',
    apply: 'build',
    configResolved(config) { directory = config.publicDir; },
    async generateBundle() {
      const production = environment === 'production';
      if (production) {
        const data = await readFile(join(directory, 'catalogo-publico', 'catalogo.json'), 'utf8');
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: catalogSitemap(JSON.parse(data)) });
      }
      const source = production
        ? 'User-agent: *\nAllow: /\nSitemap: ' + publicOrigin + '/sitemap.xml\n'
        : 'User-agent: *\nDisallow: /\n';
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source });
    },
  };
}
