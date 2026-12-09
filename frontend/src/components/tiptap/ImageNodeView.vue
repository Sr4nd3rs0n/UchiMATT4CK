<template>
  <node-view-wrapper class="custom-image-wrapper">
    <div
      class="custom-image"
      :class="[`width-${node.attrs.width || 'large'}`, { 'is-selected': selected }]"
    >
      <img
        v-if="imageSrc"
        :src="imageSrc"
        :alt="node.attrs.alt || ''"
        @click="selectNode"
        draggable="false"
      />
      <div v-else class="image-placeholder" @click="selectNode">
        Cargando imagen…
      </div>

      <!-- Controles de tamaño -->
      <div v-if="selected && editor.isEditable" class="image-controls">
        <button
          type="button"
          :class="{ active: node.attrs.width === 'small' }"
          @click.stop="setWidth('small')"
          title="Pequeño (50%)"
        >S</button>
        <button
          type="button"
          :class="{ active: node.attrs.width === 'medium' }"
          @click.stop="setWidth('medium')"
          title="Mediano (75%)"
        >M</button>
        <button
          type="button"
          :class="{ active: node.attrs.width === 'large' }"
          @click.stop="setWidth('large')"
          title="Grande (100%)"
        >L</button>
      </div>

      <!-- Caption editable -->
      <div v-if="selected && editor.isEditable" class="image-caption-edit">
        <input
          type="text"
          :value="node.attrs.alt"
          placeholder="Pie de imagen..."
          @input="updateCaption($event.target.value)"
          @keydown.enter.prevent
        />
      </div>
      <div v-else-if="node.attrs.alt" class="image-caption-display">
        {{ node.attrs.alt }}
      </div>
    </div>
  </node-view-wrapper>
</template>

<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import { nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { api } from '../../boot/axios'

const props = defineProps(nodeViewProps)

const imageSrc = ref('')
let currentBlobUrl = null

function revokeBlobUrl() {
  if (currentBlobUrl) {
    URL.revokeObjectURL(currentBlobUrl)
    currentBlobUrl = null
  }
}

async function loadImage(src) {
  if (!src) { imageSrc.value = ''; return }
  if (src.startsWith('data:') || src.startsWith('http') || src.startsWith('/')) {
    imageSrc.value = src
    return
  }
  try {
    const { data } = await api.get(`/images/${src}/raw`, { responseType: 'blob' })
    revokeBlobUrl()
    currentBlobUrl = URL.createObjectURL(data)
    imageSrc.value = currentBlobUrl
  } catch (err) {
    console.error('Error loading image:', err)
    imageSrc.value = ''
  }
}

watch(() => props.node.attrs.src, (src) => loadImage(src), { immediate: true })

onBeforeUnmount(() => revokeBlobUrl())

function selectNode() {
  props.editor.commands.setNodeSelection(props.getPos())
}

function setWidth(w) {
  props.updateAttributes({ width: w })
}

function updateCaption(val) {
  props.updateAttributes({ alt: val })
}
</script>

<style scoped>
.custom-image-wrapper {
  display: flex;
  justify-content: center;
  margin: 8px 0;
}

.custom-image {
  position: relative;
  display: inline-block;
  max-width: 100%;
  transition: outline 0.15s;
  border-radius: 4px;
}

.custom-image.is-selected {
  outline: 2px solid #7b1fa2;
  outline-offset: 2px;
}

.custom-image.width-small { width: 50%; }
.custom-image.width-medium { width: 75%; }
.custom-image.width-large { width: 100%; }

.custom-image img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 4px;
  cursor: pointer;
}

.image-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 200px;
  height: 120px;
  background: #f5f0fa;
  border: 2px dashed #ccc;
  border-radius: 4px;
  color: #999;
  font-size: 0.85rem;
  cursor: pointer;
}

.image-controls {
  display: flex;
  gap: 4px;
  justify-content: center;
  margin-top: 6px;
}

.image-controls button {
  padding: 2px 10px;
  border: 1px solid #ccc;
  border-radius: 3px;
  background: #fff;
  cursor: pointer;
  font-size: 0.75rem;
  font-weight: 600;
  color: #555;
  transition: all 0.15s;
}

.image-controls button:hover {
  background: #f5f0fa;
  border-color: #7b1fa2;
}

.image-controls button.active {
  background: #7b1fa2;
  color: #fff;
  border-color: #7b1fa2;
}

.image-caption-edit input {
  display: block;
  width: 100%;
  margin-top: 4px;
  padding: 4px 8px;
  border: 1px solid #ddd;
  border-radius: 3px;
  font-size: 0.8rem;
  color: #555;
  text-align: center;
  outline: none;
}

.image-caption-edit input:focus {
  border-color: #7b1fa2;
}

.image-caption-display {
  text-align: center;
  font-size: 0.8rem;
  color: #777;
  font-style: italic;
  margin-top: 4px;
}
</style>
