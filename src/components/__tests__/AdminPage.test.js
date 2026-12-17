import { render,screen,fireEvent,waitFor } from '@testing-library/vue'
import { describe,it,expect,vi,beforeEach,afterEach } from 'vitest'
import { createRouter,createMemoryHistory } from 'vue-router'
const request=vi.hoisted(()=>vi.fn())
vi.mock('../../services/adminApi',()=>({adminAuth:{currentUser:{email:'owner@example.com'}},adminRequest:request,prepareImage:vi.fn()}))
vi.mock('firebase/auth',()=>({signOut:vi.fn()}))
import Admin from '../../views/AdminPage.vue'
import { OWNER_ENTRY_PATH, OWNER_PANEL_PATH } from '../../config/adminRoutes.js'
const property={docId:'original-doc',id:'public-id',nome:'Apartamento atual',preco:100,areaMin:30,areaMax:40,quartos:2,foto:'https://example.com/cover.jpg',fotos:['https://example.com/second.jpg'],marca:'vibra',descricao:'Descrição',destaque:false}
async function setup(){
  const router=createRouter({history:createMemoryHistory(),routes:[{path:OWNER_PANEL_PATH,component:Admin},{path:'/catalogo',component:{template:'<div />'}},{path:OWNER_ENTRY_PATH,component:{template:'<div />'}}]})
  await router.push(OWNER_PANEL_PATH)
  return render(Admin,{global:{plugins:[router]}})
}
beforeEach(()=>{
  vi.clearAllMocks()
  request.mockImplementation(async method=>method==='patch'?{ok:true}:{preview:true,imoveis:[property]})
})
afterEach(()=>vi.restoreAllMocks())

describe('Painel administrativo',()=>{
  it('hides upload when the test environment has no Storage enabled',async()=>{
    request.mockResolvedValue({preview:true,uploadsEnabled:false,imoveis:[property]})
    await setup()
    expect(await screen.findByText(/O envio de novas fotos está indisponível/)).toBeTruthy()
    expect(screen.queryByLabelText('Adicionar fotos')).toBeNull()
    expect(screen.getByAltText('Capa padrão do catálogo')).toBeTruthy()
  })
  it('edits by original document ID and preserves gallery without reupload',async()=>{
    await setup()
    await screen.findByRole('button',{name:'Editar Apartamento atual'})
    await fireEvent.click(screen.getByRole('button',{name:'Editar Apartamento atual'}))
    await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Apartamento atualizado')
    await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}))
    await waitFor(()=>expect(request).toHaveBeenCalledWith('patch',expect.objectContaining({
      params:{id:'original-doc'},
      data:expect.objectContaining({nome:'Apartamento atualizado',foto:property.foto,fotos:[property.foto,...property.fotos]})
    })))
    expect(await screen.findByText('Imóvel salvo. O catálogo público não mudou. A publicação está indisponível neste ambiente.')).toBeTruthy()
  })
  it('creates with the preset cover when no photos are uploaded',async()=>{
    await setup()
    await screen.findByRole('button',{name:'Editar Apartamento atual'})
    await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Novo imóvel')
    await fireEvent.update(screen.getByLabelText('Área mínima (m²)'),'30')
    await fireEvent.update(screen.getByLabelText('Área máxima (m²)'),'40')
    await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}))
    await waitFor(()=>expect(request).toHaveBeenCalledWith('post',expect.objectContaining({data:expect.objectContaining({foto:'/default-placeholder.jpg',fotos:[]})})))
    expect(await screen.findByText('Imóvel salvo. O catálogo público não mudou. A publicação está indisponível neste ambiente.')).toBeTruthy()
  })
})


