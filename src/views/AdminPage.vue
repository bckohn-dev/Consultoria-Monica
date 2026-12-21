<template>
  <div class="site-page admin-page">
    <header class="admin-topbar"><div><p class="eyebrow">MÔNICA CONSULTORIA</p><strong>Painel de imóveis</strong></div><div class="admin-user"><span>{{ adminAuth.currentUser?.email }}</span><button class="button-outline" :disabled="operationPending" @click="logout">Sair <LogOut :size="17" aria-hidden="true" /></button></div></header>
    <main class="admin-shell">
      <div class="admin-page-heading"><div><h1>Seu catálogo, organizado.</h1><p class="admin-muted">Cadastre, edite e acompanhe seus imóveis em um só lugar.</p></div><router-link :to="netlifyDev ? '/catalogo/' : '/catalogo'" class="back-link" target="_blank">Ver catálogo <ArrowUpRight :size="17" aria-hidden="true" /></router-link></div>
      <p v-if="preview" class="admin-environment"><FlaskConical :size="19" aria-hidden="true" /><span><strong>Ambiente de teste.</strong> Alterações aqui não modificam os imóveis do site em produção.</span></p>
      <section v-if="commercialPanel" class="admin-trash" aria-label="Lixeira">
        <button class="button-outline" :disabled="mutationsLocked" :aria-expanded="trashOpen" @click="toggleTrash">{{ trashOpen ? 'Fechar lixeira' : 'Abrir lixeira' }}</button>
        <div v-if="trashOpen">
          <p>{{ copies.length ? 'Até 20 exclusões recentes. A restauração cria um rascunho e mantém a cópia.' : 'Nenhuma cópia disponível.' }}</p>
          <div v-for="copy in copies" :key="copy.archiveId" class="trash-entry">
            <span>{{ copy.nome }} · {{ new Date(copy.deletedAt).toLocaleString('pt-BR') }}</span>
            <button class="button-outline" :disabled="mutationsLocked || dirty || isActive(copy.id)" @click="restoreCopy(copy)">
              {{ isActive(copy.id) ? 'Já cadastrado' : 'Restaurar' }}
            </button>
          </div>
        </div>
      </section>
      <section class="admin-publication" aria-label="Publicação do catálogo"><p v-if="!catalogReady">Aguarde a leitura do catálogo para conferir a disponibilidade da publicação.</p><p v-else-if="!publishEnabled">Você pode salvar rascunhos aqui. O catálogo público mantém a última versão publicada.</p><p v-else>Salve suas alterações e publique quando estiver tudo pronto. O site mantém a última versão até a nova publicação terminar.</p><button class="button-primary" :disabled="!publishEnabled || dirty || mutationsLocked" @click="publish">{{ publishing ? 'Solicitando publicação…' : 'Publicar catálogo' }}</button><small v-if="catalogReady && !publishEnabled">Publicação indisponível neste ambiente.</small><small v-else-if="catalogReady && dirty">Salve ou cancele as alterações antes de publicar.</small></section>
      <p v-if="message" class="admin-feedback" role="status">{{ message }}</p>
      <p v-if="error" class="admin-feedback error" role="alert">{{ error }}</p>
      <div class="admin-layout">
        <section class="admin-list-panel" aria-label="Imóveis cadastrados">
          <div class="admin-list-heading"><h2>Imóveis <span>{{ items.length }}</span></h2><button ref="newButton" class="button-primary" :disabled="mutationsLocked" @click="startNewProperty">Novo imóvel <Plus :size="17" aria-hidden="true" /></button></div>
          <label class="admin-search">Buscar no catálogo<input ref="searchInput" v-model="search" placeholder="Nome do imóvel" type="search" /></label>
          <p v-if="loading" class="state-box" role="status">Carregando catálogo…</p>
          <div v-else-if="!catalogReady" class="state-box"><p>Não foi possível carregar o catálogo.</p><button type="button" class="button-primary" @click="load">Tentar novamente</button></div>
          <div v-else-if="!items.length" class="state-box"><p>Nenhum imóvel cadastrado.</p><button v-if="preview && !netlifyDev" class="button-primary" :disabled="mutationsLocked" @click="seed">Copiar imóveis atuais para o teste</button><button v-else class="clear-filters" @click="load">Tentar novamente</button></div>
          <p v-else-if="!filtered.length" class="state-box">Nenhum imóvel com esse nome.</p>
          <article v-for="item in filtered" :key="item.docId" class="admin-list-item" :class="{ active: editing === item.docId }">
            <img :src="thumbnail(item.foto)" :alt="item.nome" loading="lazy" @error="imageFallback" />
            <div><h3>{{ item.nome }}</h3><p>{{ money(item.preco) }}</p><span v-if="propertyFlag(item.destaque)" class="admin-highlight">Em destaque</span></div>
            <button :ref="el => registerEditButton(item.docId, el)" class="admin-icon-button" :disabled="mutationsLocked" @click="edit(item)" :aria-label="'Editar ' + item.nome"><Pencil :size="18" /></button>
            <button class="admin-icon-button danger" :disabled="mutationsLocked" @click="remove(item)" :aria-label="'Excluir ' + item.nome"><Trash2 :size="18" /></button>
          </article>
        </section>
        <section ref="editor" class="admin-editor" aria-labelledby="editor-title">
          <div class="admin-editor-heading"><div><p class="eyebrow">{{ editing ? 'ATUALIZAR INFORMAÇÕES' : 'UM NOVO ENDEREÇO' }}</p><h2 id="editor-title">{{ editing ? 'Editar imóvel' : 'Novo imóvel' }}</h2></div><span v-if="dirty" class="admin-unsaved">Não salvo</span></div>
          <form class="admin-form" @submit.prevent="save">
            <fieldset :disabled="mutationsLocked">
              <label>Nome do imóvel<input ref="nameInput" v-model="form.nome" maxlength="120" required /></label>
              <div class="admin-form-grid">
                <label>Preço a partir de (R$)<input v-model.number="form.preco" type="number" min="0" step="0.01" required /></label>
                <label>Quartos<input v-model.number="form.quartos" type="number" min="0" max="50" step="1" required /></label>
                <label>Área mínima (m²)<input v-model.number="form.areaMin" type="number" min="0.01" step="0.01" required /></label>
                <label>Área máxima (m²)<input v-model.number="form.areaMax" type="number" :min="form.areaMin || 0.01" step="0.01" required /></label>
                <label>Marca do empreendimento<select v-model="form.marca"><option value="">Sem marca</option><option value="vibra">Vibra</option><option value="muda">Muda</option><option value="tipu">Tipu</option></select></label>
                <div style="min-width:0"><label>Entrega prevista<input v-model="form.prazoEntrega" maxlength="80" placeholder="DD/MM/AAAA" aria-describedby="prazo-ajuda" /></label><small id="prazo-ajuda">Para entrega imediata, digite “Pronto”.</small></div>
              </div>
              <div class="admin-checkboxes"><label><input v-model="form.vagaGaragem" type="checkbox" /> Com garagem</label><label><input v-model="form.suite" type="checkbox" /> Com suíte</label><label><input v-model="form.destaque" type="checkbox" /> Mostrar nos destaques</label></div>
              <label v-if="form.destaque">Ordem nos destaques<input v-model.number="form.destaqueOrdem" type="number" min="0" step="1" required /><small>Números menores aparecem primeiro.</small></label>
              <label>Descrição<textarea v-model="form.descricao" rows="8" maxlength="12000" placeholder="Apresente o imóvel, localização, diferenciais e lazer. Use Enter para separar as linhas."></textarea><small>{{ form.descricao.length }} / 12.000 caracteres</small></label>
              <section class="admin-photos" aria-label="Fotos do imóvel">
                <div><h3>Fotos do imóvel</h3><p v-if="uploadsEnabled" class="admin-muted">Sem fotos, usamos a imagem padrão do catálogo. A primeira foto enviada será a capa. Até 20 fotos, JPG, PNG ou WebP. Cada arquivo pode ter até 15 MB; as imagens serão otimizadas antes do envio.</p></div>
                <p v-if="!uploadsEnabled" class="admin-environment" role="status">O envio de novas fotos está indisponível neste ambiente de teste. Você pode manter as fotos existentes ou usar a capa padrão.</p><label v-else class="admin-upload"><ImagePlus :size="21" aria-hidden="true" /><span>Adicionar fotos</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple @change="upload" /></label>
                <div class="admin-photo-grid"><div v-if="!photos.length" class="admin-photo"><img :src="'/default-placeholder.jpg'" alt="Capa padrão do catálogo" /><span class="admin-photo-cover">Capa padrão</span></div><div v-for="(url,index) in photos" :key="url" class="admin-photo"><img :src="thumbnail(url)" :alt="'Foto ' + (index + 1)" @error="imageFallback" /><span v-if="index === 0" class="admin-photo-cover">Capa</span><div><button type="button" v-if="index > 0" @click="makeCover(index)" :aria-label="'Usar foto ' + (index + 1) + ' como capa'">Usar como capa</button><button type="button" @click="removePhoto(index)" :aria-label="'Remover foto ' + (index + 1)"><X :size="16" /></button></div></div></div>
              </section>
              <div class="admin-save-actions"><button class="button-primary" type="submit">{{ saving ? 'Salvando…' : 'Salvar imóvel' }} <Check :size="17" aria-hidden="true" /></button><button class="clear-filters" type="button" @click="cancelChanges">Cancelar alterações</button></div>
            </fieldset>
            <p v-if="uploading" role="status" class="admin-muted">Otimizando e enviando fotos…</p>
            <p v-if="saving" role="status" class="admin-muted">Aguarde a confirmação antes de sair.</p>
          </form>
        </section>
      </div>
    </main>
  </div>
