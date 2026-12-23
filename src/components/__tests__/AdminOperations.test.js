import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/vue'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
const mocks = vi.hoisted(() => ({ request: vi.fn(), signOut: vi.fn(), prepareImage: vi.fn() }))
vi.mock('../../services/adminApi', () => ({ adminAuth: { currentUser: { email: 'owner@example.com' } }, adminRequest: mocks.request, prepareImage: mocks.prepareImage }))
vi.mock('firebase/auth', () => ({ signOut: mocks.signOut }))
import Admin from '../../views/AdminPage.vue'
import { OWNER_ENTRY_PATH, OWNER_PANEL_PATH } from '../../config/adminRoutes.js'
const property = { docId:'original-doc', id:'public-id', nome:'Imóvel sintético', preco:100, quartos:2, areaMin:30, areaMax:40, descricao:'Dados de teste', marca:'', foto:'/default-placeholder.jpg', fotos:[] }
const catalog = () => ({ preview:true, uploadsEnabled:true, publishEnabled:true, imoveis:[{...property}] })
let unexpectedErrors
function deferred() {
 let resolve, reject
 const promise = new Promise((yes,no) => { resolve=yes;reject=no })
 return { promise, resolve, reject }
}
const writes = () => mocks.request.mock.calls.filter(([method]) => method && method !== 'get')
async function setup() {
 const router=createRouter({history:createMemoryHistory(),routes:[
  {path:OWNER_PANEL_PATH,component:Admin},
  {path:'/catalogo',component:{template:'<div>Catálogo público de teste</div>'}},
  {path:OWNER_ENTRY_PATH,component:{template:'<div>Entrada de teste</div>'}},
 ]})
 await router.push(OWNER_PANEL_PATH)
 const view=render({template:'<router-view />'},{global:{plugins:[router],config:{errorHandler:error=>unexpectedErrors.push(error.message)}}})
 return {...view,router}
}
async function edit() { await fireEvent.click(await screen.findByRole('button',{name:'Editar '+property.nome})) }
async function startPublication(pending) {
 await setup();await edit()
 mocks.request.mockImplementation((method,options)=>options?.params?.action==='publish' ? pending.promise : Promise.resolve(catalog()))
 await fireEvent.click(screen.getByRole('button',{name:'Publicar catálogo'}))
 await waitFor(()=>expect(writes()).toHaveLength(1))
}
beforeEach(()=>{
 vi.resetAllMocks();unexpectedErrors=[]
 mocks.request.mockImplementation(async(method,options)=>method && method!=='get' ? options?.params?.action==='upload' ? {url:'https://storage.googleapis.com/test/synthetic.jpg'} : {ok:true} : catalog())
 mocks.signOut.mockResolvedValue()
 mocks.prepareImage.mockResolvedValue({type:'image/jpeg',data:'/9j/2w=='})
})
afterEach(()=>{cleanup();vi.restoreAllMocks();expect(unexpectedErrors).toEqual([])})

describe('Pending manual publication',()=>{
 it('locks the editor, list mutations and sign-out until the publication request finishes',async()=>{
  const pending=deferred();await startPublication(pending)
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(true)
  for(const name of ['Novo imóvel','Editar '+property.nome,'Excluir '+property.nome,/^Sair/]) expect(screen.getByRole('button',{name}).disabled).toBe(true)
  pending.resolve({requested:true});await screen.findByText(/Publicação solicitada/)
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(false)
  expect(screen.getByRole('button',{name:'Editar '+property.nome}).disabled).toBe(false)
 });
 it('rejects a queued form submission while publishing',async()=>{
  const pending=deferred();await startPublication(pending)
  await fireEvent.submit(screen.getByRole('button',{name:'Salvar imóvel'}).closest('form'))
  expect(writes().map(([method,options])=>[method,options?.params?.action])).toEqual([['post','publish']])
  pending.resolve({requested:true});await screen.findByText(/Publicação solicitada/)
 });
 it('warns before closing the page while the request is pending',async()=>{
  const pending=deferred();await startPublication(pending)
  const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
  pending.resolve({requested:true});await screen.findByText(/Publicação solicitada/)
 });
 it('blocks in-app navigation while the publication request is pending',async()=>{
  const pending=deferred();const view=await setup();await edit()
  mocks.request.mockImplementation(()=>pending.promise)
  await fireEvent.click(screen.getByRole('button',{name:'Publicar catálogo'}))
  await view.router.push('/catalogo')
  expect(view.router.currentRoute.value.path).toBe(OWNER_PANEL_PATH)
  pending.resolve({requested:true});await screen.findByText(/Publicação solicitada/)
 });
 it('recovers from a failed request without automatically publishing again',async()=>{
  const pending=deferred();await startPublication(pending)
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(true)
  pending.reject(new Error('Falha sintética na confirmação'))
  expect((await screen.findByRole('alert')).textContent).toContain('Falha sintética')
  expect(screen.getByRole('button',{name:'Publicar catálogo'}).disabled).toBe(false)
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(false)
  expect(writes()).toHaveLength(1)
 });
})

