import { limitAdminWrites } from './_adminRateLimit.js';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './_firebaseAdmin.js';
import { requireAdmin } from './_adminAccess.js';
import { isPreview } from './_properties.js';
import { documentId, imageInput } from './_propertyValidation.js';

// Adapters are bound by the server entry point, never by a request parameter.
export async function handleAdmin(req, res, services) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET','POST','PATCH','DELETE'].includes(req.method)) {
    res.setHeader('Allow','GET, POST, PATCH, DELETE');
    return res.status(405).json({ error: 'Método não permitido.' });
  }
  try {
    const user = await requireAdmin(req);
    const collection = services.collection(db);
    const action = req.query?.action;
    const uploadsEnabled = services.uploadsEnabled();
    if (action === 'thumbnail' && services.thumbnail && req.method === 'GET') {
      return await services.thumbnail(req.query.id, res);
    }
    if (req.method === 'GET') {
      if (action === 'session') return res.status(200).json({ email: user.email, preview: isPreview(), uploadsEnabled, publishEnabled: Boolean(services.publishHook()) });
      const snapshot = await collection.get();
      return res.status(200).json({ preview: isPreview(), uploadsEnabled, publishEnabled: Boolean(services.publishHook()), imoveis: snapshot.docs.map(doc => ({ ...doc.data(), docId: doc.id })) });
    }
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { throw Object.assign(new Error('Dados inválidos.'),{status:400}); } }
    if (action === 'seed' && (!isPreview() || !services.seed)) return res.status(403).json({error:'Disponível apenas no ambiente de teste.'});
    await limitAdminWrites(db, user.uid);
    if (req.method === 'POST' && action === 'publish') return res.status(202).json(await services.publishCatalog(db));
    if (req.method === 'POST' && action === 'seed') {
      return await services.seed(collection, res);
    }
    if (req.method === 'POST' && action === 'upload') {
      if (!uploadsEnabled) return res.status(503).json({ error: 'O envio de novas fotos está indisponível neste ambiente de teste. Use a capa padrão.' });
      const { bytes, type } = imageInput(body);
      return await services.upload(bytes, type, res);
    }
    if (req.method === 'POST') {
      const id = documentId(body?.id);
      const data = await services.validate(body);
      await collection.doc(id).create({ ...data, id, updatedAt: FieldValue.serverTimestamp() });
      return res.status(201).json({ id, changes: { ...data, id } });
    }
    const id = documentId(req.query?.id);
    const reference = collection.doc(id);
    if (req.method === 'PATCH') {
      const data = await services.validate(body);
      // Preserve existing IDs and fields not managed by this form.
      await reference.update({ ...data, updatedAt: FieldValue.serverTimestamp() });
      return res.status(200).json({ ok: true, id, changes: data });
    }
    // Delete only existing records; keep Storage files for recovery and shared images.
    await db.runTransaction(async transaction => {
      const doc = await transaction.get(reference);
      if (!doc.exists) throw Object.assign(new Error('Imóvel não encontrado.'),{status:404});
      const archive = db.collection(services.archiveName()).doc();
      transaction.set(archive, { originalId: doc.id, data: doc.data(), deletedAt: FieldValue.serverTimestamp(), deletedBy: user.uid });
      transaction.delete(reference);
    });
    return res.status(200).json({ ok: true, deletedId: id });
  } catch (error) {
    if (error.code === 6 || error.code === 'already-exists') return res.status(409).json({error:'Este identificador já existe. Escolha outro.'});
    if (error.code === 5 || error.code === 'not-found') return res.status(404).json({error:'Imóvel não encontrado.'});
    const status = error.status || 500;
    if (status === 429) res.setHeader('Retry-After',String(error.retryAfter || 60));
    if (status === 500) console.error('Falha na API administrativa:', error.code || 'internal');
    return res.status(status).json({ error: status === 500 ? 'Não foi possível concluir. Tente novamente.' : error.message });
  }
}