</template>
<script setup>
import { useAdminPhotos } from '../services/adminPhotos.js'
import { propertyFlag } from '../../shared/propertyFlags.js'
import { propertyNumber } from '../../shared/propertyNumbers.js'
import { formatPropertyPrice as money } from '../utils/propertyFormat.js'
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { signOut } from 'firebase/auth'
import { adminAuth, adminRequest, prepareImage } from '../services/adminApi'
import { OWNER_ENTRY_PATH } from '../config/adminRoutes.js'
import { Plus, Pencil, Trash2, LogOut, ArrowUpRight, ImagePlus, X, Check, FlaskConical } from 'lucide-vue-next'
const router=useRouter()
const commercialPanel = import.meta.env.MODE === 'netlify-commercial'
const trashOpen=ref(false), copies=ref([]), readingTrash=ref(false)
const isActive=id=>items.value.some(item=>item.docId===id)
async function toggleTrash(){
  if(mutationsLocked.value)return
  if(trashOpen.value){trashOpen.value=false;return}
  readingTrash.value=true;error.value='';message.value=''
  try{
    copies.value=(await adminRequest('get',{params:{action:'trash'}})).copies
    trashOpen.value=true
  }catch(e){error.value=e.message}
  finally{readingTrash.value=false}
}
async function restoreCopy(copy){
  if(mutationsLocked.value || dirty.value || isActive(copy.id))return
  if(!window.confirm('Restaurar “'+copy.nome+'” como rascunho?'))return
  saving.value=true;error.value='';message.value=''
  try{
    const result=await adminRequest('post',{params:{action:'restore',id:copy.archiveId}})
    await applySaved(result,copy.id,true)
    search.value=''
    message.value='Imóvel restaurado. O catálogo público continua igual.'
  }catch(e){error.value=e.message}
  finally{saving.value=false}
}
const netlifyDev = import.meta.env.MODE === 'netlify-dev'
const netlify = netlifyDev || import.meta.env.MODE === 'netlify-commercial'
const { thumbnail, remember } = useAdminPhotos(adminRequest, netlify)
const items=ref([]), search=ref(''), loading=ref(true), saving=ref(false), uploading=ref(false), preview=ref(false)
const uploadsEnabled=ref(true), publishEnabled=ref(false), publishing=ref(false)
const message=ref(''), error=ref(''), editing=ref(null), photos=ref([])
const catalogReady=ref(false), signingOut=ref(false)
const empty=()=>({nome:'',preco:0,quartos:1,areaMin:0,areaMax:0,descricao:'',marca:'',prazoEntrega:'',vagaGaragem:false,suite:false,destaque:false,destaqueOrdem:0})
const form=ref(empty()), baseline=ref('')
const snapshot=()=>JSON.stringify({form:form.value,photos:photos.value})
baseline.value=snapshot()
const dirty=computed(()=>snapshot()!==baseline.value)
const operationPending=computed(()=>readingTrash.value || saving.value || uploading.value || publishing.value || signingOut.value)
const mutationsLocked=computed(()=>!catalogReady.value || operationPending.value)
const filtered=computed(()=>catalogReady.value ? items.value.filter(item=>String(item.nome||'').toLocaleLowerCase('pt-BR').includes(search.value.toLocaleLowerCase('pt-BR'))) : [])
function imageFallback(e) { e.target.onerror=null; if(!e.target.src.endsWith('/default-placeholder.jpg'))e.target.src='/default-placeholder.jpg' }
function mayDiscard() { return !dirty.value || window.confirm('Você tem alterações não salvas. Deseja descartá-las?') }
const byName=(a,b)=>String(a.nome||'').localeCompare(String(b.nome||''),'pt-BR')
function applySaved(result,id,created){
  const changes=result?.changes
  if(result?.id!==id || !changes || typeof changes.nome!=='string' || !Array.isArray(changes.fotos))return load()
  const index=items.value.findIndex(item=>item.docId===id)
  if(created !== (index<0))return load()
  const item={...items.value[index],...changes,docId:id}
  if(created)items.value.push(item)
  else items.value[index]=item
  items.value.sort(byName)
  return true
}
async function load() {
  catalogReady.value=false;loading.value=true;error.value='';message.value=''
  try {
    const data=await adminRequest()
    publishEnabled.value=data.publishEnabled === true; preview.value=data.preview; uploadsEnabled.value=data.uploadsEnabled !== false
    items.value=data.imoveis.sort(byName)
    catalogReady.value=true
    return true
  } catch(e) {error.value=e.message; return false}
  finally {loading.value=false}
}
const editor = ref(null)
const nameInput = ref(null)
const newButton = ref(null)
const searchInput = ref(null)
const editButtons = new Map()
function registerEditButton(id, element) {
  if (element) editButtons.set(id, element)
  else editButtons.delete(id)
}
async function cancelChanges() {
  const id = editing.value
  if (!create()) return
  await nextTick()
  const target = id ? (editButtons.get(id) ?? searchInput.value) : newButton.value
  target?.focus({ preventScroll: true })
  target?.scrollIntoView?.({ block: 'center' })
}
function startNewProperty() {
  if (create()) return focusEditor()
}
async function focusEditor() {
  await nextTick()
  nameInput.value?.focus({ preventScroll: true })
  editor.value?.scrollIntoView?.({ block: 'start' })
}
function create() {
  if(mutationsLocked.value || !mayDiscard())return
  editing.value=null; form.value=empty();photos.value=[];baseline.value=snapshot();error.value='';message.value=''
  return true
}
function edit(item) {
  if(mutationsLocked.value || !mayDiscard())return
  editing.value=item.docId
  form.value={...empty(),...Object.fromEntries(Object.keys(empty()).map(key=>[key,item[key]??empty()[key]]))}
  form.value.descricao=String(form.value.descricao).replace(/\\r\\n|\\n|\\r/g,'\n')
  form.value.vagaGaragem=propertyFlag(item.vagaGaragem??item.garagem)
  form.value.suite=propertyFlag(item.suite)
  form.value.areaMin=propertyNumber(item.areaMin)??propertyNumber(item.area)??''
  form.value.areaMax=propertyNumber(item.areaMax)??propertyNumber(item.area)??form.value.areaMin
  form.value.preco=propertyNumber(item.preco)??'';form.value.quartos=propertyNumber(item.quartos)??''
  form.value.destaque=propertyFlag(item.destaque);form.value.destaqueOrdem=Number(item.destaqueOrdem??0)
  photos.value=[...new Set([item.foto,...(Array.isArray(item.fotos)?item.fotos:[])].filter(url=>url && url !== '/default-placeholder.jpg'))]
  baseline.value=snapshot();error.value='';message.value=''
  return focusEditor()
}
function makeCover(index) { if(mutationsLocked.value)return;const [url]=photos.value.splice(index,1);photos.value.unshift(url) }
function removePhoto(index) { if(mutationsLocked.value)return;photos.value.splice(index,1) }
async function upload(event) {
  const files=Array.from(event.target.files||[]);event.target.value=''
  if(mutationsLocked.value || !uploadsEnabled.value || !files.length)return
  error.value=''
  if(photos.value.length+files.length>20){error.value='Use até 20 fotos por imóvel.';return}
  uploading.value=true
  try {
    for(const file of files){
      const image=await prepareImage(file)
      const result=await adminRequest('post',{params:{action:'upload'},data:image})
      remember(result)
      if (!photos.value.includes(result.url)) photos.value.push(result.url)
    }
  }catch(e){error.value=e.message}
  finally{uploading.value=false}
}
function savedMessage(action) {
  const removed = action === 'delete'
  const result = removed ? 'Exclusão salva.' : 'Imóvel salvo.'
  const next = publishEnabled.value
    ? 'Clique em Publicar catálogo para atualizar o site.'
    : 'O catálogo público não mudou. A publicação está indisponível neste ambiente.'
  return result + ' ' + next + (removed ? ' As fotos e uma cópia de segurança foram preservadas.' : '')
}
async function save(){
  if(mutationsLocked.value)return
  error.value='';message.value=''
  if(['preco','quartos','areaMin','areaMax'].some(key=>propertyNumber(form.value[key])===null)){error.value='Preencha preço, quartos e áreas antes de salvar.';return}
  if(Number(form.value.areaMax)<Number(form.value.areaMin)){error.value='Confira a faixa de área.';return}
  saving.value=true
  try{
    const data={...form.value,foto:photos.value[0] || '/default-placeholder.jpg',fotos:[...photos.value]}
    const created=!editing.value
    let result
    if(!created) result=await adminRequest('patch',{params:{id:editing.value},data})
    else{
      const slug=form.value.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'imovel'
      data.id=slug+'-'+crypto.randomUUID().slice(0,8)
      result=await adminRequest('post',{data})
      editing.value=data.id
    }
    baseline.value=snapshot()
    const reloaded=await applySaved(result,editing.value,created)
    message.value=reloaded ? savedMessage('save') : 'Imóvel salvo, mas não foi possível recarregar a lista. Tente carregar a lista novamente antes de continuar.'
  }catch(e){error.value=e.message}
  finally{saving.value=false}
}
async function remove(item){
  if(mutationsLocked.value)return
  if(dirty.value && editing.value!==item.docId){error.value='Salve ou cancele as alterações antes de excluir outro imóvel.';return}
  if(!mayDiscard() || !window.confirm('Excluir “'+item.nome+'” do catálogo? Uma cópia será guardada para recuperação.'))return
  saving.value=true;error.value='';message.value=''
  try{
    const result=await adminRequest('delete',{params:{id:item.docId}})
    if(editing.value===item.docId){editing.value=null;form.value=empty();photos.value=[];baseline.value=snapshot()}
    const confirmed=result?.deletedId===item.docId && result.ok===true
    trashOpen.value=false
    if(confirmed)items.value=items.value.filter(entry=>entry.docId!==item.docId)
    const reloaded=confirmed || await load()
    message.value=reloaded ? savedMessage('delete') : 'Exclusão salva, mas não foi possível recarregar a lista. Tente carregar a lista novamente antes de continuar.'
  }catch(e){error.value=e.message}
  finally{saving.value=false}
}
async function publish(){
  if(mutationsLocked.value || dirty.value || !publishEnabled.value)return
  publishing.value=true;error.value='';message.value=''
  try{
    const result = await adminRequest('post',{params:{action:'publish'}})
    message.value = netlify
      ? (result.cacheRefreshed
          ? (netlifyDev ? 'Catálogo de teste publicado no Netlify.' : 'Catálogo publicado.') + ' A atualização pode levar até 30 segundos. Recarregue o catálogo para conferir.'
          : 'Versão publicada. Aguarde até 30 segundos e recarregue o catálogo.')
      : 'Publicação solicitada. Ela pode levar alguns minutos; confira o catálogo após a conclusão no Vercel.'
  }catch(e){error.value=e.message}
  finally{publishing.value=false}
}
async function seed(){
  if(mutationsLocked.value || !preview.value || items.value.length)return
  saving.value=true;error.value=''
  try{await adminRequest('post',{params:{action:'seed'}});const reloaded=await load();message.value=reloaded ? 'Catálogo de teste preparado. Você pode editar com segurança.' : 'Catálogo de teste preparado, mas não foi possível recarregar a lista. Tente carregar a lista novamente antes de continuar.'}
  catch(e){error.value=e.message}
  finally{saving.value=false}
}
async function logout(){
  if(operationPending.value || !mayDiscard())return
  const previousBaseline=baseline.value
  signingOut.value=true;error.value=''
  try{
    await signOut(adminAuth)
    baseline.value=snapshot()
    // Unlock only after sign-out succeeds so the route guard permits this exit.
    signingOut.value=false
    await router.replace(OWNER_ENTRY_PATH)
  }catch{
    baseline.value=previousBaseline
    error.value='Não foi possível sair. Tente novamente.'
  }finally{signingOut.value=false}
}
function beforeUnload(e){if(dirty.value || operationPending.value){e.preventDefault();e.returnValue=''}}
onMounted(()=>{load();window.addEventListener('beforeunload',beforeUnload)})
onBeforeUnmount(()=>window.removeEventListener('beforeunload',beforeUnload))
onBeforeRouteLeave(()=>operationPending.value ? false : mayDiscard())
</script>

<style scoped>
  .admin-shell { padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px)); }
  .admin-shell :is(input,button,textarea,select,a) { scroll-margin-bottom: calc(96px + env(safe-area-inset-bottom, 0px)); }
  #prazo-ajuda { display:block; color:#475569; margin-top:6px; font-size:14px; line-height:1.45; }
.admin-trash { margin-block:1rem; overflow-wrap:anywhere; }
.admin-trash p { margin-block:1rem; }
.trash-entry { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:.75rem; padding-block:.75rem; border-bottom:1px solid #e0e2e8; }
.admin-publication { display:flex; flex-wrap:wrap; align-items:center; gap:1rem; padding:1.25rem 0; margin-bottom:1rem; border-bottom:1px solid #e0e2e8; }
.admin-publication p { flex:1 1 20rem; margin:0; }
.admin-publication small { flex-basis:100%; }
@media(max-width:600px) { .admin-publication .button-primary { width:100%; } }
</style>