describe('Readiness and recovery of the administrative catalog',()=>{
 it('disables writes before the first catalog response',async()=>{
  const pending=deferred();mocks.request.mockReturnValue(pending.promise)
  await setup()
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(true)
  expect(screen.getByRole('button',{name:'Novo imóvel'}).disabled).toBe(true)
  pending.resolve(catalog());await screen.findByRole('button',{name:'Editar '+property.nome})
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(false)
 });
 it('distinguishes a failed read from an empty catalog and recovers on explicit retry',async()=>{
  mocks.request.mockRejectedValueOnce(new Error('Falha sintética de leitura')).mockResolvedValue(catalog())
  await setup();await screen.findByRole('alert')
  expect(screen.queryByText('Nenhum imóvel cadastrado.')).toBeNull()
  expect(screen.getByRole('button',{name:'Novo imóvel'}).disabled).toBe(true)
  expect(screen.queryByRole('button',{name:'Copiar imóveis atuais para o teste'})).toBeNull()
  await fireEvent.click(screen.getByRole('button',{name:'Tentar novamente'}))
  await screen.findByRole('button',{name:'Editar '+property.nome})
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('button',{name:'Novo imóvel'}).disabled).toBe(false)
  expect(writes()).toEqual([])
 });
 it('blocks publishing and further writes after a successful save followed by a failed reload',async()=>{
  await setup();await edit();await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Edição já salva')
  mocks.request.mockImplementation(async(method)=>{if(method==='patch')return {ok:true};throw new Error('Falha sintética ao recarregar')})
  await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}))
  await screen.findByText(/Imóvel salvo, mas não foi possível recarregar/)
  expect(screen.getByRole('button',{name:'Publicar catálogo'}).disabled).toBe(true)
  expect(screen.getByRole('button',{name:'Novo imóvel'}).disabled).toBe(true)
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(true)
  expect(screen.getByLabelText('Nome do imóvel').value).toBe('Edição já salva')
  expect(writes()).toHaveLength(1)
  mocks.request.mockResolvedValue(catalog())
  await fireEvent.click(screen.getByRole('button',{name:'Tentar novamente'}))
  await screen.findByRole('button',{name:'Editar '+property.nome})
  expect(screen.getByRole('button',{name:'Publicar catálogo'}).disabled).toBe(false)
  expect(screen.getByLabelText('Nome do imóvel').value).toBe('Edição já salva')
 });
})

