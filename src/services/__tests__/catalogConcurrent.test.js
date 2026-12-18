import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios, { CanceledError } from 'axios';
import { catalogApi } from '../catalogApi.js';

vi.mock('axios', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, default: { ...actual.default, get: vi.fn() } };
});

const snapshot = (id = 'published') => ({
  schemaVersion: 1,
  entries: [{
    documentId: 'document-' + id,
    property: { id, quartos: 2, preco: 300000, destaque: true },
    highlightPhoto: '/catalogo-publico/images/cover.jpg',
  }],
});
let requests, ignoreAbort;
beforeEach(() => {
  vi.clearAllMocks();
  requests = [];
  ignoreAbort = false;
  axios.get.mockImplementation((url, { signal } = {}) => new Promise((resolve, reject) => {
    const cleanup = () => signal?.removeEventListener('abort', abort);
    const abort = () => { if (!ignoreAbort) { cleanup(); reject(new CanceledError()); } };
    requests.push({
      url, signal,
      resolve: data => { cleanup(); resolve({ data }); },
      reject: error => { cleanup(); reject(error); },
    });
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
  }));
});
const complete = data => requests.forEach(request => request.resolve(data));
const outcome = promise => promise.then(value => ({ value }), error => ({ error }));

describe('Concurrent public snapshot reads', () => {
  it('downloads once for concurrent catalog, highlight and detail consumers', async () => {
    const list = catalogApi.get('/api/imoveis', { params: { quartos: '2' } });
    const highlights = catalogApi.get('/destaques');
    const detail = catalogApi.get('/api/imoveis/document-published');
    const count = requests.length;
    complete(snapshot());
    const [a, b, c] = await Promise.all([list, highlights, detail]);
    expect(a.data.map(item => item.id)).toEqual(['published']);
    expect(b.data[0].foto).toBe('/catalogo-publico/images/cover.jpg');
    expect(c.data.id).toBe('published');
    expect(count).toBe(1);
    expect(requests[0].url).toBe('/catalogo-publico/catalogo.json');
  });

  it('revalidates on the next completed read and observes a new published version', async () => {
    const first = catalogApi.get('/api/imoveis');
    complete(snapshot('old'));
    expect((await first).data[0].id).toBe('old');
    const next = catalogApi.get('/api/imoveis');
    requests.at(-1).resolve(snapshot('new'));
    expect((await next).data[0].id).toBe('new');
    expect(requests).toHaveLength(2);
  });

  it('releases a failed flight for every consumer and allows a fresh retry', async () => {
    const reads = [outcome(catalogApi.get('/api/imoveis')), outcome(catalogApi.get('/destaques'))];
    const failure = new Error('Temporary network failure');
    const failedCount = requests.length;
    requests.forEach(request => request.reject(failure));
    const results = await Promise.all(reads);
    const retry = catalogApi.get('/api/imoveis');
    requests.at(-1).resolve(snapshot('recovered'));
    expect((await retry).data[0].id).toBe('recovered');
    expect(results.every(result => result.error === failure)).toBe(true);
    expect(failedCount).toBe(1);
    expect(requests).toHaveLength(2);
  });

  it('rejects an invalid shared snapshot and does not retain it for the retry', async () => {
    const reads = [outcome(catalogApi.get('/api/imoveis')), outcome(catalogApi.get('/destaques'))];
    complete('HTML response');
    const results = await Promise.all(reads);
    const retry = catalogApi.get('/api/imoveis');
    requests.at(-1).resolve(snapshot('valid'));
    expect((await retry).data[0].id).toBe('valid');
    expect(results.every(result => result.error?.message === 'Catálogo inválido')).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it('cancels one consumer without interrupting another consumer of the same JSON', async () => {
    const controller = new AbortController();
    const canceled = outcome(catalogApi.get('/api/imoveis', { signal: controller.signal }));
    const remaining = catalogApi.get('/destaques');
    controller.abort();
    const aborted = requests[0].signal.aborted;
    complete(snapshot());
    const [first, second] = await Promise.all([canceled, remaining]);
    expect(first.error).toMatchObject({ code: 'ERR_CANCELED', name: 'CanceledError' });
    expect(axios.isCancel(first.error)).toBe(true);
    expect(second.data[0].id).toBe('published');
    expect(aborted).toBe(false);
    expect(requests).toHaveLength(1);
  });

  it('stops the transport after the last consumer cancels and starts a fresh flight', async () => {
    const a = new AbortController(), b = new AbortController();
    const first = outcome(catalogApi.get('/api/imoveis', { signal: a.signal }));
    const second = outcome(catalogApi.get('/destaques', { signal: b.signal }));
    a.abort();
    b.abort();
    const canceled = await Promise.all([first, second]);
    const stopped = requests.every(request => request.signal.aborted);
    const fresh = catalogApi.get('/api/imoveis');
    requests.at(-1).resolve(snapshot('fresh'));
    expect((await fresh).data[0].id).toBe('fresh');
    expect(canceled.every(result => result.error?.code === 'ERR_CANCELED')).toBe(true);
    expect(stopped).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it('does not start or join a download for a consumer that was already canceled', async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await outcome(catalogApi.get('/api/imoveis', { signal: controller.signal }));
    expect(result.error?.code).toBe('ERR_CANCELED');
    expect(requests).toHaveLength(0);
  });

  it('does not let an abandoned late response discard the newer active flight', async () => {
    ignoreAbort = true;
    const controller = new AbortController();
    const old = outcome(catalogApi.get('/api/imoveis', { signal: controller.signal }));
    controller.abort();
    const current = catalogApi.get('/api/imoveis');
    requests[0].resolve(snapshot('obsolete'));
    // Let the abandoned transport settle while the current transport remains pending.
    await new Promise(resolve => setTimeout(resolve, 0));
    const concurrent = catalogApi.get('/destaques');
    requests.slice(1).forEach(request => request.resolve(snapshot('current')));
    const [a, b, c] = await Promise.all([old, current, concurrent]);
    expect(a.error?.code).toBe('ERR_CANCELED');
    expect(b.data[0].id).toBe('current');
    expect(c.data[0].id).toBe('current');
    expect(requests).toHaveLength(2);
  });

  it('ignores an old consumer cancellation after success while a new read is pending', async () => {
    const controller = new AbortController();
    const old = catalogApi.get('/api/imoveis', { signal: controller.signal });
    complete(snapshot('old'));
    await old;
    const current = catalogApi.get('/api/imoveis');
    controller.abort();
    const interrupted = requests.at(-1).signal?.aborted ?? false;
    requests.at(-1).resolve(snapshot('current'));
    expect((await current).data[0].id).toBe('current');
    expect(interrupted).toBe(false);
    expect(requests).toHaveLength(2);
  });
});
