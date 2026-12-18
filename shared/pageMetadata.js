import { publicOrigin as origin, propertyPath } from './publicUrls.js';

const brand = 'MCN Consultoria Imobiliária';
const homeDescription = 'Encontre seu novo imóvel com a Mônica Consultoria Imobiliária. Explore o catálogo e conte com atendimento próximo em cada etapa.';
const pages = new Map([
  ['Home', [brand, homeDescription, '/']],
  ['Catalogo', ['Catálogo de imóveis | ' + brand, 'Explore o catálogo de imóveis da MCN Consultoria Imobiliária e compare opções para encontrar seu próximo endereço.', '/catalogo']],
  ['Sobre', ['Sobre a consultoria | ' + brand, 'Conheça a Mônica Nogueira e a consultoria imobiliária, com atendimento próximo em cada etapa da escolha do seu imóvel.', '/sobre']],
  ['Privacidade', ['Privacidade e cookies | ' + brand, 'Saiba como a MCN Consultoria Imobiliária trata dados no site e no atendimento iniciado por você.', '/privacidade']],
  ['Login', ['Acesso administrativo | ' + brand, 'Área de acesso à administração do catálogo.', null]],
  ['Admin', ['Gestão do catálogo | ' + brand, 'Área restrita de administração do catálogo.', null]],
  ['NotFound', ['Página não encontrada | ' + brand, 'A página solicitada não foi encontrada. Consulte o catálogo de imóveis.', null]],
  ['ImovelDetalhes', ['Imóvel | ' + brand, 'Conheça os detalhes do imóvel e converse com a Mônica para mais informações.', null]],
]);

function publicText(value, limit) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\\r\\n|\\n|\\r/g, ' ').replace(/\s+/g, ' ').trim();
  const characters = Array.from(text);
  return characters.length > limit ? characters.slice(0, limit - 1).join('') + '…' : text;
}

export function routeMetadata(name) {
  return pages.get(name) || [brand, homeDescription, null];
}

// Only call after the already-requested public property has loaded.
export function propertyMetadata(property) {
  const name = publicText(property?.nome, 80) || 'Imóvel';
  const description = publicText(property?.descricao, 160) || 'Conheça este imóvel e fale com a Mônica para mais informações.';
  return [name + ' | ' + brand, description, propertyPath(property?.id), property?.foto];
}

export function socialTags(title, description, path, photo) {
  if (!path) return {};
  const valid = typeof photo === 'string' && /^\/catalogo-publico\/images\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(photo);
  return {
    'og:type': 'website',
    'og:locale': 'pt_BR',
    'og:site_name': brand,
    'og:title': title,
    'og:description': description,
    'og:url': origin + path,
    'og:image': origin + (valid ? photo : '/default-placeholder.jpg'),
    'twitter:card': 'summary_large_image',
  };
}