describe('Queued mutation requests',()=>{
 it('sends only one create request for repeated submissions before the first one finishes',async()=>{
  await setup();await screen.findByRole('button',{name:'Editar '+property.nome})
  await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Novo imóvel sintético')
  await fireEvent.update(screen.getByLabelText('Área mínima (m²)'),'30')
  await fireEvent.update(screen.getByLabelText('Área máxima (m²)'),'40')
  const pending=deferred();mocks.request.mockImplementation(method=>method==='post'?pending.promise:Promise.resolve(catalog()))
  const form=screen.getByRole('button',{name:'Salvar imóvel'}).closest('form')
  await fireEvent.submit(form);await fireEvent.submit(form)
  expect(writes()).toHaveLength(1)
  pending.resolve({ok:true});await screen.findByText(/Imóvel salvo\./)
 });
 it('ignores a queued file selection during an existing upload',async()=>{
  await setup();await edit()
  const pending=deferred();mocks.prepareImage.mockReturnValue(pending.promise)
  const input=screen.getByLabelText('Adicionar fotos')
  const file=new File(['synthetic-image'],'test.jpg',{type:'image/jpeg'})
  await fireEvent.change(input,{target:{files:[file]}})
  await fireEvent.change(input,{target:{files:[file]}})
  expect(mocks.prepareImage).toHaveBeenCalledTimes(1)
  pending.resolve({type:'image/jpeg',data:'/9j/2w=='})
  await waitFor(()=>expect(screen.queryByText('Otimizando e enviando fotos…')).toBeNull())
  expect(writes()).toHaveLength(1)
 });
})

describe('Sign-out feedback and draft preservation',()=>{
 it('locks mutations and in-app navigation while sign-out is pending',async()=>{
  const view=await setup();await edit()
  const pending=deferred();mocks.signOut.mockReturnValue(pending.promise)
  await fireEvent.click(screen.getByRole('button',{name:/^Sair/}))
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(true)
  await view.router.push('/catalogo')
  expect(view.router.currentRoute.value.path).toBe(OWNER_PANEL_PATH)
  pending.reject(new Error('Synthetic sign-out failure'))
  await screen.findByRole('alert')
  expect(screen.getByLabelText('Nome do imóvel').closest('fieldset').disabled).toBe(false)
  expect(writes()).toEqual([])
 });

 it('keeps the draft marked unsaved if sign-out fails',async()=>{
  const view=await setup();await edit();await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Rascunho preservado')
  vi.spyOn(window,'confirm').mockReturnValue(true)
  mocks.signOut.mockRejectedValue(new Error('Synthetic sign-out failure'))
  await fireEvent.click(screen.getByRole('button',{name:/^Sair/}))
  expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível sair')
  expect(screen.getByLabelText('Nome do imóvel').value).toBe('Rascunho preservado')
  expect(screen.getByText('Não salvo')).toBeTruthy()
  expect(screen.getByRole('button',{name:'Publicar catálogo'}).disabled).toBe(true)
  expect(view.router.currentRoute.value.path).toBe(OWNER_PANEL_PATH)
 });
 it('returns to the reserved entry after successful sign-out without writes',async()=>{
  const view=await setup();await screen.findByRole('button',{name:'Editar '+property.nome})
  await fireEvent.click(screen.getByRole('button',{name:/^Sair/}))
  await waitFor(()=>expect(view.router.currentRoute.value.path).toBe(OWNER_ENTRY_PATH))
  expect(mocks.signOut).toHaveBeenCalledOnce();expect(writes()).toEqual([])
 });
})


describe('Confirmed writes followed by a failed catalog refresh',()=>{
 it.each(['delete','seed'])('reports the confirmed %s without enabling publication on an unread catalog',async action=>{
  mocks.request.mockResolvedValueOnce(action==='seed'?{...catalog(),imoveis:[]}:catalog())
  await setup()
  if(action==='delete')await screen.findByRole('button',{name:'Excluir '+property.nome})
  else await screen.findByRole('button',{name:'Copiar imóveis atuais para o teste'})
  vi.spyOn(window,'confirm').mockReturnValue(true)
  mocks.request.mockImplementation(async method=>{if(method && method!=='get')return {ok:true};throw new Error('Falha sintética ao atualizar')})
  await fireEvent.click(screen.getByRole('button',{name:action==='delete'?'Excluir '+property.nome:'Copiar imóveis atuais para o teste'}))
  await screen.findByText(action==='delete'?/Exclusão salva, mas não foi possível recarregar/:/Catálogo de teste preparado, mas não foi possível recarregar/)
  expect(screen.getByRole('button',{name:'Publicar catálogo'}).disabled).toBe(true)
  expect(screen.getByRole('button',{name:'Tentar novamente'})).toBeTruthy()
  expect(writes()).toHaveLength(1)
 });
});

