import { publicOrigin } from '../../shared/publicUrls.js';
import { routeMetadata, propertyMetadata, socialTags } from '../../shared/pageMetadata.js';

import { devOrigin, devSocialTags, netlifyTags } from '../../shared/netlifyDevMetadata.js';

const dev = import.meta.env.MODE === 'netlify-dev';
const candidateOrigin = import.meta.env.MODE === 'netlify-commercial' && import.meta.env.MCN_CANDIDATE_ORIGIN;
const origin = dev ? devOrigin : candidateOrigin || publicOrigin;
const tags = dev ? devSocialTags : import.meta.env.MODE === 'netlify-commercial'
  ? (...args) => netlifyTags(origin,...args) : socialTags;

function writeMetadata(title, description, path, photo) {
  if (typeof document === 'undefined') return;
  document.title = title;
  const descriptions = [...document.head.querySelectorAll('meta[name="description"]')];
  const meta = descriptions.shift() || document.head.appendChild(document.createElement('meta'));
  meta.name = 'description';
  meta.content = description;
  descriptions.forEach(node => node.remove());

  const links = [...document.head.querySelectorAll('link[rel="canonical"]')];
  if (path) {
    const link = links.shift() || document.head.appendChild(document.createElement('link'));
    link.rel = 'canonical';
    link.href = origin + path;
  }
  links.forEach(node => node.remove());

  document.head.querySelectorAll('meta[data-social]').forEach(node => node.remove());
  for (const [key, value] of Object.entries(tags(title, description, path, photo))) {
    const tag = document.createElement('meta');
    tag.setAttribute('data-social', '');
    tag.setAttribute(key.startsWith('og:') ? 'property' : 'name', key);
    tag.content = value;
    document.head.appendChild(tag);
  }
}

export function applyRouteMetadata(route) {
  writeMetadata(...routeMetadata(route.name));
}

export function applyPropertyMetadata(property) {
  writeMetadata(...propertyMetadata(property));
}

export function setRoutePrivacy(hidden) {
  let robots = document.head.querySelector('meta[data-route-privacy]');
  if (!hidden) return robots?.remove();
  if (!robots) {
    robots = document.createElement('meta');
    robots.name = 'robots';
    robots.setAttribute('data-route-privacy', '');
    document.head.appendChild(robots);
  }
  robots.content = 'noindex, nofollow, noarchive';
}
