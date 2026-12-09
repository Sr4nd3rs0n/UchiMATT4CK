<template>
  <q-dialog :model-value="modelValue" @update:model-value="$emit('update:modelValue', $event)" persistent>
    <q-card style="width: 900px; max-width: 95vw;">

      <!-- Header -->
      <q-card-section class="bg-primary text-white">
        <div class="text-h6">{{ t('importDialog.title') }}</div>
        <div class="text-caption">{{ t('importDialog.subtitle') }}</div>
      </q-card-section>

      <!-- Stepper bar -->
      <div class="row no-wrap q-px-md q-pt-xs" style="border-bottom: 1px solid #e0e0e0;">
        <div
          v-for="(label, i) in stepLabels" :key="i"
          class="col text-center q-py-sm cursor-pointer"
          :style="step === i + 1
            ? 'border-bottom: 2px solid var(--q-primary); color: var(--q-primary); font-weight: 500;'
            : step > i + 1
              ? 'border-bottom: 2px solid transparent; color: #4caf50; font-weight: 500;'
              : 'border-bottom: 2px solid transparent; color: #9e9e9e;'"
          @click="i + 1 < step && (step = i + 1)"
        >
          {{ i + 1 }}. {{ label }}
        </div>
      </div>

      <!-- Step 1: File selection per tab -->
      <q-card-section v-if="step === 1" style="max-height: 55vh; overflow-y: auto;">
        <div class="text-caption text-grey-7 q-mb-md">
          {{ t('importDialog.selectFilePerTab') }}
        </div>

        <q-list bordered separator class="rounded-borders">
          <q-expansion-item
            v-for="tab in findingTabs" :key="tab.key"
            default-opened dense
          >
            <template #header>
              <q-item-section avatar>
                <q-icon :name="tab.icon || 'tab'" color="primary" />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ tab.label }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge v-if="tabFiles[tab.key]" color="positive">
                  <q-icon name="check" size="12px" class="q-mr-xs" />{{ tabFiles[tab.key].fileName }}
                </q-badge>
                <q-badge v-else color="grey-4" text-color="grey-7" :label="t('importDialog.noFile')" />
              </q-item-section>
            </template>

            <q-card>
              <q-card-section class="q-pt-sm">
                <div v-if="tabFiles[tab.key]" class="row items-center q-gutter-sm">
                  <q-icon name="description" color="primary" size="sm" />
                  <div class="col">
                    <div class="text-body2 text-weight-medium">{{ tabFiles[tab.key].fileName }}</div>
                    <div class="text-caption text-grey-7">
                      {{ tabFiles[tab.key].parsedRows.length }} {{ t('importDialog.rows') }} —
                      {{ tabFiles[tab.key].sourceFields.length }} {{ t('importDialog.fields') }}
                    </div>
                  </div>
                  <q-btn flat dense round icon="close" color="red-7" size="sm" @click.stop="removeFile(tab.key)">
                    <q-tooltip>{{ t('importDialog.removeFile') }}</q-tooltip>
                  </q-btn>
                </div>

                <div v-else
                  class="import-dropzone q-pa-md text-center cursor-pointer"
                  :class="{ 'import-dropzone--active': draggingTab === tab.key }"
                  @click="triggerFileInput(tab.key)"
                  @dragover.prevent="draggingTab = tab.key"
                  @dragleave="draggingTab = null"
                  @drop.prevent="onDropTab($event, tab.key)"
                >
                  <q-icon name="upload_file" size="32px" color="grey-5" />
                  <div class="text-caption text-grey-6 q-mt-xs">{{ t('importDialog.dropzone') }}</div>
                </div>

                <q-banner v-if="tabErrors[tab.key]" class="bg-red-1 text-red-8 q-mt-sm" rounded dense>
                  {{ tabErrors[tab.key] }}
                </q-banner>
              </q-card-section>
            </q-card>
          </q-expansion-item>
        </q-list>

        <input
          ref="fileInputEl"
          type="file"
          accept=".csv,.json,.yaml,.yml"
          style="display: none"
          @change="onFileSelected"
        />

        <q-banner class="bg-blue-1 text-blue-9 q-mt-md" rounded dense>
          <template #avatar><q-icon name="info" color="blue" /></template>
          {{ t('importDialog.mixFormats') }}
        </q-banner>
      </q-card-section>

      <!-- Step 2: Mapping per tab -->
      <q-card-section v-else-if="step === 2" class="q-pa-md" style="max-height: 55vh; overflow-y: auto;">
        <q-tabs
          v-model="activeMappingTab" dense align="left"
          class="text-primary q-mb-md" active-color="primary" indicator-color="primary" no-caps
        >
          <q-tab v-for="tabKey in loadedTabKeys" :key="tabKey" :name="tabKey">
            <q-icon :name="getTabIcon(tabKey)" size="xs" class="q-mr-xs" />
            {{ getTabLabel(tabKey) }}
            <q-icon v-if="hasTabTitle(tabKey)" name="check_circle" color="positive" size="14px" class="q-ml-xs" />
          </q-tab>
        </q-tabs>

        <template v-if="activeTabData">
          <div class="row items-center q-mb-md">
            <q-icon name="description" color="primary" size="sm" class="q-mr-sm" />
            <span class="text-subtitle1 text-weight-medium">{{ activeTabData.fileName }}</span>
            <q-chip dense color="primary" text-color="primary" class="q-ml-sm">
              {{ activeTabData.parsedRows.length }} {{ t('importDialog.rows') }}
            </q-chip>
            <q-chip dense color="grey-3" class="q-ml-xs">
              {{ activeTabData.sourceFields.length }} {{ t('importDialog.fields') }}
            </q-chip>
          </div>

          <!-- Profile selector -->
          <div class="row items-center q-mb-md q-gutter-sm">
            <q-select
              v-model="activeTabData.selectedProfileId"
              :options="profileOptions"
              :label="t('importDialog.loadProfile')"
              outlined dense emit-value map-options clearable
              class="col"
              @update:model-value="applyProfile"
            >
              <template #no-option>
                <q-item><q-item-section class="text-grey">{{ t('importDialog.noProfiles') }}</q-item-section></q-item>
              </template>
            </q-select>
            <q-btn
              flat dense round icon="delete_outline" color="red-7"
              v-if="activeTabData.selectedProfileId"
              @click="deleteProfile"
            >
              <q-tooltip>{{ t('importDialog.deleteProfile') }}</q-tooltip>
            </q-btn>
            <q-btn
              outline dense no-caps icon="save" :label="t('importDialog.saveProfile')"
              color="primary"
              @click="promptSaveProfile"
            >
              <q-tooltip>{{ t('importDialog.saveProfileTooltip') }}</q-tooltip>
            </q-btn>
          </div>

          <div class="text-subtitle2 text-primary q-mb-sm">{{ t('importDialog.fieldMapping') }}</div>
          <div class="text-caption text-grey-7 q-mb-md">
            {{ t('importDialog.fieldMappingHint') }}
          </div>

          <q-markup-table flat bordered dense separator="horizontal" class="mapping-table">
            <thead>
              <tr>
                <th class="text-left">{{ t('importDialog.sourceField') }}</th>
                <th class="text-left">{{ t('importDialog.targetField') }}</th>
                <th class="text-left">{{ t('importDialog.previewRow') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="field in activeTabData.sourceFields" :key="field">
                <td class="text-weight-medium">{{ field }}</td>
                <td>
                  <q-select
                    v-model="activeTabData.mapping[field]"
                    :options="targetFieldOptions"
                    dense outlined emit-value map-options clearable options-dense
                    style="min-width: 220px"
                  />
                </td>
                <td class="text-grey-7 text-caption" style="max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                  {{ previewValue(activeMappingTab, field) }}
                </td>
              </tr>
            </tbody>
          </q-markup-table>

          <q-separator class="q-my-md" />

          <div class="row q-col-gutter-md">
            <div class="col">
              <q-select
                v-model="activeTabData.targetSession"
                :options="getSessionOptions(activeMappingTab)"
                :label="t('importDialog.session')"
                outlined dense emit-value map-options
              />
            </div>
          </div>
        </template>
      </q-card-section>

      <!-- Step 3: Combined preview -->
      <q-card-section v-else-if="step === 3" style="max-height: 55vh; overflow-y: auto;">
        <div class="text-subtitle1 text-primary q-mb-sm">{{ t('importDialog.previewTitle') }}</div>

        <div class="row items-center q-gutter-sm q-mb-md">
          <q-chip color="primary" text-color="white" dense icon="upload">
            {{ allTransformedRows.length }} {{ t('importDialog.totalFindings') }}
          </q-chip>
          <q-chip v-for="tabKey in loadedTabKeys" :key="tabKey" dense outline color="primary">
            {{ getTabLabel(tabKey) }}: {{ getTabTransformedCount(tabKey) }}
          </q-chip>
        </div>

        <q-table
          :rows="previewExpanded ? allTransformedRows : allTransformedRows.slice(0, 15)"
          :columns="previewColumns"
          row-key="__idx"
          flat bordered dense
          :pagination="previewExpanded ? { rowsPerPage: 50 } : { rowsPerPage: 15 }"
          :rows-per-page-options="previewExpanded ? [25, 50, 100, 0] : [15]"
          :hide-bottom="!previewExpanded"
        >
          <template #body-cell-severity="props">
            <q-td :props="props">
              <q-badge :color="sevColor(props.value)" :label="props.value" />
            </q-td>
          </template>
          <template #body-cell-__tabLabel="props">
            <q-td :props="props">
              <q-badge outline color="primary" :label="props.value" />
            </q-td>
          </template>
        </q-table>
        <div v-if="allTransformedRows.length > 15" class="text-center q-mt-xs">
          <q-btn
            flat dense no-caps
            :icon-right="previewExpanded ? 'expand_less' : 'expand_more'"
            :label="previewExpanded ? t('importDialog.showLess') : `... ${t('importDialog.andMore', { n: allTransformedRows.length - 15 })} — ${t('importDialog.showAll')}`"
            color="primary"
            class="text-caption"
            @click="previewExpanded = !previewExpanded"
          />
        </div>

        <q-banner v-if="allWarnings.length" class="bg-orange-1 text-orange-9 q-mt-md" rounded dense>
          <template #avatar><q-icon name="warning" color="orange" /></template>
          <ul class="q-ma-none q-pl-md">
            <li v-for="(w, i) in allWarnings" :key="i">{{ w }}</li>
          </ul>
        </q-banner>
      </q-card-section>

      <!-- Actions -->
      <q-separator />
      <q-card-actions align="right" class="q-pa-md">
        <q-btn v-if="step > 1" flat :label="t('importDialog.back')" no-caps @click="step--" />
        <q-space />
        <q-btn flat :label="t('common.cancel')" no-caps @click="close" />
        <q-btn
          v-if="step === 1"
          color="primary" :label="t('importDialog.next')" no-caps icon-right="arrow_forward"
          :disable="loadedTabKeys.length === 0"
          @click="goToMapping"
        />
        <q-btn
          v-if="step === 2"
          color="primary" :label="t('importDialog.preview')" no-caps icon="preview"
          :disable="!allTabsHaveTitle"
          @click="goToPreview"
        />
        <q-btn
          v-if="step === 3"
          color="primary"
          :label="t('importDialog.importAll', { n: allTransformedRows.length })"
          no-caps icon="upload"
          :loading="importing"
          @click="doImport"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import Papa from 'papaparse'
import { load as yamlLoad } from 'js-yaml'
import { api } from '../boot/axios'

const { t } = useI18n()

const props = defineProps({
  modelValue: Boolean,
  engagementId: String,
  tabs: { type: Array, default: () => [] },
  currentTab: { type: String, default: 'killchain' }
})

const emit = defineEmits(['update:modelValue', 'imported'])
const $q = useQuasar()

const step = ref(1)
const tabFiles = ref({})
const tabErrors = ref({})
const activeMappingTab = ref(null)
const fileInputTarget = ref(null)
const fileInputEl = ref(null)
const draggingTab = ref(null)
const importing = ref(false)
const profiles = ref([])
const allTransformedData = ref({})
const previewExpanded = ref(false)
const localTabSessions = ref({})

const stepLabels = computed(() => [
  t('importDialog.step1'),
  t('importDialog.step2'),
  t('importDialog.step3')
])

const TARGET_FIELDS = computed(() => [
  { key: 'title', label: t('importDialog.targetFields.title'), group: t('importDialog.targetFields.general') },
  { key: 'severity', label: t('importDialog.targetFields.severity'), group: t('importDialog.targetFields.general') },
  { key: 'status', label: t('importDialog.targetFields.status'), group: t('importDialog.targetFields.general') },
  { key: 'recommendations', label: t('importDialog.targetFields.recommendations'), group: t('importDialog.targetFields.general') },
  { key: 'carryOver', label: t('importDialog.targetFields.carryOver'), group: t('importDialog.targetFields.general') },
  { key: 'techniqueRef.attackId', label: t('importDialog.targetFields.attackId'), group: t('importDialog.targetFields.attck') },
  { key: 'techniqueRef.name', label: t('importDialog.targetFields.attackName'), group: t('importDialog.targetFields.attck') },
  { key: 'tacticRef.attackId', label: t('importDialog.targetFields.tacticId'), group: t('importDialog.targetFields.attck') },
  { key: 'tacticRef.name', label: t('importDialog.targetFields.tacticName'), group: t('importDialog.targetFields.attck') },
  { key: 'redTeam.procedure', label: t('importDialog.targetFields.procedure'), group: t('importDialog.targetFields.redTeam') },
  { key: 'redTeam.tools', label: t('importDialog.targetFields.tools'), group: t('importDialog.targetFields.redTeam') },
  { key: 'redTeam.commands', label: t('importDialog.targetFields.commands'), group: t('importDialog.targetFields.redTeam') },
  { key: 'redTeam.outcome', label: t('importDialog.targetFields.outcome'), group: t('importDialog.targetFields.redTeam') },
  { key: 'blueTeam.detectionStatus', label: t('importDialog.targetFields.detectionStatus'), group: t('importDialog.targetFields.blueTeam') },
  { key: 'blueTeam.detectionMethod', label: t('importDialog.targetFields.detectionMethod'), group: t('importDialog.targetFields.blueTeam') },
  { key: 'blueTeam.timeToDetect', label: t('importDialog.targetFields.timeToDetect'), group: t('importDialog.targetFields.blueTeam') },
  { key: 'blueTeam.timeToRespond', label: t('importDialog.targetFields.timeToRespond'), group: t('importDialog.targetFields.blueTeam') },
  { key: 'blueTeam.detectionGaps', label: t('importDialog.targetFields.detectionGaps'), group: t('importDialog.targetFields.blueTeam') }
])

const AUTO_MAP_RULES = {
  title: ['title', 'titulo', 'nombre', 'name', 'finding', 'hallazgo'],
  severity: ['severity', 'severidad', 'criticidad', 'risk', 'riesgo'],
  status: ['status', 'estado'],
  'techniqueRef.attackId': ['techniqueid', 'technique_id', 'tecnica', 'technique', 'attackid', 'attack_id', 'techniqueref.attackid', 'tecnica att&ck'],
  'techniqueRef.name': ['techniquename', 'technique_name', 'nombre_tecnica', 'nombre tecnica', 'techniqueref.name'],
  'tacticRef.attackId': ['tacticid', 'tactic_id', 'tactica', 'tactic', 'tacticref.attackid'],
  'tacticRef.name': ['tacticname', 'tactic_name', 'nombre_tactica', 'tacticref.name'],
  'redTeam.procedure': ['procedure', 'procedimiento', 'descripcion', 'description', 'redteam.procedure'],
  'redTeam.tools': ['tools', 'herramientas', 'redteam.tools'],
  'redTeam.commands': ['commands', 'comandos', 'redteam.commands'],
  'redTeam.outcome': ['outcome', 'resultado', 'result', 'redteam.outcome', 'resultado red team'],
  'blueTeam.detectionStatus': ['detectionstatus', 'detection_status', 'deteccion', 'detection', 'estado deteccion', 'estado_deteccion', 'blueteam.detectionstatus'],
  'blueTeam.detectionMethod': ['detectionmethod', 'detection_method', 'metodo_deteccion', 'metodo deteccion', 'blueteam.detectionmethod'],
  'blueTeam.timeToDetect': ['timetodetect', 'time_to_detect', 'tiempo_deteccion', 'tiempo deteccion', 'blueteam.timetodetect'],
  'blueTeam.timeToRespond': ['timetorespond', 'time_to_respond', 'tiempo_respuesta', 'tiempo respuesta', 'blueteam.timetorespond'],
  'blueTeam.detectionGaps': ['detectiongaps', 'detection_gaps', 'gaps', 'gaps_deteccion', 'gaps deteccion', 'blueteam.detectiongaps'],
  recommendations: ['recommendations', 'recomendaciones', 'remediation', 'remediacion', 'mitigacion'],
  carryOver: ['carryover', 'carry_over', 'retest']
}

const findingTabs = computed(() => props.tabs.filter(t => t.type === 'findings'))

const loadedTabKeys = computed(() =>
  findingTabs.value.filter(t => tabFiles.value[t.key]).map(t => t.key)
)

const activeTabData = computed(() => {
  if (!activeMappingTab.value) return null
  return tabFiles.value[activeMappingTab.value] || null
})

const targetFieldOptions = computed(() => {
  const groups = {}
  for (const f of TARGET_FIELDS.value) {
    if (!groups[f.group]) groups[f.group] = []
    groups[f.group].push({ label: f.label, value: f.key })
  }
  const result = []
  for (const [group, items] of Object.entries(groups)) {
    result.push({ label: group, disable: true })
    result.push(...items)
  }
  return result
})

const profileOptions = computed(() =>
  profiles.value.map(p => ({ label: p.name, value: p._id }))
)

const allTabsHaveTitle = computed(() =>
  loadedTabKeys.value.every(key => {
    const data = tabFiles.value[key]
    return data && Object.values(data.mapping).includes('title')
  })
)

const allTransformedRows = computed(() => {
  const rows = []
  for (const tabKey of loadedTabKeys.value) {
    const data = allTransformedData.value[tabKey]
    if (data) rows.push(...data.rows)
  }
  return rows
})

const allWarnings = computed(() => {
  const warnings = []
  for (const tabKey of loadedTabKeys.value) {
    const data = allTransformedData.value[tabKey]
    if (data?.warnings.length) {
      for (const w of data.warnings) warnings.push(`${getTabLabel(tabKey)}: ${w}`)
    }
  }
  return warnings
})

const previewColumns = computed(() => [
  { name: '__tabLabel', label: t('importDialog.previewColumns.tab'), field: '__tabLabel', align: 'left' },
  { name: 'title', label: t('importDialog.previewColumns.title'), field: 'title', align: 'left', style: 'max-width: 280px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;' },
  { name: 'techniqueId', label: t('importDialog.previewColumns.technique'), field: row => row.techniqueRef?.attackId || '-', align: 'center' },
  { name: 'severity', label: t('importDialog.previewColumns.severity'), field: 'severity', align: 'center' },
  { name: 'detectionStatus', label: t('importDialog.previewColumns.detection'), field: row => row.blueTeam?.detectionStatus || '-', align: 'center' }
])

watch(() => props.modelValue, async (val) => {
  if (val) {
    step.value = 1
    tabFiles.value = {}
    tabErrors.value = {}
    activeMappingTab.value = null
    allTransformedData.value = {}
    previewExpanded.value = false
    draggingTab.value = null
    loadProfiles()
    loadAllSessions()
  }
})

function close () { emit('update:modelValue', false) }

function getTabLabel (tabKey) {
  const tab = props.tabs.find(t => t.key === tabKey)
  return tab ? tab.label : tabKey
}

function getTabIcon (tabKey) {
  const tab = props.tabs.find(t => t.key === tabKey)
  return tab?.icon || 'tab'
}

function getSessionOptions (tabKey) {
  const sessions = localTabSessions.value[tabKey] || [{ key: 'initial', label: 'Initial Execution' }]
  return sessions.map(s => ({ label: s.label, value: s.key }))
}

function hasTabTitle (tabKey) {
  const data = tabFiles.value[tabKey]
  return data && Object.values(data.mapping).includes('title')
}

function getTabTransformedCount (tabKey) {
  return allTransformedData.value[tabKey]?.rows.length || 0
}

async function loadAllSessions () {
  const tabs = findingTabs.value
  const results = await Promise.allSettled(
    tabs.map(tab => api.get(`/engagements/${props.engagementId}/sessions/${tab.key}`))
  )
  const sessions = {}
  for (let i = 0; i < tabs.length; i++) {
    sessions[tabs[i].key] = results[i].status === 'fulfilled'
      ? results[i].value.data.sessions
      : [{ key: 'initial', label: 'Initial Execution' }]
  }
  localTabSessions.value = sessions
}

function triggerFileInput (tabKey) {
  fileInputTarget.value = tabKey
  fileInputEl.value.click()
}

function onFileSelected (e) {
  const file = e.target.files[0]
  if (file && fileInputTarget.value) parseFileForTab(file, fileInputTarget.value)
  e.target.value = ''
}

function onDropTab (e, tabKey) {
  draggingTab.value = null
  const file = e.dataTransfer.files[0]
  if (file) parseFileForTab(file, tabKey)
}

function removeFile (tabKey) {
  delete tabFiles.value[tabKey]
  delete tabErrors.value[tabKey]
}

async function parseFileForTab (file, tabKey) {
  tabErrors.value[tabKey] = ''
  const ext = file.name.split('.').pop().toLowerCase()
  const text = await file.text()

  try {
    let rows = []

    if (ext === 'csv') {
      const result = Papa.parse(text, { header: true, skipEmptyLines: true })
      if (result.errors.length > 0 && result.data.length === 0) throw new Error(result.errors[0].message)
      rows = result.data
    } else if (ext === 'json') {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) rows = parsed
      else if (parsed.findings && Array.isArray(parsed.findings)) rows = parsed.findings
      else rows = [parsed]
    } else if (ext === 'yaml' || ext === 'yml') {
      const parsed = yamlLoad(text)
      if (Array.isArray(parsed)) rows = parsed
      else if (parsed.findings && Array.isArray(parsed.findings)) rows = parsed.findings
      else rows = [parsed]
    } else {
      throw new Error(t('importDialog.unsupportedFormat'))
    }

    if (rows.length === 0) throw new Error(t('importDialog.emptyFile'))

    rows = rows.map(r => flattenObj(r))
    const sourceFields = [...new Set(rows.flatMap(r => Object.keys(r)))]

    tabFiles.value[tabKey] = {
      fileName: file.name,
      parsedRows: rows,
      sourceFields,
      mapping: autoMapFields(sourceFields),
      targetSession: 'initial',
      selectedProfileId: null
    }
  } catch (err) {
    tabErrors.value[tabKey] = err.message || t('importDialog.errorParsing')
  }
}

function flattenObj (obj, prefix = '') {
  const result = {}
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(result, flattenObj(v, key))
    } else {
      result[key] = v
    }
  }
  return result
}

