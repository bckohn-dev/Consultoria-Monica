import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import { catalogApi } from '../../src/services/catalogApi.js';
import list from '../../api/imoveis.js';
import legacy from '../../api/index.js';
import detail from '../../api/imoveis/[id].js';
const mocks = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock('axios');
vi.mock('../../api/_staticCatalog.js', () => ({ readPublicCatalog: mocks.read }));
vi.mock('../../api/_firebaseAdmin.js', () => { throw new Error('Public contract touched Firebase'); });
const properties = [
  { id:'zero', preco:0, quartos:0 },
  { id:'lower', preco:'100', quartos:'2' },
  { id:'upper', preco:200, quartos:3 },
  { id:'larger', preco:300, quartos:4 },
  ...[undefined,null,'','   ',false,[],{}].map((preco,index) => ({id:'unknown-'+index,preco,quartos:null})),
];
const entries = properties.map(property => ({documentId:'doc-'+property.id,property}));
const response = () => ({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn(),end:vi.fn()});
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('PUBLIC_CATALOG_ENABLED','true');
  mocks.read.mockResolvedValue(entries);
  axios.get.mockResolvedValue({data:{schemaVersion:1,entries}});
});
afterEach(() => vi.unstubAllEnvs());

describe('Published data contracts across CDN and compatibility APIs', () => {
  it.each([
    [{precoMin:'100',precoMax:'200'}, ['lower','upper']],
    [{precoMax:'0'}, ['zero']],
    [{precoMin:'0',precoMax:'200'}, ['zero','lower','upper']],
    [{quartos:'3'}, ['upper','larger']],
    [{quartos:'0'}, ['zero']],
  ])('preserves bounds, zero and unknown values for %j', async (params, expected) => {
    const browser = await catalogApi.get('/api/imoveis',{params});
    const server = response();await list({method:'GET',query:params},server);
    expect(browser.data.map(item=>item.id)).toEqual(expected);
    expect(server.json.mock.calls[0][0].map(item=>item.id)).toEqual(expected);
    expect(server.status).toHaveBeenCalledWith(200);
    expect(axios.get.mock.calls.every(([url])=>url==='/catalogo-publico/catalogo.json')).toBe(true);
  });
  it('keeps unknown values available when no numeric filter is requested', async () => {
    const browser=await catalogApi.get('/api/imoveis');
    const server=response();await list({method:'GET',query:{}},server);
    expect(browser.data).toEqual(properties);
    expect(server.json).toHaveBeenCalledWith(properties);
  });
  it('preserves the exact room count of the legacy search', async () => {
    const server=response();await legacy({method:'GET',query:{quartos:'3'}},server);
    expect(server.json.mock.calls[0][0].map(item=>item.id)).toEqual(['upper']);
  });
  it.each(['upper','doc-upper'])('keeps public ID and internal alias working: %s', async id => {
    expect((await catalogApi.get('/api/imoveis/'+id)).data.id).toBe('upper');
    const server=response();await detail({method:'GET',url:'/api/imoveis/'+id,query:{}},server);
    expect(server.json).toHaveBeenCalledWith(properties[2]);
  });
  it('applies inclusive prices to the legacy API too', async () => {
    const server=response();await legacy({method:'GET',query:{precoMin:'100',precoMax:'200'}},server);
    expect(server.json.mock.calls[0][0].map(item=>item.id)).toEqual(['lower','upper']);
  });
});
