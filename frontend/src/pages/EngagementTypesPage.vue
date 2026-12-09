<template>
  <q-page padding>
    <div class="row items-center justify-between q-mb-lg">
      <div>
        <h4 class="q-ma-none">{{ t('engagementTypes.title') }}</h4>
        <p class="text-grey-7 q-mb-none">{{ t('engagementTypes.subtitle') }}</p>
      </div>
      <q-btn
        color="primary"
        icon="add"
        :label="t('engagementTypes.new')"
        @click="openCreateDialog"
      />
    </div>

    <!-- Lista de tipos -->
    <q-list bordered separator class="rounded-borders" v-if="typesStore.types.length">
      <q-item v-for="et in typesStore.types" :key="et._id">
        <q-item-section avatar>
          <q-icon name="category" color="primary" />
        </q-item-section>

        <q-item-section>
          <q-item-label class="text-weight-medium">
            {{ et.name }}
            <q-badge v-if="et.isDefault" color="green" label="Default" class="q-ml-sm" />
          </q-item-label>
          <q-item-label caption>{{ et.description || t('engagementTypes.noDescription') }}</q-item-label>
          <q-item-label caption class="q-mt-xs">
            <q-badge
              v-for="tab in et.tabs"
              :key="tab.key"
              outline
              color="grey-7"
              class="q-mr-xs"
            >
              <q-icon :name="tab.icon || 'tab'" size="12px" class="q-mr-xs" />
              {{ tab.label }}
            </q-badge>
          </q-item-label>
          <q-item-label caption class="q-mt-xs" v-if="et.customFields?.length">
            <q-icon name="tune" size="14px" class="q-mr-xs" />
            {{ et.customFields.length }} {{ t('engagementTypes.customFieldsCount') }}
          </q-item-label>
        </q-item-section>

        <q-item-section side>
          <div class="row q-gutter-xs">
            <q-btn flat round dense icon="edit" color="primary" @click="openEditDialog(et)" />
            <q-btn flat round dense icon="delete" color="negative" @click="confirmDelete(et)" />
          </div>
        </q-item-section>
      </q-item>
    </q-list>

    <!-- Estado vacío -->
    <q-card flat bordered class="text-center q-pa-xl" v-else-if="!typesStore.loading">
      <q-icon name="category" size="64px" color="grey-4" />
      <p class="text-grey-6 q-mt-md">{{ t('engagementTypes.empty') }}</p>
      <q-btn color="primary" :label="t('engagementTypes.createFirst')" @click="openCreateDialog" />
    </q-card>

    <q-inner-loading :showing="typesStore.loading" />

    <!-- Dialog Crear/Editar -->
    <q-dialog v-model="dialog" persistent maximized>
      <q-card style="max-width: 800px; width: 100%;">
        <q-card-section>
          <div class="text-h6">{{ isEditing ? t('engagementTypes.editType') : t('engagementTypes.newType') }}</div>
        </q-card-section>

        <q-card-section class="q-gutter-md" style="max-height: 80vh; overflow-y: auto;">
          <q-input
            v-model="form.name"
            :label="t('common.name') + ' *'"
            outlined
            :rules="[val => !!val || t('common.required')]"
          />

          <q-input
            v-model="form.description"
            :label="t('common.description')"
            outlined
            type="textarea"
            autogrow
          />

          <q-toggle
            v-model="form.isDefault"
            :label="t('engagementTypes.defaultType')"
          />

          <!-- Configuración de pestañas -->
          <div class="text-subtitle1 text-weight-medium q-mt-md">
            {{ t('engagementTypes.tabs') }}
            <q-btn flat dense round icon="add_circle" color="primary" @click="addTab" class="q-ml-sm" />
          </div>

          <div v-if="!form.tabs.length" class="text-grey-6 text-center q-pa-md">
            {{ t('engagementTypes.addAtLeastOneTab') }}
          </div>

          <q-card
            v-for="(tab, index) in form.tabs"
            :key="index"
            flat
            bordered
            class="q-pa-md q-mb-sm"
          >
            <div class="row items-center justify-between q-mb-sm">
              <span class="text-caption text-grey-7">{{ t('engagementTypes.tabNumber', { n: index + 1 }) }}</span>
              <div class="row q-gutter-xs">
                <q-btn
                  flat round dense icon="arrow_upward" size="sm"
                  :disable="index === 0"
                  @click="moveTab(index, -1)"
                />
                <q-btn
                  flat round dense icon="arrow_downward" size="sm"
                  :disable="index === form.tabs.length - 1"
                  @click="moveTab(index, 1)"
                />
                <q-btn
                  flat round dense icon="close" size="sm" color="negative"
                  @click="removeTab(index)"
                />
              </div>
            </div>

            <div class="row q-col-gutter-md">
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="tab.label"
                  :label="t('engagementTypes.tabLabel') + ' *'"
                  outlined
                  dense
                  @update:model-value="autoKey(tab)"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="tab.key"
                  :label="t('engagementTypes.tabKey') + ' *'"
                  outlined
                  dense
                  :hint="t('engagementTypes.tabKeyHint')"
                  :rules="[val => /^[a-z0-9_]+$/.test(val) || t('engagementTypes.tabKeyInvalid')]"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="tab.icon"
                  :label="t('engagementTypes.tabIcon')"
                  outlined
                  dense
                  :placeholder="t('engagementTypes.tabIconHint')"
                >
                  <template #prepend>
                    <q-icon :name="tab.icon || 'tab'" />
                  </template>
                </q-input>
              </div>
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="tab.type"
                  :label="t('engagementTypes.tabType')"
                  outlined
                  dense
                  :options="tabTypeOptions"
                  emit-value
                  map-options
                />
              </div>
            </div>
          </q-card>

          <!-- Configuración de campos personalizados -->
          <q-separator class="q-my-md" />
          <div class="text-subtitle1 text-weight-medium">
            {{ t('engagementTypes.customFields') }}
            <q-btn flat dense round icon="add_circle" color="primary" @click="addCustomField" class="q-ml-sm" />
          </div>
          <p class="text-caption text-grey-6 q-mb-sm">
            {{ t('engagementTypes.customFieldsHint') }}
          </p>

          <div v-if="!form.customFields.length" class="text-grey-6 text-center q-pa-md">
            {{ t('engagementTypes.noCustomFields') }}
          </div>

          <q-card
            v-for="(cf, cfIdx) in form.customFields"
            :key="'cf-' + cfIdx"
            flat
            bordered
            class="q-pa-md q-mb-sm"
          >
            <div class="row items-center justify-between q-mb-sm">
              <span class="text-caption text-grey-7">
                {{ t('engagementTypes.fieldNumber', { n: cfIdx + 1 }) }}
                <q-badge v-if="cf.templateTag || cf.key" outline color="deep-purple" class="q-ml-xs">
                  {{'{'}}{{ cf.templateTag || cf.key }}{{'}'}}
                </q-badge>
              </span>
              <div class="row q-gutter-xs">
                <q-btn
                  flat round dense icon="arrow_upward" size="sm"
                  :disable="cfIdx === 0"
                  @click="moveCustomField(cfIdx, -1)"
                />
                <q-btn
                  flat round dense icon="arrow_downward" size="sm"
                  :disable="cfIdx === form.customFields.length - 1"
                  @click="moveCustomField(cfIdx, 1)"
                />
                <q-btn
                  flat round dense icon="close" size="sm" color="negative"
                  @click="removeCustomField(cfIdx)"
                />
              </div>
            </div>

            <div class="row q-col-gutter-md">
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="cf.label"
                  :label="t('engagementTypes.fieldLabel') + ' *'"
                  outlined
                  dense
                  @update:model-value="autoFieldKey(cf)"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="cf.key"
                  :label="t('engagementTypes.fieldKey') + ' *'"
                  outlined
                  dense
                  :hint="t('engagementTypes.tabKeyHint')"
                  :rules="[val => /^[a-z0-9_]+$/.test(val) || t('engagementTypes.tabKeyInvalid')]"
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-select
                  v-model="cf.fieldType"
                  :label="t('engagementTypes.fieldType')"
                  outlined
                  dense
                  :options="fieldTypeOptions"
                  emit-value
                  map-options
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model="cf.templateTag"
                  :label="t('engagementTypes.fieldTag')"
                  outlined
                  dense
                  :placeholder="cf.key || 'auto = key'"
                  :hint="t('engagementTypes.fieldTagHint')"
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-select
                  v-model="cf.section"
                  :label="t('engagementTypes.fieldSection')"
                  outlined
                  dense
                  :options="sectionOptions"
                  emit-value
                  map-options
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="cf.tabKey"
                  :label="t('engagementTypes.fieldTab')"
                  outlined
                  dense
                  clearable
                  :options="tabKeyOptions"
                  emit-value
                  map-options
                />
              </div>
              <div class="col-6 col-sm-3">
                <q-toggle
                  v-model="cf.required"
                  :label="t('engagementTypes.fieldRequired')"
                  dense
                />
              </div>
              <div class="col-12" v-if="cf.fieldType === 'select'">
                <q-input
                  v-model="cf.optionsText"
                  :label="t('engagementTypes.fieldOptions')"
                  outlined
                  dense
                  :hint="t('engagementTypes.fieldOptionsHint')"
                />
              </div>
              <div class="col-12">
                <q-input
                  v-model="cf.description"
                  :label="t('engagementTypes.fieldHintLabel')"
                  outlined
                  dense
                />
              </div>
            </div>
          </q-card>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat :label="t('common.cancel')" @click="dialog = false" />
          <q-btn
            color="primary"
            :label="isEditing ? t('engagementTypes.saveChanges') : t('engagementTypes.createType')"
            :loading="saving"
            :disable="!form.name || !form.tabs.length"
            @click="save"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useEngagementTypesStore } from '../stores/engagementTypes'