function autoMapFields (sourceFields) {
  const m = {}
  const used = new Set()
  for (const srcField of sourceFields) {
    const norm = srcField.toLowerCase().replace(/[^a-z0-9.&]/g, '')
    for (const [target, aliases] of Object.entries(AUTO_MAP_RULES)) {
      if (used.has(target)) continue
      if (aliases.some(a => a.replace(/[^a-z0-9.&]/g, '') === norm)) {
        m[srcField] = target
        used.add(target)
        break
      }
    }
  }
  return m
}

function previewValue (tabKey, field) {
  const data = tabFiles.value[tabKey]
  if (!data || !data.parsedRows[0]) return ''
  const val = data.parsedRows[0][field]
  if (val == null) return t('importDialog.emptyValue')
  if (Array.isArray(val)) return val.join(', ')
  return String(val).substring(0, 80)
}

async function loadProfiles () {
  try {
    const { data } = await api.get('/import-profiles')
    profiles.value = data
  } catch {
    profiles.value = []
  }
}

function applyProfile (profileId) {
  if (!profileId || !activeTabData.value) return
  const profile = profiles.value.find(p => p._id === profileId)
  if (!profile) return
  const saved = profile.mapping instanceof Map ? Object.fromEntries(profile.mapping) : profile.mapping
  const m = {}
  for (const srcField of activeTabData.value.sourceFields) {
    if (saved[srcField]) m[srcField] = saved[srcField]
  }
  activeTabData.value.mapping = m
  $q.notify({ type: 'info', message: t('importDialog.profileApplied', { name: profile.name }) })
}

