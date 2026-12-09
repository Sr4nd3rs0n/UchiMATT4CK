<template>
  <div class="rich-editor" :class="{ 'rich-editor--focused': isFocused }">
    <label v-if="label" class="rich-editor__label">{{ label }}</label>

    <!-- Toolbar -->
    <div v-if="editor" class="rich-editor__toolbar">
      <!-- Formato de texto -->
      <q-btn-group flat dense>
        <q-btn
          flat dense icon="format_bold" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('bold') }"
          @click="editor.chain().focus().toggleBold().run()"
        ><q-tooltip>Negrita</q-tooltip></q-btn>
        <q-btn
          flat dense icon="format_italic" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('italic') }"
          @click="editor.chain().focus().toggleItalic().run()"
        ><q-tooltip>Cursiva</q-tooltip></q-btn>
        <q-btn
          flat dense icon="format_underlined" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('underline') }"
          @click="editor.chain().focus().toggleUnderline().run()"
        ><q-tooltip>Subrayado</q-tooltip></q-btn>
        <q-btn
          flat dense icon="strikethrough_s" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('strike') }"
          @click="editor.chain().focus().toggleStrike().run()"
        ><q-tooltip>Tachado</q-tooltip></q-btn>
        <q-btn
          flat dense icon="format_color_fill" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('highlight') }"
          @click="editor.chain().focus().toggleHighlight().run()"
        ><q-tooltip>Resaltar</q-tooltip></q-btn>
      </q-btn-group>

      <q-separator vertical class="q-mx-xs" />

      <!-- Encabezados -->
      <q-btn-group flat dense>
        <q-btn
          flat dense size="sm" label="H2"
          :class="{ 'bg-grey-4': editor.isActive('heading', { level: 2 }) }"
          @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"
        ><q-tooltip>Encabezado 2</q-tooltip></q-btn>
        <q-btn
          flat dense size="sm" label="H3"
          :class="{ 'bg-grey-4': editor.isActive('heading', { level: 3 }) }"
          @click="editor.chain().focus().toggleHeading({ level: 3 }).run()"
        ><q-tooltip>Encabezado 3</q-tooltip></q-btn>
      </q-btn-group>

      <q-separator vertical class="q-mx-xs" />

      <!-- Listas -->
      <q-btn-group flat dense>
        <q-btn
          flat dense icon="format_list_bulleted" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('bulletList') }"
          @click="editor.chain().focus().toggleBulletList().run()"
        ><q-tooltip>Lista</q-tooltip></q-btn>
        <q-btn
          flat dense icon="format_list_numbered" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('orderedList') }"
          @click="editor.chain().focus().toggleOrderedList().run()"
        ><q-tooltip>Lista numerada</q-tooltip></q-btn>
      </q-btn-group>

      <q-separator vertical class="q-mx-xs" />

      <!-- Bloques -->
      <q-btn-group flat dense>
        <q-btn
          flat dense icon="code" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('codeBlock') }"
          @click="editor.chain().focus().toggleCodeBlock().run()"
        ><q-tooltip>Bloque de código</q-tooltip></q-btn>
        <q-btn
          flat dense icon="format_quote" size="sm"
          :class="{ 'bg-grey-4': editor.isActive('blockquote') }"
          @click="editor.chain().focus().toggleBlockquote().run()"
        ><q-tooltip>Cita</q-tooltip></q-btn>
        <q-btn
          flat dense icon="horizontal_rule" size="sm"
          @click="editor.chain().focus().setHorizontalRule().run()"
        ><q-tooltip>Línea horizontal</q-tooltip></q-btn>
      </q-btn-group>

      <q-separator vertical class="q-mx-xs" />

      <!-- Tabla -->
      <q-btn-group flat dense>
        <q-btn
          flat dense icon="table_chart" size="sm"
          @click="insertTable"
        ><q-tooltip>Insertar tabla</q-tooltip></q-btn>
        <template v-if="editor.isActive('table')">
          <q-btn flat dense icon="add" size="sm" @click="editor.chain().focus().addColumnAfter().run()">
            <q-tooltip>Añadir columna</q-tooltip>
          </q-btn>
          <q-btn flat dense icon="table_rows" size="sm" @click="editor.chain().focus().addRowAfter().run()">
            <q-tooltip>Añadir fila</q-tooltip>
          </q-btn>
          <q-btn flat dense icon="delete_sweep" size="sm" color="red" @click="editor.chain().focus().deleteTable().run()">
            <q-tooltip>Eliminar tabla</q-tooltip>
          </q-btn>
        </template>
      </q-btn-group>

      <q-separator vertical class="q-mx-xs" />

      <!-- Imagen -->
      <q-btn-group flat dense>
        <q-btn
          flat dense icon="image" size="sm"
          @click="triggerImageUpload"
          :loading="uploading"
        ><q-tooltip>Insertar imagen (o pega con Ctrl+V)</q-tooltip></q-btn>
      </q-btn-group>

      <q-space />

      <!-- Deshacer/Rehacer -->
      <q-btn-group flat dense>
        <q-btn
          flat dense icon="undo" size="sm"
          :disable="!editor.can().undo()"
          @click="editor.chain().focus().undo().run()"
        />
        <q-btn
          flat dense icon="redo" size="sm"
          :disable="!editor.can().redo()"
          @click="editor.chain().focus().redo().run()"
        />
      </q-btn-group>
    </div>

    <!-- Editor -->
    <editor-content :editor="editor" class="rich-editor__content" />

    <!-- Input oculto para seleccionar archivo -->
    <input
      ref="imageInput"
      type="file"
      accept="image/*"
      style="display: none"
      @change="onFileSelected"
    />

    <div v-if="hint" class="rich-editor__hint">{{ hint }}</div>
  </div>
