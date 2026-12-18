<template>
  <article class="property-card">
    <router-link :to="'/imovel/' + encodeURIComponent(imovel.id)" class="property-photo" :aria-label="'Ver fotos e detalhes de ' + (imovel.nome || 'imóvel')">
      <img :src="imovel.foto || fallbackImage" :alt="imovel.nome || 'Imagem do imóvel'" loading="lazy" width="600" height="400" @error="onImageError" />
      <FaixaMarca :marca="imovel.marca" />
      <span class="photo-link-hint">Conhecer imóvel <ArrowUpRight :size="16" aria-hidden="true" /></span>
    </router-link>
    <div class="property-content">
      <h3>{{ imovel.nome || 'Imóvel disponível' }}</h3>
      <p class="property-price"><span>A partir de</span>{{ formattedPrice }}</p>
      <div class="property-facts">
        <span><BedDouble :size="18" aria-hidden="true" />Quartos: {{ imovel.quartos ?? 'N/D' }}</span>
        <span><Maximize :size="18" aria-hidden="true" />{{ areaTratada }}</span>
        <span><CarFront :size="18" aria-hidden="true" />{{ temGaragem ? 'Com garagem' : 'Sem garagem' }}</span>
        <span><Bath :size="18" aria-hidden="true" />{{ propertyFlag(imovel.suite) ? 'Com suíte' : 'Sem suíte' }}</span>
      </div>
      <span v-if="loading" class="property-action" aria-disabled="true">Carregando...</span>
      <router-link v-else :to="'/imovel/' + encodeURIComponent(imovel.id)" class="property-action" :aria-label="'Ver detalhes do imóvel ' + (imovel.nome || '')">Ver detalhes <ArrowUpRight :size="19" aria-hidden="true" /></router-link>
    </div>
  </article>
</template>
<script setup>
import { propertyFlag } from '../../shared/propertyFlags.js'
import { computed } from 'vue'
import { formatPropertyPrice, formatPropertyArea } from '../utils/propertyFormat.js'
import { BedDouble, Maximize, CarFront, Bath, ArrowUpRight } from 'lucide-vue-next'
import FaixaMarca from './FaixaMarca.vue'
const props = defineProps({ imovel: { type: Object, required: true }, loading: { type: Boolean, default: false } })
const fallbackImage = '/default-placeholder.jpg'
const temGaragem = computed(() => propertyFlag(props.imovel.vagaGaragem ?? props.imovel.garagem))
const formattedPrice = computed(() => formatPropertyPrice(props.imovel.preco))
const areaTratada = computed(() => formatPropertyArea(props.imovel) ?? 'Área sob consulta')
function onImageError(event) { event.target.onerror = null; if (!event.target.src.endsWith(fallbackImage)) event.target.src = fallbackImage }
</script>