const { t } = useI18n()
const $q = useQuasar()
const typesStore = useEngagementTypesStore()

const dialog = ref(false)
const isEditing = ref(false)
const editingId = ref(null)
const saving = ref(false)

const form = reactive({
  name: '',
  description: '',
  isDefault: false,
  tabs: [],
  customFields: []
})

const tabTypeOptions = computed(() => [
  { label: t('engagementTypes.tabTypes.findings'), value: 'findings' },
  { label: t('engagementTypes.tabTypes.notes'), value: 'notes' }
])

const fieldTypeOptions = computed(() => [
  { label: t('engagementTypes.fieldTypes.text'), value: 'text' },
  { label: t('engagementTypes.fieldTypes.textarea'), value: 'textarea' },
  { label: t('engagementTypes.fieldTypes.richtext'), value: 'richtext' },
  { label: t('engagementTypes.fieldTypes.select'), value: 'select' },
  { label: t('engagementTypes.fieldTypes.number'), value: 'number' },
  { label: t('engagementTypes.fieldTypes.checkbox'), value: 'checkbox' }
])

const sectionOptions = computed(() => [
  { label: t('engagementTypes.fieldSections.custom'), value: 'custom' },
  { label: t('engagementTypes.fieldSections.general'), value: 'general' },
  { label: t('engagementTypes.fieldSections.redteam'), value: 'redteam' },
  { label: t('engagementTypes.fieldSections.blueteam'), value: 'blueteam' }
])

