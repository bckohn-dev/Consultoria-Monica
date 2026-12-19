import { publishHook, publishCatalog } from './_publishCatalog.js';
import { randomUUID } from 'node:crypto';
import { db, storage } from './_firebaseAdmin.js';
import { propertyCollection, isPreview, archiveCollectionName, imagePrefix } from './_properties.js';
import { propertyInput, documentId } from './_propertyValidation.js';
import seedSnapshot from '../fixtures/catalogo-dev.json' with { type: 'json' };
import { publicProperty } from './_publicProperty.js';

import { handleAdmin } from './_adminHandler.js';

function uploadBucket() {
  const enabled = process.env.FIREBASE_STORAGE_ENABLED;
  if (enabled !== 'true' && (isPreview() || enabled !== undefined)) return null;
  const name = process.env.FIREBASE_STORAGE_BUCKET;
  const allowed = isPreview() ? ['catalogo-imoveis-dev.firebasestorage.app']
    : ['catalogo-imoveis.firebasestorage.app', 'catalogo-imoveis.appspot.com'];
  return allowed.includes(name) ? name : null;
}

async function seed(collection, res) {
  if (!isPreview()) return res.status(403).json({ error: 'Disponível apenas no ambiente de teste.' });
  const existing = await collection.limit(1).get();
  if (!existing.empty) return res.status(409).json({ error: 'O catálogo de teste já foi preparado.' });
  const source = process.env.CATALOG_SEED_SNAPSHOT === 'true'
    ? seedSnapshot.map(data => ({ id: documentId(data.id), data: () => data }))
    : (await db.collection('imoveis').get()).docs;
  if (source.length > 450) return res.status(400).json({ error: 'A cópia requer preparação manual para este volume.' });
  const batch = db.batch();
  source.forEach(doc => batch.create(collection.doc(doc.id), publicProperty(doc.data(), doc.id)));
  await batch.commit();
  return res.status(200).json({ copied: source.length });
}

async function upload(bytes, type, res) {
  const bucketName = uploadBucket();
  const ext = { 'image/jpeg':'jpg','image/png':'png','image/webp':'webp' }[type];
  const bucket = storage.bucket(bucketName);
  const path = imagePrefix() + randomUUID() + '.' + ext;
  const token = randomUUID();
  await bucket.file(path).save(bytes, { resumable: false, metadata: { contentType: type, cacheControl: 'public, max-age=31536000, immutable', metadata: { firebaseStorageDownloadTokens: token } } });
  return res.status(201).json({ url: 'https://firebasestorage.googleapis.com/v0/b/' + bucket.name + '/o/' + encodeURIComponent(path) + '?alt=media&token=' + token });
}

const services = {
  collection: propertyCollection, archiveName: archiveCollectionName,
  uploadsEnabled: () => Boolean(uploadBucket()), validate: propertyInput,
  publishHook, publishCatalog, seed, upload,
};

export default function handler(req, res) {
  return handleAdmin(req, res, services);
}