function promptSaveProfile () {
  if (!activeTabData.value) return
  $q.dialog({
    title: t('importDialog.saveProfileTitle'),
    message: t('importDialog.saveProfilePrompt'),
    prompt: { model: '', type: 'text', outlined: true, dense: true },
    cancel: { flat: true, label: t('common.cancel'), noCaps: true },
    ok: { color: 'primary', label: t('common.save'), noCaps: true },
    persistent: true
  }).onOk(async (name) => {
    if (!name.trim()) return
    try {
      const activeMapping = {}
      for (const [src, target] of Object.entries(activeTabData.value.mapping)) {
        if (target) activeMapping[src] = target
      }
      await api.post('/import-profiles', { name: name.trim(), mapping: activeMapping })
      $q.notify({ type: 'positive', message: t('importDialog.profileSaved', { name: name.trim() }) })
      await loadProfiles()
    } catch (err) {
      $q.notify({ type: 'negative', message: err.response?.data?.error || t('importDialog.errorSavingProfile') })
    }
  })
}

async function deleteProfile () {
  if (!activeTabData.value) return
  const profile = profiles.value.find(p => p._id === activeTabData.value.selectedProfileId)
  if (!profile) return
  $q.dialog({
    title: t('importDialog.deleteProfile'),
    message: t('importDialog.confirmDeleteProfile', { name: profile.name }),
    cancel: { flat: true, label: t('common.cancel'), noCaps: true },
    ok: { color: 'red', label: t('common.delete'), noCaps: true }
  }).onOk(async () => {
    try {
      await api.delete(`/import-profiles/${profile._id}`)
      activeTabData.value.selectedProfileId = null
      $q.notify({ type: 'positive', message: t('importDialog.profileDeleted') })
      await loadProfiles()
    } catch (err) {
      $q.notify({ type: 'negative', message: err.response?.data?.error || t('importDialog.errorDeletingProfile') })
    }
  })
}

