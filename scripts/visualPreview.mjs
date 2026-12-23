export function visualPreview(env) {
  if (env.VERCEL_ENV !== 'preview' ||
      !['feature/netlify-dev-photos','feature/netlify-commercial-config','feature/netlify-spark','fix/catalog-back-navigation'].includes(env.VERCEL_GIT_COMMIT_REF)) return false
  if (env.FIREBASE_ADMIN_PRIVATE_KEY || env.FIREBASE_ADMIN_CLIENT_EMAIL ||
      env.FIREBASE_ADMIN_PROJECT_ID || env.CATALOG_PUBLISH_HOOK)
    throw new Error('This visual preview must have no Firebase Admin credentials or publish hook')
  return true
}

export function visualPreviewPlugin() {
  return {
    name: 'isolated-visual-preview',
    enforce: 'pre',
    load(id) {
      if (id.replaceAll('\\','/').endsWith('/src/services/adminApi.js')) {
        return `export const adminAuth = { authStateReady: async () => {}, currentUser: null }
                export const adminRequest = async () => { throw Error('Preview sem painel') }`
      }
      if (/\/views\/(AdminPage|LoginPage)\.vue$/.test(id.replaceAll('\\','/'))) {
        return '<template><main><h1>Prévia visual</h1><p>O painel está desativado nesta prévia.</p></main></template>'
      }
    },
    transformIndexHtml() {
      return [{tag:'aside', children:'Prévia visual com dados fictícios', injectTo:'body-prepend'}]
    },
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'chunk' && Object.keys(file.modules).some(id => /\/src\/firebase\.js$/.test(id)))
          this.error('Firebase client included in visual preview')
      }
    }
  }
}