describe('Novo imóvel', () => {
 it.each(['empty', 'discard', 'keep'])('moves to the editor only after starting a draft (%s)', async mode => {
  await setup()
  await screen.findByRole('button',{name:'Editar '+property.nome})
  const input=screen.getByLabelText('Nome do imóvel')
  const button=screen.getByRole('button',{name:'Novo imóvel'})
  const editor=document.querySelector('.admin-editor')
  const scroll=vi.fn()
  editor.scrollIntoView=scroll
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(mode==='discard')
  if(mode!=='empty') {
   await edit()
   expect(scroll).toHaveBeenCalledExactlyOnceWith({block:'start'})
   scroll.mockClear()
   await fireEvent.update(input,'Rascunho')
  }
  button.focus()
  await fireEvent.click(button)
  expect(confirm).toHaveBeenCalledTimes(mode==='empty'?0:1)
  if(mode==='keep') {
   expect(input.value).toBe('Rascunho')
   expect(scroll).not.toHaveBeenCalled()
   expect(document.activeElement).toBe(button)
  } else {
   expect(input.value).toBe('')
   expect(document.activeElement).toBe(input)
   expect(scroll).toHaveBeenCalledExactlyOnceWith({block:'start'})
  }
  expect(writes()).toHaveLength(0)
 })
})

describe('Editar imóvel', () => {
 it.each(['clean', 'discard', 'keep'])('only focuses the loaded property after an accepted edit (%s)', async mode => {
  await setup()
  const button=await screen.findByRole('button',{name:'Editar '+property.nome})
  const input=screen.getByLabelText('Nome do imóvel')
  const editor=document.querySelector('.admin-editor')
  const scroll=vi.fn()
  editor.scrollIntoView=scroll
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(mode==='discard')
  const search=screen.getByRole('searchbox')
  await fireEvent.update(search,'sintético')
  if(mode!=='clean') await fireEvent.update(input,'Rascunho local')
  button.focus()
  await fireEvent.click(button)
  expect(confirm).toHaveBeenCalledTimes(mode==='clean'?0:1)
  if(mode==='keep') {
   expect(input.value).toBe('Rascunho local')
   expect(document.activeElement).toBe(button)
   expect(scroll).not.toHaveBeenCalled()
  } else {
   expect(screen.getByRole('heading',{name:'Editar imóvel'})).toBeTruthy()
   expect(input.value).toBe(property.nome)
   expect(document.activeElement).toBe(input)
   expect(scroll).toHaveBeenCalledExactlyOnceWith({block:'start'})
  }
  expect(search.value).toBe('sintético')
  expect(writes()).toHaveLength(0)
 })
})

describe('Cancelar alterações', () => {
 it.each(['new','edit','filtered','keep'])('returns focus without writing (%s)', async mode => {
  await setup()
  const editButton=await screen.findByRole('button',{name:'Editar '+property.nome})
  const newButton=screen.getByRole('button',{name:'Novo imóvel'})
  const cancel=screen.getByRole('button',{name:'Cancelar alterações'})
  const search=screen.getByRole('searchbox')
  const input=screen.getByLabelText('Nome do imóvel')
  await fireEvent.click(mode==='new'?newButton:editButton)
  await fireEvent.update(input,'Teste local')
  if(mode==='filtered') await fireEvent.update(search,'Nenhum resultado')
  const target=mode==='new'?newButton:mode==='filtered'?search:editButton
  const scroll=vi.fn()
  target.scrollIntoView=scroll
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(mode!=='keep')
  cancel.focus()
  await fireEvent.click(cancel)
  expect(confirm).toHaveBeenCalledTimes(1)
  if(mode==='keep') {
   expect(input.value).toBe('Teste local')
   expect(document.activeElement).toBe(cancel)
   expect(scroll).not.toHaveBeenCalled()
  } else {
   expect(input.value).toBe('')
   expect(document.activeElement).toBe(target)
   expect(scroll).toHaveBeenCalledExactlyOnceWith({block:'center'})
  }
  if(mode==='filtered') expect(search.value).toBe('Nenhum resultado')
  expect(writes()).toHaveLength(0)
 })
})