</template>

<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import { useQuasar } from 'quasar'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { TableCell } from '@tiptap/extension-table-cell'
import { TableHeader } from '@tiptap/extension-table-header'
import Placeholder from '@tiptap/extension-placeholder'
import { CustomImage } from './tiptap/custom-image'
import { api } from '../boot/axios'

const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, default: '' },
  hint: { type: String, default: '' },
  placeholder: { type: String, default: 'Escribe aquí...' }
})

const emit = defineEmits(['update:modelValue'])
const $q = useQuasar()

const isFocused = ref(false)
const uploading = ref(false)
const imageInput = ref(null)

async function uploadImage(dataUrl, fileName) {
  uploading.value = true
  try {
    const { data } = await api.post('/images', {
      value: dataUrl,
      name: fileName || ''
    })
    return data
  } catch (err) {
    $q.notify({ type: 'negative', message: 'Error subiendo imagen: ' + (err.response?.data?.error || err.message) })
    throw err
  } finally {
    uploading.value = false
  }
}

const editor = useEditor({
  content: props.modelValue,
  extensions: [
    StarterKit.configure({
      heading: { levels: [2, 3] }
    }),
    Highlight.configure({ multicolor: false }),
    Table.configure({ resizable: true }),
    TableRow,
    TableCell,
    TableHeader,
    Placeholder.configure({
      placeholder: props.placeholder
    }),
    CustomImage.configure({
      uploadImage,
      allowBase64: true
    })
  ],
  onUpdate: ({ editor: ed }) => {
    emit('update:modelValue', ed.getHTML())
  },
  onFocus: () => { isFocused.value = true },
  onBlur: () => { isFocused.value = false }
})

watch(() => props.modelValue, (val) => {
  if (editor.value && val !== editor.value.getHTML()) {
    editor.value.commands.setContent(val, false)
  }
})

function insertTable() {
  editor.value.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
}

function triggerImageUpload() {
  imageInput.value?.click()
}

