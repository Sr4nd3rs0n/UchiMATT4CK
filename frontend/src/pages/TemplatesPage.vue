<template>
  <q-page padding>
    <div class="row items-center justify-between q-mb-lg">
      <h5 class="q-my-none">{{ t('templates.title') }}</h5>
      <q-btn
        color="primary"
        icon="upload"
        :label="t('templates.upload')"
        @click="showUpload = true"
      />
    </div>

    <!-- Loading -->
    <div v-if="loading" class="text-center q-pa-xl">
      <q-spinner-dots size="40px" color="primary" />
      <div class="q-mt-sm text-grey">{{ t('templates.loadingMsg') }}</div>
    </div>

    <!-- Sin plantillas -->
    <q-banner v-else-if="!templates.length" class="bg-grey-2 text-grey-8 q-mb-md" rounded>
      <template #avatar>
        <q-icon name="description" color="grey" />
      </template>
      {{ t('templates.empty') }}
    </q-banner>

    <!-- Lista de plantillas -->
    <q-list v-else bordered separator class="rounded-borders">
      <q-item v-for="tpl in templates" :key="tpl._id">
        <q-item-section avatar>
          <q-icon
            :name="tpl.isDefault ? 'star' : 'description'"
            :color="tpl.isDefault ? 'amber' : 'grey'"
            size="sm"
          />
        </q-item-section>

        <q-item-section>
          <q-item-label>
            {{ tpl.name }}
            <q-badge v-if="tpl.isDefault" color="amber-8" class="q-ml-sm">Default</q-badge>
            <q-badge :color="langColor(tpl.language)" class="q-ml-sm">{{ tpl.language?.toUpperCase() }}</q-badge>
            <q-badge v-if="tpl.imageBorder" color="grey-8" class="q-ml-sm">
              <q-icon name="border_style" size="xs" class="q-mr-xs" />
              Borde #{{ tpl.imageBorder }}
            </q-badge>
          </q-item-label>
          <q-item-label caption>
            {{ tpl.description || t('templates.noDescription') }}
          </q-item-label>
          <q-item-label caption class="q-mt-xs">
            {{ t('templates.uploadedBy') }} {{ tpl.createdBy?.username || t('common.unknown') }}
            · {{ formatDate(tpl.createdAt) }}
            <span v-if="tpl.detectedTags?.length"> · {{ tpl.detectedTags.length }} {{ t('templates.tagsDetected') }}</span>
            · {{ t('templates.imageWidth') }}: {{ widthLabel(tpl.imageDefaultWidth) }}
          </q-item-label>
        </q-item-section>

        <q-item-section side>
          <div class="row q-gutter-xs">
            <q-btn
              flat round dense
              icon="settings"
              color="primary"
              @click="openImageSettings(tpl)"
            >
              <q-tooltip>{{ t('templates.imageConfig') }}</q-tooltip>
            </q-btn>
            <q-btn
              flat round dense
              icon="delete"
              color="negative"
              @click="confirmDelete(tpl)"
            >
              <q-tooltip>{{ t('common.delete') }}</q-tooltip>
            </q-btn>
          </div>
        </q-item-section>
      </q-item>
    </q-list>

    <!-- Dialog: Subir plantilla -->
    <q-dialog v-model="showUpload" persistent>
      <q-card style="min-width: 500px">
        <q-card-section>
          <div class="text-h6">{{ t('templates.uploadTitle') }}</div>
        </q-card-section>

        <q-card-section>
          <q-input
            v-model="uploadForm.name"
            :label="t('templates.name') + ' *'"
            outlined dense class="q-mb-md"
          />
          <q-input
            v-model="uploadForm.description"
            :label="t('common.description')"
            outlined dense type="textarea" autogrow
            class="q-mb-md"
          />
          <q-select
            v-model="uploadForm.language"
            :options="languageOptions"
            :label="t('templates.language')"
            outlined dense emit-value map-options
            class="q-mb-md"
          />
          <q-toggle
            v-model="uploadForm.isDefault"
            :label="t('templates.markDefault')"
            class="q-mb-md"
          />

          <!-- Configuración de imágenes -->
          <q-separator class="q-my-md" />
          <div class="text-subtitle2 q-mb-sm">
            <q-icon name="image" class="q-mr-xs" />
            {{ t('templates.imageConfigPwndoc') }}
          </div>

          <q-select
            v-model="uploadForm.imageDefaultWidth"
            :options="widthOptions"
            :label="t('templates.defaultWidth')"
            outlined dense emit-value map-options
            class="q-mb-md"
            :hint="t('templates.defaultWidthHint')"
          />

          <q-toggle
            v-model="uploadForm.enableBorder"
            :label="t('templates.addBorder')"
            class="q-mb-sm"
          />

          <div v-if="uploadForm.enableBorder" class="row items-center q-gutter-sm q-mb-md">
            <q-input
              v-model="uploadForm.imageBorder"
              :label="t('templates.borderColor')"
              outlined dense
              mask="HHHHHH"
              style="width: 180px"
              :hint="t('templates.borderHint')"
            >
              <template #prepend>
                <div
                  :style="{
                    width: '24px',
                    height: '24px',
                    borderRadius: '4px',
                    backgroundColor: '#' + (uploadForm.imageBorder || 'CCCCCC'),
                    border: '1px solid #999'
                  }"
                />
              </template>
            </q-input>

            <!-- Presets de colores comunes -->
            <q-btn-group flat>
              <q-btn
                v-for="preset in borderPresets"
                :key="preset.value"
                flat dense size="sm"
                :style="{ backgroundColor: '#' + preset.value, width: '28px', height: '28px', borderRadius: '4px', margin: '2px' }"
                @click="uploadForm.imageBorder = preset.value"
              >
                <q-tooltip>{{ preset.label }}</q-tooltip>
              </q-btn>
            </q-btn-group>
          </div>

          <q-file
            v-model="uploadForm.fileObj"
            :label="t('templates.file') + ' *'"
            outlined dense
            accept=".docx"
            max-file-size="5242880"
            @rejected="onFileRejected"
          >
            <template #prepend>
              <q-icon name="attach_file" />
            </template>
          </q-file>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat :label="t('common.cancel')" @click="resetUpload" />
          <q-btn
            color="primary"
            :label="t('common.upload')"
            :loading="uploading"
            :disable="!uploadForm.name || !uploadForm.fileObj"
            @click="doUpload"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Dialog: Configurar imágenes de plantilla existente -->
    <q-dialog v-model="showImageSettings" persistent>
      <q-card style="min-width: 450px">
        <q-card-section>
          <div class="text-h6">
            <q-icon name="image" class="q-mr-sm" />
            {{ t('templates.imageConfig') }}
          </div>
          <div class="text-caption text-grey">{{ editingTemplate?.name }}</div>
        </q-card-section>

        <q-card-section>
          <q-select
            v-model="imageSettingsForm.imageDefaultWidth"
            :options="widthOptions"
            :label="t('templates.defaultWidth')"
            outlined dense emit-value map-options
            class="q-mb-md"
            :hint="t('templates.defaultWidthHint')"
          />

          <q-toggle
            v-model="imageSettingsForm.enableBorder"
            :label="t('templates.addBorder')"
            class="q-mb-sm"
          />

          <div v-if="imageSettingsForm.enableBorder" class="row items-center q-gutter-sm q-mb-md">
            <q-input
              v-model="imageSettingsForm.imageBorder"
              :label="t('templates.borderColor')"
              outlined dense
              mask="HHHHHH"
              style="width: 180px"
              :hint="t('templates.borderHint')"
            >
              <template #prepend>
                <div
                  :style="{
                    width: '24px',
                    height: '24px',
                    borderRadius: '4px',
                    backgroundColor: '#' + (imageSettingsForm.imageBorder || 'CCCCCC'),
                    border: '1px solid #999'
                  }"
                />
              </template>
            </q-input>

            <q-btn-group flat>
              <q-btn
                v-for="preset in borderPresets"
                :key="preset.value"
                flat dense size="sm"
                :style="{ backgroundColor: '#' + preset.value, width: '28px', height: '28px', borderRadius: '4px', margin: '2px' }"
                @click="imageSettingsForm.imageBorder = preset.value"
              >
                <q-tooltip>{{ preset.label }}</q-tooltip>
              </q-btn>
            </q-btn-group>
          </div>

          <!-- Vista previa -->
          <q-banner class="bg-blue-1 q-mt-md" rounded>
            <template #avatar>
              <q-icon name="info" color="blue" />
            </template>
            <div class="text-caption">
              <strong>{{ t('templates.borderPreview') }}</strong>
              <div
                v-if="imageSettingsForm.enableBorder"
                class="q-mt-sm"
                :style="{
                  width: '120px',
                  height: '80px',
                  backgroundColor: '#f0f0f0',
                  border: '2px solid #' + (imageSettingsForm.imageBorder || '000000'),
                  borderRadius: '2px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }"
              >
                <q-icon name="image" size="sm" color="grey-5" />
              </div>
              <div v-else class="q-mt-sm text-grey">{{ t('templates.noBorder') }}</div>
            </div>
          </q-banner>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat :label="t('common.cancel')" @click="showImageSettings = false" />
          <q-btn
            color="primary"
            :label="t('common.save')"
            :loading="savingSettings"
            @click="saveImageSettings"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useTemplatesStore } from '../stores/templates'