describe('Admin editing safeguards',()=>{
  it('keeps unsaved changes when discard is refused',async()=>{
    vi.spyOn(window,'confirm').mockReturnValue(false)
    await setup()
    await fireEvent.click(await screen.findByRole('button',{name:'Editar Apartamento atual'}))
    await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Alteração não salva')
    await fireEvent.click(screen.getByRole('button',{name:'Novo imóvel'}))
    expect(screen.getByLabelText('Nome do imóvel').value).toBe('Alteração não salva')
    expect(window.confirm).toHaveBeenCalledOnce()
    expect(request.mock.calls.some(([method])=>method==='post'||method==='patch')).toBe(false)
  })
  it('does not delete when the owner cancels confirmation',async()=>{
    vi.spyOn(window,'confirm').mockReturnValue(false)
    await setup()
    await fireEvent.click(await screen.findByRole('button',{name:'Excluir Apartamento atual'}))
    expect(request.mock.calls.some(([method])=>method==='delete')).toBe(false)
  })
  it('deletes by document ID only after confirmation',async()=>{
    vi.spyOn(window,'confirm').mockReturnValue(true)
    await setup()
    await fireEvent.click(await screen.findByRole('button',{name:'Excluir Apartamento atual'}))
    await waitFor(()=>expect(request).toHaveBeenCalledWith('delete',{params:{id:'original-doc'}}))
    expect(await screen.findByText(/Exclusão salva/)).toBeTruthy()
  })
  it('keeps edits and exposes a save failure instead of success',async()=>{
    await setup()
    await fireEvent.click(await screen.findByRole('button',{name:'Editar Apartamento atual'}))
    await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Preservar edição')
    request.mockRejectedValueOnce(new Error('Falha de teste ao salvar'))
    await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}))
    expect((await screen.findByRole('alert')).textContent).toContain('Falha de teste ao salvar')
    expect(screen.getByLabelText('Nome do imóvel').value).toBe('Preservar edição')
    expect(screen.queryByText('Imóvel salvo. O catálogo público não mudou. A publicação está indisponível neste ambiente.')).toBeNull()
  })
  it('changes cover order without uploading or losing existing photos',async()=>{
    await setup()
    await fireEvent.click(await screen.findByRole('button',{name:'Editar Apartamento atual'}))
    await fireEvent.click(screen.getByRole('button',{name:'Usar foto 2 como capa'}))
    await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}))
    await waitFor(()=>expect(request).toHaveBeenCalledWith('patch',expect.objectContaining({data:expect.objectContaining({foto:property.fotos[0],fotos:[property.fotos[0],property.foto]})})))
  })
})


describe('Publicação manual do catálogo',()=>{
  it('disables publishing until the server has a valid hook',async()=>{
    await setup();await screen.findByRole('button',{name:'Editar Apartamento atual'});
    expect(screen.getByRole('button',{name:'Publicar catálogo'}).disabled).toBe(true);
  });
  it('publishes only after an explicit click and blocks unsaved edits',async()=>{
    request.mockResolvedValue({preview:true,publishEnabled:true,imoveis:[property]});
    await setup();await screen.findByRole('button',{name:'Editar Apartamento atual'});
    const button=screen.getByRole('button',{name:'Publicar catálogo'});
    await waitFor(()=>expect(button.disabled).toBe(false));
    expect(request.mock.calls.some(([method])=>method==='post')).toBe(false);
    await fireEvent.click(button);
    await waitFor(()=>expect(request).toHaveBeenCalledWith('post',{params:{action:'publish'}}));
    expect(await screen.findByText(/Publicação solicitada/)).toBeTruthy();
    await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Não salvo');
    expect(button.disabled).toBe(true);
  });
});

it('keeps legacy false options unchecked and saves them as false when editing text',async()=>{
 request.mockResolvedValue({preview:true,imoveis:[{...property,vagaGaragem:'false',garagem:true,suite:'false',destaque:'false'}]});
 await setup();
 await fireEvent.click(await screen.findByRole('button',{name:'Editar Apartamento atual'}));
 for(const name of ['Com garagem','Com suíte','Mostrar nos destaques']) expect(screen.getByLabelText(name).checked).toBe(false);
 await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Nome revisado');
 await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}));
 await waitFor(()=>expect(request).toHaveBeenCalledWith('patch',expect.objectContaining({
  params:{id:'original-doc'},data:expect.objectContaining({nome:'Nome revisado',vagaGaragem:false,suite:false,destaque:false}),
 })));
});