function goToMapping () {
  activeMappingTab.value = loadedTabKeys.value[0] || null
  step.value = 2
}

function goToPreview () {
  const result = {}

  for (const tabKey of loadedTabKeys.value) {
    const tabData = tabFiles.value[tabKey]
    if (!tabData) continue

    const warnings = []
    const rows = []
    const reverseMap = {}
    for (const [src, target] of Object.entries(tabData.mapping)) {
      if (target) reverseMap[target] = src
    }

    if (!reverseMap.title) warnings.push(t('importDialog.noTitleWarning'))
    if (!reverseMap.severity) warnings.push(t('importDialog.noSeverityWarning'))

    for (let i = 0; i < tabData.parsedRows.length; i++) {
      const src = tabData.parsedRows[i]
      const finding = {
        __idx: `${tabKey}_${i}`,
        __tabKey: tabKey,
        __tabLabel: getTabLabel(tabKey)
      }

      for (const [targetKey, srcKey] of Object.entries(reverseMap)) {
        let val = src[srcKey]
        if (val == null || val === '') continue

        if (targetKey === 'severity') val = normalizeSeverity(val)
        else if (targetKey === 'blueTeam.detectionStatus') val = normalizeDetection(val)
        else if (targetKey === 'redTeam.outcome') val = normalizeOutcome(val)
        else if (targetKey === 'redTeam.tools' && typeof val === 'string') {
          val = val.split(/[;,]/).map(s => s.trim()).filter(Boolean)
        } else if (targetKey === 'carryOver') {
          val = val === true || val === 'true' || val === 'Si' || val === 'Sí' || val === '1'
        }

        setNested(finding, targetKey, val)
      }

      if (!finding.title) finding.title = t('importDialog.genericFindingTitle', { n: i + 1 })
      if (!finding.severity) finding.severity = 'medium'
      rows.push(finding)
    }

    result[tabKey] = { rows, warnings }
  }

  allTransformedData.value = result
  step.value = 3
}

