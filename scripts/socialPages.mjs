import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { propertyMetadata, routeMetadata, socialTags } from '../shared/pageMetadata.js';
import { publicOrigin } from '../shared/publicUrls.js';

function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function pageHtml(template, metadata, production, origin = publicOrigin, tags = socialTags) {
  const [title, description, path] = metadata;
  const head = ['<title>' + escape(title) + '</title>',
    '<meta name="description" content="' + escape(description) + '">'];
  if (!production || !path) {
    const marker = production ? ' data-route-privacy' : '';
    head.push('<meta name="robots"' + marker + ' content="noindex, nofollow, noarchive">');
  }
  if (path) {
    head.push('<link rel="canonical" href="' + escape(origin + path) + '">');
    for (const [key, value] of Object.entries(tags(...metadata))) {
      const attr = key.startsWith('og:') ? 'property' : 'name';
      head.push('<meta data-social ' + attr + '="' + key + '" content="' + escape(value) + '">');
    }
  }
  if (!template.includes('<title>') || !template.includes('<meta name="description"')) {
    throw new Error('Missing HTML metadata template');
  }
  return template.replace(/<meta name="description"[^>]*>/, '')
    .replace(/<title>[^<]*<\/title>/, () => head.join('\n    '));
}

export function socialPages(environment) {
  return {
    name: 'mcn-static-social-pages',
    apply: 'build',
    async writeBundle({ dir }) {
      const template = await readFile(join(dir, 'index.html'), 'utf8');
      const snapshot = JSON.parse(await readFile(join(dir, 'catalogo-publico/catalogo.json'), 'utf8'));
      if (snapshot.schemaVersion !== 1 || !Array.isArray(snapshot.entries)) {
        throw new Error('Invalid public catalog for sharing');
      }
      const production = environment === 'production';
      const save = (file, metadata) => writeFile(join(dir, file), pageHtml(template, metadata, production));
      await mkdir(join(dir, 'pages'), { recursive: true });
      for (const [file, name] of Object.entries({
        'index.html': 'Home', 'pages/catalogo.html': 'Catalogo', 'pages/sobre.html': 'Sobre',
        'pages/privacidade.html': 'Privacidade', 'pages/reservado.html': 'Login', '404.html': 'NotFound',
      })) await save(file, routeMetadata(name));

      // Same first-match semantics as catalogApi, including shared legacy document links.
      const seen = new Set();
      for (const { property, documentId } of snapshot.entries) {
        for (const id of [property.id, documentId]) {
          if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(id) || seen.has(id)) continue;
          seen.add(id);
          await save('pages/imovel-' + id + '.html', propertyMetadata(property));
        }
      }
    },
  };
}
