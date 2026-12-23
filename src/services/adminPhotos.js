import { ref } from 'vue'

export function useAdminPhotos(adminRequest, netlifyDev) {
  const fallback = '/default-placeholder.jpg'
  const cache = ref(new Map())
  const pending = new Set()

  function remember({url, thumbnail}) {
    if (netlifyDev && thumbnail) cache.value.set(url, 'data:image/webp;base64,' + thumbnail)
  }

  function thumbnail(url) {
    if (!netlifyDev) return url || fallback
    const id = /^\/media\/([a-f0-9]{64})\/full\.webp$/.exec(url)?.[1]
    if (!id) return fallback
    if (!cache.value.has(url) && !pending.has(url)) {
      pending.add(url)
      adminRequest('get', { params: {action:'thumbnail', id} })
        .then(data => remember({url, thumbnail:data.thumbnail}))
        .catch(() => cache.value.set(url, fallback))
        .finally(() => pending.delete(url))
    }
    return cache.value.get(url) || fallback
  }
  return { thumbnail, remember }
}