describe('Unknown numeric values in legacy drafts', () => {
 it.each([{value:null},{value:false}])('requires explicit numeric data before saving an unknown value: $value',async({value})=>{
  request.mockResolvedValue({preview:true,imoveis:[{...property,preco:value,quartos:value,areaMin:value,areaMax:value}]});
  await setup();await screen.findByRole('button',{name:'Editar Apartamento atual'});
  expect(screen.getByText('Sob consulta')).toBeTruthy();
  await fireEvent.click(screen.getByRole('button',{name:'Editar Apartamento atual'}));
  for(const name of ['Preço a partir de (R$)','Quartos','Área mínima (m²)','Área máxima (m²)']) expect(screen.getByLabelText(name).value).toBe('');
  await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Somente texto alterado');
  await fireEvent.submit(screen.getByRole('button',{name:'Salvar imóvel'}).closest('form'));
  expect(request.mock.calls.some(([method])=>method==='patch')).toBe(false);
  expect(screen.getByRole('alert').textContent).toContain('Preencha preço, quartos e áreas');
  for(const [name,value] of [['Preço a partir de (R$)','100'],['Quartos','2'],['Área mínima (m²)','30'],['Área máxima (m²)','40']]) await fireEvent.update(screen.getByLabelText(name),value);
  await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}));
  await waitFor(()=>expect(request).toHaveBeenCalledWith('patch',expect.objectContaining({params:{id:'original-doc'},data:expect.objectContaining({preco:100,quartos:2,areaMin:30,areaMax:40})})));
  expect(request.mock.calls.some(([,options])=>options?.params?.action==='publish')).toBe(false);
 });
 it('preserves numeric legacy strings and the single area when editing',async()=>{
  request.mockResolvedValue({preview:true,imoveis:[{...property,preco:'100',quartos:'2',areaMin:null,areaMax:null,area:'75'}]});
  await setup();await fireEvent.click(await screen.findByRole('button',{name:'Editar Apartamento atual'}));
  expect(screen.getByLabelText('Preço a partir de (R$)').value).toBe('100');
  expect(screen.getByLabelText('Área mínima (m²)').value).toBe('75');
  expect(screen.getByLabelText('Área máxima (m²)').value).toBe('75');
  await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Legado preservado');
  await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}));
  await waitFor(()=>expect(request).toHaveBeenCalledWith('patch',expect.objectContaining({data:expect.objectContaining({preco:100,quartos:2,areaMin:75,areaMax:75})})));
 });
 it('preserves an explicitly zero price while editing other fields',async()=>{
  request.mockResolvedValue({preview:true,imoveis:[{...property,preco:0}]});
  await setup();await fireEvent.click(await screen.findByRole('button',{name:'Editar Apartamento atual'}));
  expect(screen.getByLabelText('Preço a partir de (R$)').value).toBe('0');
  await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Zero informado');
  await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}));
  await waitFor(()=>expect(request).toHaveBeenCalledWith('patch',expect.objectContaining({data:expect.objectContaining({preco:0})})));
 });
});

it.each([true,false])('only recommends publishing when available after saving or removing (%s)',async enabled=>{
  request.mockResolvedValue({preview:true,publishEnabled:enabled,imoveis:[property]})
  vi.spyOn(window,'confirm').mockReturnValue(true)
  await setup()
  await fireEvent.click(await screen.findByRole('button',{name:'Editar Apartamento atual'}))
  await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}))
  const saved=await screen.findByText(/^Imóvel salvo\./)
  expect(saved.textContent.includes('Clique em Publicar catálogo')).toBe(enabled)
  await fireEvent.click(screen.getByRole('button',{name:'Excluir Apartamento atual'}))
  const deleted=await screen.findByText(/^Exclusão salva\./)
  expect(deleted.textContent.includes('Clique em Publicar catálogo')).toBe(enabled)
  expect(deleted.textContent).toContain('cópia de segurança')
  expect(screen.getByRole('button',{name:'Publicar catálogo'}).disabled).toBe(!enabled)
})

it('updates the normalized list after create, edit and delete with just one list read',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true)
  request.mockImplementation(async(method,options)=>{
    if(!method)return {preview:true,imoveis:[property]}
    if(method==='delete')return {ok:true,deletedId:options.params.id}
    return {ok:true,id:options.params?.id ?? options.data.id,changes:{...options.data,nome:options.data.nome.trim()}}
  })
  await setup()
  await screen.findByRole('button',{name:'Editar Apartamento atual'})
  await fireEvent.update(screen.getByLabelText('Nome do imóvel'),' Novo teste ')
  await fireEvent.update(screen.getByLabelText('Área mínima (m²)'),'30')
  await fireEvent.update(screen.getByLabelText('Área máxima (m²)'),'40')
  await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}))
  await screen.findByRole('button',{name:'Editar Novo teste'})
  await fireEvent.update(screen.getByLabelText('Nome do imóvel'),'Renomeado')
  await fireEvent.click(screen.getByRole('button',{name:'Salvar imóvel'}))
  await fireEvent.click(await screen.findByRole('button',{name:'Excluir Renomeado'}))
  await screen.findByText(/Exclusão salva/)
  expect(screen.queryByRole('button',{name:'Editar Renomeado'})).toBeNull()
  expect(screen.getByRole('button',{name:'Editar Apartamento atual'})).toBeTruthy()
  expect(request.mock.calls.map(([method])=>method)).toEqual([undefined,'post','patch','delete'])
})