function setNested (obj, path, val) {
  const parts = path.split('.')
  let cur = obj
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]]) cur[parts[i]] = {}
    cur = cur[parts[i]]
  }
  cur[parts[parts.length - 1]] = val
}

function normalizeSeverity (v) {
  const s = String(v).toLowerCase().trim()
  const map = {
    critical: 'critical', critica: 'critical', crítica: 'critical',
    high: 'high', alta: 'high',
    medium: 'medium', media: 'medium',
    low: 'low', baja: 'low',
    info: 'info', informativa: 'info', informational: 'info'
  }
  return map[s] || 'medium'
}

function normalizeDetection (v) {
  const s = String(v).toLowerCase().trim()
  const map = {
    none: 'none', ninguno: 'none',
    telemetry: 'telemetry', telemetría: 'telemetry', telemetria: 'telemetry',
    alerted: 'alerted', alertado: 'alerted',
    detected: 'detected', detectado: 'detected',
    blocked: 'blocked', bloqueado: 'blocked'
  }
  return map[s] || 'none'
}

function normalizeOutcome (v) {
  const s = String(v).toLowerCase().trim()
  const map = {
    success: 'success', éxito: 'success', exito: 'success',
    partial: 'partial', parcial: 'partial',
    blocked: 'blocked', bloqueado: 'blocked'
  }
  return map[s] || 'success'
}

