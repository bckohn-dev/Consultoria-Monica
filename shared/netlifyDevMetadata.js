import {socialTags} from './pageMetadata.js'

export const devOrigin = 'https://mcn-painel-dev-24bck.netlify.app'

export const devSocialTags = (...args) => netlifyTags(devOrigin,...args)

export function netlifyTags(origin, title, description, path, photo) {
  if (!path) return {}
  const valid = typeof photo === 'string' && /^\/media\/[a-f0-9]{64}\/full\.webp$/.test(photo)
  const image = origin + (valid ? photo : '/default-placeholder.jpg')
  const alt = valid ? title.split(' | ')[0] : 'MCN Consultoria Imobiliária'
  return {
    ...socialTags(title,description,path),
    'og:url': origin + path,
    'og:image': image,
    'og:image:type': valid ? 'image/webp' : 'image/jpeg',
    'og:image:alt': alt,
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': alt,
  }
}
