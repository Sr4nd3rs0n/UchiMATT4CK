<template>
  <div class="row q-col-gutter-md">
    <template v-for="field in sortedFields" :key="field.key">
      <!-- Text -->
      <div :class="colClass(field)" v-if="field.fieldType === 'text'">
        <q-input
          :model-value="values[field.key] || ''"
          @update:model-value="val => onUpdate(field.key, val)"
          :label="field.label + (field.required ? ' *' : '')"
          outlined
          :hint="field.description || undefined"
          :rules="field.required ? [val => !!val || 'Requerido'] : undefined"
        />
      </div>

      <!-- Textarea -->
      <div class="col-12" v-else-if="field.fieldType === 'textarea'">
        <q-input
          :model-value="values[field.key] || ''"
          @update:model-value="val => onUpdate(field.key, val)"
          :label="field.label + (field.required ? ' *' : '')"
          outlined
          type="textarea"
          autogrow
          :hint="field.description || undefined"
          :rules="field.required ? [val => !!val || 'Requerido'] : undefined"
        />
      </div>

      <!-- RichText -->
      <div class="col-12" v-else-if="field.fieldType === 'richtext'">
        <RichTextEditor
          :model-value="values[field.key] || ''"
          @update:model-value="val => onUpdate(field.key, val)"
          :label="field.label + (field.required ? ' *' : '')"
          :hint="field.description || undefined"
        />
      </div>

      <!-- Select -->
      <div :class="colClass(field)" v-else-if="field.fieldType === 'select'">
        <q-select
          :model-value="values[field.key] || null"
          @update:model-value="val => onUpdate(field.key, val)"
          :label="field.label + (field.required ? ' *' : '')"
          outlined
          clearable
          :options="field.options || []"
          :hint="field.description || undefined"
          :rules="field.required ? [val => !!val || 'Requerido'] : undefined"
        />
      </div>

      <!-- Number -->
      <div :class="colClass(field)" v-else-if="field.fieldType === 'number'">
        <q-input
          :model-value="values[field.key] ?? ''"
          @update:model-value="val => onUpdate(field.key, val === '' ? null : Number(val))"
          :label="field.label + (field.required ? ' *' : '')"
          outlined
          type="number"
          :hint="field.description || undefined"
          :rules="field.required ? [val => val != null && val !== '' || 'Requerido'] : undefined"
        />
      </div>

      <!-- Checkbox -->
      <div :class="colClass(field)" v-else-if="field.fieldType === 'checkbox'">
        <q-toggle
          :model-value="!!values[field.key]"
          @update:model-value="val => onUpdate(field.key, val)"
          :label="field.label"
        />
        <div v-if="field.description" class="text-caption text-grey-6">{{ field.description }}</div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import RichTextEditor from './RichTextEditor.vue'

const props = defineProps({
  fields: {
    type: Array,
    required: true
  },
  values: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['update:field'])

function onUpdate (key, val) {
  emit('update:field', key, val)
}

const sortedFields = computed(() =>
  [...props.fields].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
)

function colClass (field) {
  if (field.fieldType === 'checkbox') return 'col-12 col-md-4'
  if (field.fieldType === 'number') return 'col-12 col-md-4'
  if (field.fieldType === 'select') return 'col-12 col-md-6'
  return 'col-12 col-md-6'
}
</script>