const { t } = useI18n()
const $q = useQuasar()
const templatesStore = useTemplatesStore()

const loading = computed(() => templatesStore.loading)
const templates = computed(() => templatesStore.templates)

// ============================================================
// Opciones comunes
// ============================================================
const languageOptions = computed(() => [
  { label: t('templates.languages.es'), value: 'es' },
  { label: t('templates.languages.en'), value: 'en' },
  { label: t('templates.languages.fr'), value: 'fr' },
  { label: t('templates.languages.pt'), value: 'pt' },
  { label: t('templates.languages.de'), value: 'de' }
])

const widthOptions = computed(() => [
  { label: t('templates.widthLabels.small'), value: 'small' },
  { label: t('templates.widthLabels.medium'), value: 'medium' },
  { label: t('templates.widthLabels.large'), value: 'large' }
])

const borderPresets = computed(() => [
  { label: t('templates.borderPresets.black'), value: '000000' },
  { label: t('templates.borderPresets.darkGrey'), value: '555555' },
  { label: t('templates.borderPresets.grey'), value: '999999' },
  { label: t('templates.borderPresets.blue'), value: '1976D2' },
  { label: t('templates.borderPresets.red'), value: 'D32F2F' },
  { label: t('templates.borderPresets.green'), value: '388E3C' }
])