const tabKeyOptions = computed(() =>
  form.tabs
    .filter(t => t.key && t.label)
    .map(t => ({ label: t.label, value: t.key }))
)

function resetForm () {
  form.name = ''
  form.description = ''
  form.isDefault = false
  form.tabs = []
  form.customFields = []
}

function openCreateDialog () {
  resetForm()
  isEditing.value = false
  editingId.value = null
  dialog.value = true
}

function openEditDialog (et) {
  form.name = et.name
  form.description = et.description || ''
  form.isDefault = et.isDefault || false
  form.tabs = (et.tabs || []).map(t => ({
    key: t.key || '',
    label: t.label || '',
    icon: t.icon || 'tab',
    type: t.type || 'findings',
    order: t.order ?? 0
  }))
  form.customFields = (et.customFields || []).map(cf => ({
    key: cf.key || '',
    label: cf.label || '',
    fieldType: cf.fieldType || 'text',
    templateTag: cf.templateTag || '',
    tabKey: cf.tabKey || '',
    section: cf.section || 'custom',
    order: cf.order ?? 0,
    required: cf.required || false,
    optionsText: (cf.options || []).join(', '),
    description: cf.description || ''
  }))
  isEditing.value = true
  editingId.value = et._id
  dialog.value = true
}

function addTab () {
  form.tabs.push({
    key: '',
    label: '',
    icon: 'tab',
    type: 'findings',
    order: form.tabs.length
  })
}

