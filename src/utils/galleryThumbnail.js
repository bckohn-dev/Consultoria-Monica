export function galleryThumbnail(src) {
  // Only a public Netlify media path has a separate preview variant.
  return typeof src === 'string'
    ? src.replace(/^(\/media\/[0-9a-f]{64}\/)(?:card|full)\.webp$/, '$1mini.webp')
    : src
}