// ============================================================
// Subir plantilla
// ============================================================
const showUpload = ref(false)
const uploading = ref(false)
const uploadForm = ref({
  name: '',
  description: '',
  language: 'es',
  isDefault: false,
  imageDefaultWidth: 'large',
  enableBorder: false,
  imageBorder: '000000',
  fileObj: null
})

function onFileRejected () {
  $q.notify({ type: 'negative', message: t('templates.fileRejected') })
}

function resetUpload () {
  showUpload.value = false
  uploadForm.value = {
    name: '', description: '', language: 'es', isDefault: false,
    imageDefaultWidth: 'large', enableBorder: false, imageBorder: '000000',
    fileObj: null
  }
}

async function doUpload () {
  uploading.value = true
  try {
    const reader = new FileReader()
    const base64 = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result.split(',')[1])
      reader.onerror = reject
      reader.readAsDataURL(uploadForm.value.fileObj)
    })

    await templatesStore.uploadTemplate({
      name: uploadForm.value.name,
      description: uploadForm.value.description,
      file: base64,
      language: uploadForm.value.language,
      isDefault: uploadForm.value.isDefault,
      imageDefaultWidth: uploadForm.value.imageDefaultWidth,
      imageBorder: uploadForm.value.enableBorder ? uploadForm.value.imageBorder : null
    })

    $q.notify({ type: 'positive', message: t('templates.uploaded') })
    resetUpload()
  } catch (error) {
    let msg = error.error || error.message || t('errors.creating')
    if (error.details?.length) {
      msg += ': ' + error.details.map(d => d.message).join(', ')
    }
    $q.notify({ type: 'negative', message: msg })
  } finally {
    uploading.value = false
  }
}

// ============================================================
// Configuración de imágenes de plantilla existente
// ============================================================
const showImageSettings = ref(false)
const savingSettings = ref(false)
const editingTemplate = ref(null)
const imageSettingsForm = ref({
  imageDefaultWidth: 'large',
  enableBorder: false,
  imageBorder: '000000'
})

function openImageSettings (tpl) {
  editingTemplate.value = tpl
  imageSettingsForm.value = {
    imageDefaultWidth: tpl.imageDefaultWidth || 'large',
    enableBorder: !!tpl.imageBorder,
    imageBorder: tpl.imageBorder || '000000'
  }
  showImageSettings.value = true
}

async function saveImageSettings () {
  savingSettings.value = true
  try {
    await templatesStore.updateTemplate(editingTemplate.value._id, {
      imageDefaultWidth: imageSettingsForm.value.imageDefaultWidth,
      imageBorder: imageSettingsForm.value.enableBorder
        ? imageSettingsForm.value.imageBorder
        : null
    })
    $q.notify({ type: 'positive', message: t('templates.settingsSaved') })
    showImageSettings.value = false
  } catch (error) {
    const msg = error.error || error.message || t('errors.updating')
    $q.notify({ type: 'negative', message: msg })
  } finally {
    savingSettings.value = false
  }
}

// ============================================================
// Eliminar plantilla
// ============================================================
function confirmDelete (tpl) {
  $q.dialog({
    title: t('common.delete'),
    message: t('templates.confirmDelete', { name: tpl.name }),
    cancel: true,
    persistent: true
  }).onOk(async () => {
    try {
      await templatesStore.deleteTemplate(tpl._id)
      $q.notify({ type: 'positive', message: t('templates.deleted') })
    } catch (error) {
      const data = error.response?.data || error
      let msg = data.error || data.message || t('errors.deleting')
      if (data.details?.length) {
        msg += ': ' + data.details.map(d => d.message).join(', ')
      }
      $q.notify({ type: 'negative', message: msg })
    }
  })
}

// ============================================================
// Helpers
// ============================================================
function formatDate (d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString(undefined, {
    day: '2-digit', month: 'short', year: 'numeric'
  })
}

function langColor (lang) {
  const colors = { es: 'blue', en: 'green', fr: 'purple', pt: 'orange', de: 'red' }
  return colors[lang] || 'grey'
}

function widthLabel (w) {
  const labels = {
    small: t('templates.widthLabels.small'),
    medium: t('templates.widthLabels.medium'),
    large: t('templates.widthLabels.large')
  }
  return labels[w] || t('templates.widthLabels.large')
}

// ============================================================
// Cargar datos
// ============================================================
onMounted(async () => {
  try {
    await templatesStore.fetchTemplates()
  } catch (error) {
    const msg = error.error || error.message || t('errors.loading')
    $q.notify({ type: 'negative', message: msg })
  }
})
</script>