function sevColor (s) {
  const c = { critical: 'red-10', high: 'red', medium: 'orange', low: 'blue', info: 'grey' }
  return c[s] || 'grey'
}

async function doImport () {
  importing.value = true
  let totalImported = 0
  let totalErrors = 0

  try {
    for (const tabKey of loadedTabKeys.value) {
      const tabData = allTransformedData.value[tabKey]
      if (!tabData || !tabData.rows.length) continue

      const payload = tabData.rows.map(r => {
        const copy = { ...r }
        delete copy.__idx
        delete copy.__tabLabel
        delete copy.__tabKey
        return copy
      })

      const session = tabFiles.value[tabKey]?.targetSession || 'initial'

      try {
        const { data } = await api.post(
          `/engagements/${props.engagementId}/findings/import`,
          { findings: payload, tabKey, session }
        )
        totalImported += data.imported || payload.length
        if (data.errors?.length) totalErrors += data.errors.length
      } catch (err) {
        totalErrors += payload.length
        $q.notify({
          type: 'negative',
          message: t('importDialog.errorImporting', {
            tab: getTabLabel(tabKey),
            error: err.response?.data?.error || err.message
          })
        })
      }
    }

    if (totalImported > 0) {
      $q.notify({ type: 'positive', message: t('importDialog.imported', { n: totalImported }) })
    }
    if (totalErrors > 0) {
      $q.notify({ type: 'warning', message: t('importDialog.errorsCount', { n: totalErrors }), timeout: 5000 })
    }

    emit('imported', loadedTabKeys.value)
    close()
  } catch (err) {
    $q.notify({ type: 'negative', message: err.message || t('errors.generic') })
  } finally {
    importing.value = false
  }
}
</script>

<style scoped>
.import-dropzone {
  border: 2px dashed #ccc;
  border-radius: 12px;
  transition: all 0.2s;
}
.import-dropzone:hover,
.import-dropzone--active {
  border-color: var(--q-primary);
  background: rgba(0, 0, 0, 0.04);
}
.mapping-table {
  max-height: 350px;
  overflow-y: auto;
}
</style>
