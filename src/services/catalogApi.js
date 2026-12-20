import { propertyFlag } from '../../shared/propertyFlags.js';
import axios, { CanceledError } from 'axios';
import { readFilters, matchesFilters } from '../../shared/catalogFilters.js';

// Share only an in-flight read; every later read still revalidates the public JSON.
let snapshotInFlight = null;
function readSnapshot(signal) {
  if (signal?.aborted) return Promise.reject(new CanceledError());
  if (!snapshotInFlight) {
    const controller = new AbortController();
    const flight = { controller, readers: 0 };
    flight.promise = axios.get('/catalogo-publico/catalogo.json', { signal: controller.signal, timeout: 15000 })
      .then(({ data }) => {
        if (data?.schemaVersion !== 1 || !Array.isArray(data.entries)) throw new Error('Catálogo inválido');
        return data;
      })
      .finally(() => { if (snapshotInFlight === flight) snapshotInFlight = null; });
    snapshotInFlight = flight;
  }
  const flight = snapshotInFlight;
  flight.readers++;
  return new Promise((resolve, reject) => {
    let settled = false;
    function finish(callback, value) {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', cancel);
      flight.readers--;
      callback(value);
    }
    function cancel() {
      if (settled) return;
      finish(reject, new CanceledError());
      if (flight.readers === 0) {
        if (snapshotInFlight === flight) snapshotInFlight = null;
        flight.controller.abort();
      }
    }
    signal?.addEventListener('abort', cancel, { once: true });
    flight.promise.then(data => finish(resolve, data), error => finish(reject, error));
    if (signal?.aborted) cancel();
  });
}

// All visitor reads use a static CDN object; filters never call the database/API.
export const catalogApi = {
  async get(path,{params={},signal}={}) {
    const snapshot = await readSnapshot(signal);
    let data;
    if(path==='/destaques') {
      data=snapshot.entries.filter(entry=>propertyFlag(entry.property.destaque) && entry.highlightPhoto)
        .sort((a,b)=>Number(a.property.destaqueOrdem||0)-Number(b.property.destaqueOrdem||0))
        .map(entry=>({...entry.property,foto:entry.highlightPhoto}));
    } else if(path.startsWith('/api/imoveis/')) {
      const id=decodeURIComponent(path.slice('/api/imoveis/'.length));
      data=snapshot.entries.find(entry=>entry.documentId===id || entry.property.id===id)?.property;
      if(!data) throw Object.assign(new Error('Imóvel não encontrado'), { code: 'PROPERTY_NOT_FOUND' });
    } else {
      const filters=readFilters(params);
      data=snapshot.entries.map(({property}) => {
        if (!['netlify-dev','netlify-commercial'].includes(import.meta.env.MODE)) return property
        return {...property, foto: property.foto?.replace('/full.webp', '/card.webp')}
      }).filter(property=>matchesFilters(property,filters));
    }
    return {data};
  },
};
