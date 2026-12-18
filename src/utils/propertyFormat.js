import { propertyNumber } from '../../shared/propertyNumbers.js';

export function formatPropertyPrice(value) {
  const price = propertyNumber(value);
  return price === null ? 'Sob consulta' : price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Preserve the legacy single area if the current range is incomplete/unknown.
export function formatPropertyArea(property) {
  const min = propertyNumber(property.areaMin);
  const max = propertyNumber(property.areaMax);
  if (min !== null && max !== null) return min === max ? `${min} m²` : `${min} a ${max} m²`;
  const area = propertyNumber(property.area);
  return area === null ? null : `${area} m²`;
}