function onFileSelected(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    $q.notify({ type: 'warning', message: 'Solo se permiten imágenes' })
    return
  }

  const reader = new FileReader()
  reader.onload = async () => {
    try {
      const result = await uploadImage(reader.result, file.name)
      editor.value
        .chain()
        .focus()
        .setImage({ src: result._id, alt: '', width: 'large' })
        .run()
    } catch {
      // notification already shown by uploadImage
    }
  }
  reader.readAsDataURL(file)
  event.target.value = ''
}

onBeforeUnmount(() => {
  editor.value?.destroy()
})
</script>

<style>
.rich-editor {
  border: 1px solid rgba(0, 0, 0, 0.24);
  border-radius: 4px;
  transition: border-color 0.2s;
}

.rich-editor--focused {
  border-color: var(--q-primary);
  border-width: 2px;
}

.rich-editor__label {
  display: block;
  font-size: 0.75rem;
  color: rgba(0, 0, 0, 0.6);
  padding: 8px 12px 0;
}

.rich-editor__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  padding: 4px 8px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.12);
  background: #fafafa;
  gap: 2px;
}

.rich-editor__content {
  padding: 8px 12px;
  min-height: 150px;
  max-height: 500px;
  overflow-y: auto;
}

.rich-editor__content .tiptap {
  outline: none;
  min-height: 130px;
}

.rich-editor__content .tiptap p.is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  float: left;
  color: rgba(0, 0, 0, 0.3);
  pointer-events: none;
  height: 0;
}

.rich-editor__hint {
  font-size: 0.75rem;
  color: rgba(0, 0, 0, 0.5);
  padding: 4px 12px 8px;
}

/* Estilos del contenido */
.rich-editor__content .tiptap h2 {
  font-size: 1.3em;
  font-weight: 600;
  margin: 1em 0 0.5em;
  color: #333;
}

.rich-editor__content .tiptap h3 {
  font-size: 1.1em;
  font-weight: 600;
  margin: 0.8em 0 0.4em;
  color: #555;
}

.rich-editor__content .tiptap p {
  margin: 0.4em 0;
}

.rich-editor__content .tiptap ul,
.rich-editor__content .tiptap ol {
  padding-left: 1.5em;
  margin: 0.4em 0;
}

.rich-editor__content .tiptap blockquote {
  border-left: 3px solid var(--q-primary);
  padding-left: 1em;
  margin: 0.5em 0;
  color: #666;
}

.rich-editor__content .tiptap pre {
  background: #1e1e1e;
  color: #d4d4d4;
  padding: 12px 16px;
  border-radius: 6px;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 0.9em;
  overflow-x: auto;
  margin: 0.5em 0;
}

.rich-editor__content .tiptap code {
  background: color-mix(in srgb, var(--q-primary) 10%, transparent);
  color: var(--q-primary);
  padding: 2px 4px;
  border-radius: 3px;
  font-size: 0.9em;
}

.rich-editor__content .tiptap pre code {
  background: none;
  color: inherit;
  padding: 0;
}

.rich-editor__content .tiptap mark {
  background: #fff59d;
  padding: 1px 2px;
  border-radius: 2px;
}

/* Tablas */
.rich-editor__content .tiptap table {
  border-collapse: collapse;
  width: 100%;
  margin: 0.5em 0;
}

.rich-editor__content .tiptap table th,
.rich-editor__content .tiptap table td {
  border: 1px solid #ccc;
  padding: 6px 10px;
  min-width: 60px;
  vertical-align: top;
}

.rich-editor__content .tiptap table th {
  background: #f5f5f5;
  font-weight: 600;
  color: #333;
}

.rich-editor__content .tiptap table td {
  background: #fff;
}

.rich-editor__content .tiptap table .selectedCell {
  background: rgba(0, 0, 0, 0.08);
}

.rich-editor__content .tiptap hr {
  border: none;
  border-top: 2px solid #e0e0e0;
  margin: 1em 0;
}
</style>