function removeTab (index) {
  form.tabs.splice(index, 1)
  form.tabs.forEach((t, i) => { t.order = i })
}

function moveTab (index, direction) {
  const newIndex = index + direction
  const temp = form.tabs[index]
  form.tabs[index] = form.tabs[newIndex]
  form.tabs[newIndex] = temp
  form.tabs.forEach((t, i) => { t.order = i })
}

function autoKey (tab) {
  if (!isEditing.value || !tab.key) {
    tab.key = slugify(tab.label)
  }
}

function addCustomField () {
  form.customFields.push({
    key: '',
    label: '',
    fieldType: 'text',
    templateTag: '',
    tabKey: '',
    section: 'custom',
    order: form.customFields.length,
    required: false,
    optionsText: '',
    description: ''
  })
}

function removeCustomField (index) {
  form.customFields.splice(index, 1)
  form.customFields.forEach((cf, i) => { cf.order = i })
}

function moveCustomField (index, direction) {
  const newIndex = index + direction
  const temp = form.customFields[index]
  form.customFields[index] = form.customFields[newIndex]
  form.customFields[newIndex] = temp
  form.customFields.forEach((cf, i) => { cf.order = i })
}

function autoFieldKey (cf) {
  if (!isEditing.value || !cf.key) {
    cf.key = slugify(cf.label)
    if (!cf.templateTag) {
      cf.templateTag = cf.key
    }
  }
}

function slugify (text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

async function save () {
  saving.value = true
  try {
    const payload = {
      name: form.name,
      description: form.description,
      isDefault: form.isDefault,
      tabs: form.tabs.map((t, i) => ({
        key: t.key,
        label: t.label,
        icon: t.icon || 'tab',
        type: t.type,
        order: i
      })),
      customFields: form.customFields.map((cf, i) => ({
        key: cf.key,
        label: cf.label,
        fieldType: cf.fieldType,
        templateTag: cf.templateTag || cf.key,
        tabKey: cf.tabKey || '',
        section: cf.section,
        order: i,
        required: cf.required,
        options: cf.fieldType === 'select'
          ? (cf.optionsText || '').split(',').map(s => s.trim()).filter(Boolean)
          : [],
        description: cf.description || ''
      }))
    }

    if (isEditing.value) {
      await typesStore.update(editingId.value, payload)
      $q.notify({ type: 'positive', message: t('engagementTypes.updated') })
    } else {
      await typesStore.create(payload)
      $q.notify({ type: 'positive', message: t('engagementTypes.created') })
    }
    dialog.value = false
  } catch (err) {
    const msg = err?.error || err?.message || (typeof err === 'string' ? err : t('errors.updating'))
    $q.notify({ type: 'negative', message: msg })
    console.error('Error guardando tipo:', err)
  } finally {
    saving.value = false
  }
}

function confirmDelete (et) {
  $q.dialog({
    title: t('engagementTypes.confirmDelete'),
    message: t('engagementTypes.confirmDeleteMsg', { name: et.name }),
    cancel: true,
    persistent: true
  }).onOk(async () => {
    try {
      await typesStore.remove(et._id)
      $q.notify({ type: 'positive', message: t('engagementTypes.deleted') })
    } catch (err) {
      $q.notify({ type: 'negative', message: err.error || t('errors.deleting') })
    }
  })
}

onMounted(() => {
  typesStore.fetchTypes()
})
</script>
