// The commercial Netlify adapter injects its own collection and archive.
const commercialNetlify = typeof MCN_NETLIFY_SITE !== 'undefined' && !!MCN_NETLIFY_SITE;
export const dataEnvironment = () => process.env.VERCEL_ENV === 'production' ? 'production' : process.env.VERCEL_ENV === 'preview' ? 'preview' : 'development';
// Kept for the existing API/UI contract: true means a non-production sandbox.
export const isPreview = () => !commercialNetlify && dataEnvironment() !== 'production';
export const propertyCollectionName = () => ({production:'imoveis',preview:'imoveis_preview',development:'imoveis_dev'})[dataEnvironment()];
export const propertyCollection = db => db.collection(propertyCollectionName());
export const archiveCollectionName = () => propertyCollectionName() + '_lixeira';
export const imagePrefix = () => ({production:'imoveis/',preview:'imoveis-preview/',development:'imoveis-dev/'})[dataEnvironment()];
