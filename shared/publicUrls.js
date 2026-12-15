export const publicOrigin = 'https://mcnimobiliaria.com.br';

export function propertyPath(id) {
  if (typeof id !== 'string' || !id.trim() || id === '.' || id === '..') return null;
  try {
    return '/imovel/' + encodeURIComponent(id);
  } catch {
    return null; // Invalid Unicode cannot form a canonical URL.
  }
}
