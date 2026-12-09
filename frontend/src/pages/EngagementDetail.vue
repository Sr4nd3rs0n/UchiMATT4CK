<template>
  <q-page padding>

    <!-- LOADING -->
    <div v-if="loading" class="flex flex-center q-pa-xl">
      <q-spinner-dots color="primary" size="40px" />
    </div>

    <template v-else-if="engagement">

      <!-- CABECERA -->
      <div class="row items-center q-mb-md">
        <q-btn flat round icon="arrow_back" @click="$router.push('/engagements')" />
        <h5 class="q-ma-none q-ml-sm">{{ engagement.name }}</h5>
        <q-space />
        <q-badge :color="statusColor(engagement.status)" :label="engagement.status" class="q-pa-sm text-body2" />
      </div>

      <!-- PESTAÑAS DINÁMICAS -->
      <q-tabs
        v-model="activeTab"
        class="text-primary q-mb-lg"
        active-color="primary"
        indicator-color="primary"
        align="left"
        no-caps
      >
        <q-tab
          v-for="tab in dynamicTabs"
          :key="tab.key"
          :name="tab.key"
          :icon="tab.icon || 'tab'"
          :label="tab.label"
        />
      </q-tabs>

      <q-separator class="q-mb-lg" />

      <!-- ============================================================ -->
      <!-- TAB: GENERAL INFORMATION -->
      <!-- ============================================================ -->
      <q-tab-panels v-model="activeTab" animated>

        <!-- Pestaña General (siempre la primera si existe) -->
        <q-tab-panel
          v-for="tab in dynamicTabs"
          :key="tab.key"
          :name="tab.key"
          class="q-pa-none"
        >
          <!-- Si es la pestaña "general" → formulario de info -->
          <template v-if="tab.key === 'general'">
            <div class="row items-center justify-between q-mb-md">
              <div class="text-h6 text-primary">{{ t('engagementDetail.generalInfo') }}</div>
              <div class="row q-gutter-sm">
                <q-btn-dropdown
                  outline
                  color="grey-8"
                  icon="download"
                  :label="t('common.export')"
                  no-caps
                  dense
                >
                  <q-list dense>
                    <q-item clickable v-close-popup @click="exportFindings('csv')">
                      <q-item-section avatar><q-icon name="table_view" color="green-8" /></q-item-section>
                      <q-item-section>{{ t('engagementDetail.exportCsv') }}</q-item-section>
                    </q-item>
                    <q-item clickable v-close-popup @click="exportFindings('json')">
                      <q-item-section avatar><q-icon name="data_object" color="blue-8" /></q-item-section>
                      <q-item-section>{{ t('engagementDetail.exportJson') }}</q-item-section>
                    </q-item>
                    <q-item clickable v-close-popup @click="exportFindings('yaml')">
                      <q-item-section avatar><q-icon name="code" color="orange-8" /></q-item-section>
                      <q-item-section>{{ t('engagementDetail.exportYaml') }}</q-item-section>
                    </q-item>
                  </q-list>
                </q-btn-dropdown>
                <q-btn
                  outline
                  color="primary"
                  icon="description"
                  :label="t('engagementDetail.generateReport')"
                  no-caps
                  :loading="generatingReport"
                  @click="showReportDialog = true"
                />
              </div>
            </div>

            <q-card flat bordered>
              <q-card-section>
                <div class="text-subtitle1 text-weight-medium text-primary q-mb-md">{{ t('engagementDetail.engagementData') }}</div>
                <div class="row q-col-gutter-lg">
                  <div class="col-12">
                    <q-input v-model="editForm.name" :label="t('engagements.name') + ' *'" outlined />
                  </div>
                </div>
              </q-card-section>

              <q-separator inset />

              <q-card-section>
                <div class="text-subtitle1 text-weight-medium text-primary q-mb-md">{{ t('engagementDetail.clientSection') }}</div>
                <div class="row q-col-gutter-lg">
                  <div class="col-12 col-md-4">
                    <q-input v-model="editForm.clientName" :label="t('engagementDetail.clientName') + ' *'" outlined />
                  </div>
                  <div class="col-12 col-md-4">
                    <q-input v-model="editForm.contactName" :label="t('engagementDetail.contactPerson')" outlined />
                  </div>
                  <div class="col-12 col-md-4">
                    <q-input v-model="editForm.contactEmail" :label="t('engagementDetail.contactEmail')" outlined type="email" />
                  </div>
                </div>
              </q-card-section>

              <q-separator inset />

              <q-card-section>
                <div class="text-subtitle1 text-weight-medium text-primary q-mb-md">{{ t('engagementDetail.planning') }}</div>
                <div class="row q-col-gutter-lg">
                  <div class="col-12 col-sm-6 col-md-3">
                    <q-input v-model="editForm.startDate" :label="t('engagements.startDate')" outlined type="date" />
                  </div>
                  <div class="col-12 col-sm-6 col-md-3">
                    <q-input v-model="editForm.endDate" :label="t('engagements.endDate')" outlined type="date" />
                  </div>
                  <div class="col-12 col-sm-6 col-md-3">
                    <q-select
                      v-model="editForm.status"
                      :options="statusOptions"
                      :label="t('common.status')"
                      outlined emit-value map-options
                    />
                  </div>
                </div>
              </q-card-section>

              <q-separator inset />

              <q-card-section>
                <div class="text-subtitle1 text-weight-medium text-primary q-mb-md">{{ t('engagementDetail.details') }}</div>
                <div class="row q-col-gutter-lg">
                  <div class="col-12">
                    <q-input
                      v-model="editForm.scope"
                      :label="t('engagements.scope')"
                      outlined
                      type="textarea" autogrow
                      input-style="min-height: 80px"
                    />
                  </div>
                  <div class="col-12">
                    <q-input
                      v-model="editForm.notes"
                      :label="t('engagementDetail.notes')"
                      outlined
                      type="textarea" autogrow
                      input-style="min-height: 80px"
                    />
                  </div>
                </div>
              </q-card-section>

              <q-separator />

              <q-card-actions align="right" class="q-pa-lg">
                <q-btn
                  color="primary"
                  icon="save"
                  :label="t('engagementDetail.saveChanges')"
                  no-caps
                  size="md"
                  :loading="saving"
                  :disable="!editForm.name || !editForm.clientName || !hasChanges"
                  @click="saveEngagement"
                />
              </q-card-actions>
            </q-card>
          </template>

          <!-- Si tipo = "findings" → sub-tabs de sesión + tabla de findings -->
          <template v-else-if="tab.type === 'findings'">
            <div class="row items-center justify-between q-mb-md">
              <div class="text-h6">{{ tab.label }}</div>
              <div class="row q-gutter-sm">
                <q-btn
                  outline
                  color="teal-8"
                  icon="upload"
                  :label="t('common.import')"
                  no-caps
                  dense
                  @click="openImport(tab.key)"
                />
                <q-btn-dropdown
                  outline
                  color="grey-8"
                  icon="download"
                  :label="t('common.export')"
                  no-caps
                  dense
                >
                  <q-list dense>
                    <q-item clickable v-close-popup @click="exportFindings('csv')">
                      <q-item-section avatar><q-icon name="table_view" color="green-8" /></q-item-section>
                      <q-item-section>{{ t('engagementDetail.exportCsv') }}</q-item-section>
                    </q-item>
                    <q-item clickable v-close-popup @click="exportFindings('json')">
                      <q-item-section avatar><q-icon name="data_object" color="blue-8" /></q-item-section>
                      <q-item-section>{{ t('engagementDetail.exportJson') }}</q-item-section>
                    </q-item>
                    <q-item clickable v-close-popup @click="exportFindings('yaml')">
                      <q-item-section avatar><q-icon name="code" color="orange-8" /></q-item-section>
                      <q-item-section>{{ t('engagementDetail.exportYaml') }}</q-item-section>
                    </q-item>
                  </q-list>
                </q-btn-dropdown>
                <q-btn
                  outline
                  color="primary"
                  icon="description"
                  :label="t('engagementDetail.generateReport')"
                  no-caps
                  :loading="generatingReport"
                  @click="showReportDialog = true"
                />
                <q-btn
                  color="primary"
                  icon="add"
                  :label="t('engagementDetail.newFinding')"
                  no-caps
                  @click="openCreateFinding(tab.key)"
                />
              </div>
            </div>

            <!-- Sub-tabs de sesiones (Initial Execution, Retest 1, etc.) -->
            <div class="row items-center q-mb-md">
              <q-tabs
                :model-value="getActiveSession(tab.key)"
                class="text-grey-8"
                active-color="primary"
                indicator-color="primary"
                dense
                no-caps
                align="left"
                @update:model-value="val => switchSession(tab.key, val)"
              >
                <q-tab
                  v-for="sess in getTabSessions(tab.key)"
                  :key="sess.key"
                  :name="sess.key"
                  :label="sess.label"
                />
              </q-tabs>
              <q-btn
                flat round dense
                icon="add_circle"
                color="primary"
                class="q-ml-sm"
                @click="openAddSession(tab.key)"
              >
                <q-tooltip>{{ t('engagementDetail.addRetest') }}</q-tooltip>
              </q-btn>
              <q-btn
                v-if="getActiveSession(tab.key) !== 'initial'"
                flat round dense
                icon="delete"
                color="red-5"
                class="q-ml-xs"
                @click="confirmDeleteSession(tab.key, getActiveSession(tab.key))"
              >
                <q-tooltip>{{ t('engagementDetail.deleteSession') }}</q-tooltip>
              </q-btn>
              <q-space />
              <q-btn
                round flat dense
                icon="view_column"
                color="grey-7"
              >
                <q-tooltip>{{ t('engagementDetail.configColumns') }}</q-tooltip>
                <q-menu>
                  <q-list dense style="min-width: 200px">
                    <q-item-label header class="text-caption text-grey-7">{{ t('engagementDetail.visibleColumns') }}</q-item-label>
                    <q-item
                      v-for="col in allFindingColumns.filter(c => c.name !== 'actions')"
                      :key="col.name"
                      tag="label"
                      dense
                    >
                      <q-item-section side>
                        <q-checkbox
                          :model-value="visibleColumns.includes(col.name)"
                          dense
                          @update:model-value="toggleColumn(col.name)"
                        />
                      </q-item-section>
                      <q-item-section>{{ col.label }}</q-item-section>
                    </q-item>
                    <q-separator />
                    <q-item clickable dense v-close-popup @click="resetColumns">
                      <q-item-section class="text-caption text-center text-primary">{{ t('common.reset') }}</q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </q-btn>
            </div>

            <q-separator class="q-mb-md" />

            <q-banner v-if="findingsStore.findings.length === 0 && !findingsStore.loading" class="bg-grey-2" rounded>
              {{ t('engagementDetail.noFindings') }}
            </q-banner>

            <q-table
              v-else
              :rows="findingsStore.findings"
              :columns="findingColumns"
              row-key="_id"
              flat bordered
              :pagination="{ rowsPerPage: 10 }"
              class="clickable-rows"
              @row-click="(evt, row) => $router.push(`/engagements/${engagementId}/findings/${row._id}`)"
            >
              <template #body-cell-severity="props">
                <q-td :props="props">
                  <q-badge :color="severityColor(props.row.severity)" :label="props.row.severity" />
                </q-td>
              </template>

              <template #body-cell-detectionStatus="props">
                <q-td :props="props">
                  <q-badge
                    :color="detectionStatusColor(props.row.blueTeam?.detectionStatus)"
                    :label="detectionStatusLabel(props.row.blueTeam?.detectionStatus)"
                    class="cursor-pointer"
                    @click.stop
                  >
                    <q-menu auto-close>
                      <q-list dense style="min-width: 150px">
                        <q-item
                          v-for="opt in detectionOptions"
                          :key="opt.value"
                          clickable
                          :active="(props.row.blueTeam?.detectionStatus || 'none') === opt.value"
                          @click="updateDetectionStatus(props.row, opt.value)"
                        >
                          <q-item-section side>
                            <q-badge :color="detectionStatusColor(opt.value)" :label="opt.label" />
                          </q-item-section>
                        </q-item>
                      </q-list>
                    </q-menu>
                  </q-badge>
                </q-td>
              </template>

              <template #body-cell-status="props">
                <q-td :props="props">
                  <q-badge
                    :color="findingStatusColor(props.row.status)"
                    :label="findingStatusLabel(props.row.status)"
                    class="cursor-pointer"
                    @click.stop
                  >
                    <q-menu auto-close>
                      <q-list dense style="min-width: 150px">
                        <q-item
                          v-for="opt in findingStatusOptions"
                          :key="opt.value"
                          clickable
                          :active="props.row.status === opt.value"
                          @click="updateFindingStatus(props.row, opt.value)"
                        >
                          <q-item-section side>
                            <q-badge :color="findingStatusColor(opt.value)" :label="opt.label" />
                          </q-item-section>
                        </q-item>
                      </q-list>
                    </q-menu>
                  </q-badge>
                </q-td>
              </template>

              <template #body-cell-redOutcome="props">
                <q-td :props="props">
                  <q-badge
                    v-if="props.row.redTeam?.outcome"
                    :color="redOutcomeColor(props.row.redTeam.outcome)"
                    :label="redOutcomeLabel(props.row.redTeam.outcome)"
                  />
                  <span v-else class="text-grey-5">—</span>
                </q-td>
              </template>

              <template #body-cell-carryOver="props">
                <q-td :props="props">
                  <q-checkbox
                    :model-value="props.row.carryOver || false"
                    color="primary"
                    @update:model-value="val => toggleCarryOver(props.row, val)"
                  >
                    <q-tooltip>{{ t('engagementDetail.carryOverTooltip') }}</q-tooltip>
                  </q-checkbox>
                </q-td>
              </template>

              <template #body-cell-actions="props">
                <q-td :props="props">
                  <q-btn
                    flat round dense icon="edit" color="primary"
                    @click.stop="$router.push(`/engagements/${engagementId}/findings/${props.row._id}`)"
                  >
                    <q-tooltip>{{ t('common.edit') }}</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat round dense icon="delete" color="red"
                    @click.stop="confirmDeleteFinding(props.row)"
                  >
                    <q-tooltip>{{ t('common.delete') }}</q-tooltip>
                  </q-btn>
                </q-td>
              </template>
            </q-table>
          </template>

          <!-- Si tipo = "notes" → área de texto libre -->
          <template v-else-if="tab.type === 'notes'">
            <q-card flat bordered>
              <q-card-section>
                <div class="text-h6 q-mb-md">{{ tab.label }}</div>
                <q-input
                  v-model="tabNotes[tab.key]"
                  type="textarea"
                  outlined
                  autogrow
                  input-style="min-height: 200px"
                  :placeholder="t('engagementDetail.notesPlaceholder', { label: tab.label })"
                />
              </q-card-section>
              <q-card-actions align="right" class="q-pa-md">
                <q-btn
                  color="primary"
                  icon="save"
                  :label="t('engagementDetail.saveNotes')"
                  no-caps
                  @click="saveTabNotes(tab.key)"
                  :loading="savingNotes"
                />
              </q-card-actions>
            </q-card>
          </template>

          <!-- Fallback para tipos futuros -->
          <template v-else>
            <q-banner class="bg-grey-2" rounded>
              {{ t('engagementDetail.fallbackContent', { label: tab.label, type: tab.type }) }}
            </q-banner>
          </template>

        </q-tab-panel>
      </q-tab-panels>
    </template>

    <!-- DIÁLOGO GENERAR INFORME -->
    <q-dialog v-model="showReportDialog" persistent>
      <q-card style="min-width: 400px">
        <q-card-section class="bg-primary text-white">
          <div class="text-h6">{{ t('reportDialog.title') }}</div>
          <div class="text-caption">{{ engagement?.name }}</div>
        </q-card-section>

        <q-card-section>
          <q-select
            v-model="selectedTemplateId"
            :options="templateOptions"
            :label="t('reportDialog.selectTemplate') + ' *'"
            outlined dense emit-value map-options
          />
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat :label="t('common.cancel')" no-caps @click="showReportDialog = false" />
          <q-btn
            color="primary"
            icon="download"
            :label="t('reportDialog.generate')"
            no-caps
            :loading="generatingReport"
            :disable="!selectedTemplateId"
            @click="doGenerateReport"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- DIÁLOGO CREAR FINDING -->
    <q-dialog v-model="showCreateDialog" persistent>
      <q-card style="width: 600px; max-width: 90vw;">
        <q-card-section class="bg-primary text-white">
          <div class="text-h6">{{ t('createFindingDialog.title') }}</div>
        </q-card-section>

        <q-card-section>
          <q-form @submit.prevent="onCreateFinding" class="q-gutter-md">
            <q-input
              v-model="findingForm.title"
              :label="t('createFindingDialog.findingTitle')"
              outlined dense
              :rules="[val => !!val || t('common.required')]"
            />
            <q-input
              v-model="findingForm.techniqueId"
              :label="t('createFindingDialog.technique')"
              outlined dense
              :rules="[val => !!val || t('common.required')]"
            />
            <q-select
              v-model="findingForm.severity"
              :label="t('createFindingDialog.severity')"
              outlined dense
              :options="['critical', 'high', 'medium', 'low', 'info']"
              :rules="[val => !!val || t('common.required')]"
            />

            <q-banner v-if="createError" class="bg-red-1 text-red-8" rounded dense>
              {{ createError }}
            </q-banner>

            <div class="row justify-end q-gutter-sm">
              <q-btn flat :label="t('common.cancel')" no-caps @click="showCreateDialog = false" />
              <q-btn type="submit" :label="t('common.create')" color="primary" no-caps :loading="creating" />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- DIÁLOGO AÑADIR SESIÓN -->
    <q-dialog v-model="showSessionDialog" persistent>
      <q-card style="min-width: 400px">
        <q-card-section class="bg-primary text-white">
          <div class="text-h6">{{ t('sessionDialog.title') }}</div>
        </q-card-section>
        <q-card-section class="q-gutter-md">
          <q-input
            v-model="sessionForm.label"
            :label="t('sessionDialog.sessionName')"
            outlined dense
            :rules="[val => !!val || t('common.required')]"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat :label="t('common.cancel')" no-caps @click="showSessionDialog = false" />
          <q-btn
            color="primary"
            :label="t('sessionDialog.add')"
            no-caps
            :loading="addingSession"
            :disable="!sessionForm.label"
            @click="doAddSession"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- DIÁLOGO IMPORTAR FINDINGS -->
    <ImportFindingsDialog
      v-model="showImportDialog"
      :engagement-id="engagementId"
      :tabs="dynamicTabs"
      :current-tab="importTabKey"
      @imported="onImported"
    />

  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, reactive, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useEngagementsStore } from '../stores/engagements'
import { useFindingsStore } from '../stores/findings'
import { useTemplatesStore } from '../stores/templates'
import { useEngagementTypesStore } from '../stores/engagementTypes'
import { api } from '../boot/axios'
import ImportFindingsDialog from '../components/ImportFindingsDialog.vue'

const { t } = useI18n()
const $q = useQuasar()
const route = useRoute()
const engagementsStore = useEngagementsStore()
const findingsStore = useFindingsStore()
const templatesStore = useTemplatesStore()
const typesStore = useEngagementTypesStore()

const engagementId = route.params.id
const engagement = ref(null)
const loading = ref(true)
const activeTab = ref('')
const activeTabKey = ref('killchain')
const activeSessionPerTab = reactive({})  // { tabKey: 'initial' }

function openCreateFinding (tabKey) {
  activeTabKey.value = tabKey
  findingForm.value = { title: '', techniqueId: '', severity: 'high' }
  showCreateDialog.value = true
}

// ============================================================
// Sesiones de ejecución por pestaña
// ============================================================
const tabSessionsData = reactive({})  // { tabKey: [{ key, label, order }] }
const showSessionDialog = ref(false)
const addingSession = ref(false)
const sessionForm = reactive({ label: '', tabKey: '' })

function getTabSessions (tabKey) {
  return tabSessionsData[tabKey] || [{ key: 'initial', label: 'Initial Execution', order: 0 }]
}

function getActiveSession (tabKey) {
  return activeSessionPerTab[tabKey] || 'initial'
}

async function loadTabSessions (tabKey) {
  try {
    const { data } = await api.get(`/engagements/${engagementId}/sessions/${tabKey}`)
    tabSessionsData[tabKey] = data.sessions
  } catch {
    tabSessionsData[tabKey] = [{ key: 'initial', label: 'Initial Execution', order: 0 }]
  }
}

function switchSession (tabKey, sessionKey) {
  activeSessionPerTab[tabKey] = sessionKey
  findingsStore.fetchAll(engagementId, tabKey, sessionKey)
}

function openAddSession (tabKey) {
  sessionForm.tabKey = tabKey
  const sessions = getTabSessions(tabKey)
  const retestCount = sessions.filter(s => s.key.startsWith('retest')).length
  sessionForm.label = `Retest ${retestCount + 1}`
  showSessionDialog.value = true
}

async function doAddSession () {
  addingSession.value = true
  try {
    const key = sessionForm.label.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '')
    const { data } = await api.post(`/engagements/${engagementId}/sessions/${sessionForm.tabKey}`, {
      key,
      label: sessionForm.label
    })
    tabSessionsData[sessionForm.tabKey] = data.sessions
    activeSessionPerTab[sessionForm.tabKey] = key
    await findingsStore.fetchAll(engagementId, sessionForm.tabKey, key)
    showSessionDialog.value = false
    $q.notify({ type: 'positive', message: t('engagementDetail.sessionAdded', { name: sessionForm.label }) })
  } catch (err) {
    const msg = err.response?.data?.error || err.message || t('engagementDetail.errorAddingSession')
    $q.notify({ type: 'negative', message: msg })
  } finally {
    addingSession.value = false
  }
}

function confirmDeleteSession (tabKey, sessionKey) {
  const session = getTabSessions(tabKey).find(s => s.key === sessionKey)
  $q.dialog({
    title: t('engagementDetail.deleteSession'),
    message: t('engagementDetail.confirmDeleteSessionMsg', { name: session?.label || sessionKey }),
    cancel: true,
    persistent: true,
    color: 'red'
  }).onOk(async () => {
    try {
      const { data } = await api.delete(`/engagements/${engagementId}/sessions/${tabKey}/${sessionKey}`)
      tabSessionsData[tabKey] = data.sessions
      activeSessionPerTab[tabKey] = 'initial'
      await findingsStore.fetchAll(engagementId, tabKey, 'initial')
      $q.notify({ type: 'positive', message: t('engagementDetail.sessionDeleted') })
    } catch (err) {
      const msg = err.response?.data?.error || err.message || t('engagementDetail.errorDeletingSession')
      $q.notify({ type: 'negative', message: msg })
    }
  })
}

// Pestañas dinámicas según tipo de engagement
const generalTab = { key: 'general', label: 'General Information', icon: 'info', type: 'findings' }

const dynamicTabs = computed(() => {
  const engType = engagement.value?.engagementType
  let typeTabs = null

  // Si engagementType está populado (objeto), usar sus tabs directamente
  if (engType && typeof engType === 'object' && engType.tabs?.length) {
    typeTabs = [...engType.tabs].sort((a, b) => a.order - b.order)
  } else {
    // Si es solo un ID string, buscar en el store
    const typeId = typeof engType === 'object' ? engType?._id : engType
    if (typeId) {
      const type = typesStore.types.find(t => t._id === typeId)
      if (type && type.tabs.length) {
        typeTabs = type.tabs.sort((a, b) => a.order - b.order)
      }
    }
  }

  if (typeTabs) {
    // General Information siempre primera, luego las del tipo (sin duplicar si el tipo ya la incluye)
    if (typeTabs.some(t => t.key === 'general')) return typeTabs
    return [generalTab, ...typeTabs]
  }

  // Pestañas por defecto si no tiene tipo asignado
  return [
    generalTab,
    { key: 'killchain', label: 'Kill Chain', icon: 'security', type: 'findings' }
  ]
})

watch(activeTab, (newTab) => {
  const tab = dynamicTabs.value.find(t => t.key === newTab)
  if (tab && tab.type === 'findings') {
    loadTabSessions(newTab)
    const session = getActiveSession(newTab)
    findingsStore.fetchAll(engagementId, newTab, session)
  }
})

// ============================================================
// General Information (editable)
// ============================================================
const saving = ref(false)
const editForm = reactive({
  name: '',
  clientName: '',
  contactName: '',
  contactEmail: '',
  startDate: '',
  endDate: '',
  status: 'draft',
  scope: '',
  notes: ''
})

// Snapshot original para detectar cambios
const originalForm = ref({})

const statusOptions = computed(() => [
  { label: t('engagementStatus.draft'), value: 'draft' },
  { label: t('engagementStatus.active'), value: 'active' },
  { label: t('engagementStatus.in_review'), value: 'in_review' },
  { label: t('engagementStatus.completed'), value: 'completed' },
  { label: t('engagementStatus.archived'), value: 'archived' }
])

function populateForm (e) {
  editForm.name = e.name || ''
  editForm.clientName = e.client?.name || ''
  editForm.contactName = e.client?.contactName || ''
  editForm.contactEmail = e.client?.contactEmail || ''
  editForm.startDate = e.startDate ? e.startDate.substring(0, 10) : ''
  editForm.endDate = e.endDate ? e.endDate.substring(0, 10) : ''
  editForm.status = e.status || 'draft'
  editForm.scope = e.scope || ''
  editForm.notes = e.notes || ''
  originalForm.value = { ...editForm }
}

const hasChanges = computed(() => {
  return JSON.stringify(editForm) !== JSON.stringify(originalForm.value)
})

async function saveEngagement () {
  saving.value = true
  try {
    const payload = {
      name: editForm.name,
      client: {
        name: editForm.clientName,
        contactName: editForm.contactName,
        contactEmail: editForm.contactEmail || undefined
      },
      startDate: editForm.startDate ? editForm.startDate + 'T00:00:00.000Z' : undefined,
      endDate: editForm.endDate ? editForm.endDate + 'T00:00:00.000Z' : undefined,
      status: editForm.status,
      scope: editForm.scope,
      notes: editForm.notes
    }
    const updated = await engagementsStore.update(engagementId, payload)
    engagement.value = updated.engagement || updated
    populateForm(engagement.value)
    $q.notify({ type: 'positive', message: t('engagementDetail.engagementUpdated') })
  } catch (error) {
    const data = error.response?.data || error
    let msg = data.error || data.message || t('errors.updating')
    if (data.details?.length) {
      msg += ': ' + data.details.map(d => d.message).join(', ')
    }
    $q.notify({ type: 'negative', message: msg })
  } finally {
    saving.value = false
  }
}

// ============================================================
// Kill Chain — Findings
// ============================================================
const showCreateDialog = ref(false)
const creating = ref(false)
const createError = ref('')

const findingForm = ref({
  title: '',
  techniqueId: '',
  severity: 'high'
})

const allFindingColumns = computed(() => [
  { name: 'title', label: t('findingColumns.title'), field: 'title', align: 'left', sortable: true },
  { name: 'techniqueId', label: t('findingColumns.technique'), field: 'techniqueId', align: 'center', sortable: true },
  { name: 'tactic', label: t('findingColumns.tactic'), field: row => row.tacticRef?.name || '', align: 'center', sortable: true },
  { name: 'severity', label: t('findingColumns.severity'), field: 'severity', align: 'center', sortable: true },
  { name: 'detectionStatus', label: t('findingColumns.detection'), field: row => row.blueTeam?.detectionStatus || 'none', align: 'center', sortable: true },
  { name: 'detectionMethod', label: t('findingColumns.detectionMethod'), field: row => row.blueTeam?.detectionMethod || '', align: 'left', sortable: true },
  { name: 'timeToDetect', label: t('findingColumns.timeToDetect'), field: row => row.blueTeam?.timeToDetect || '', align: 'center', sortable: true },
  { name: 'timeToRespond', label: t('findingColumns.timeToRespond'), field: row => row.blueTeam?.timeToRespond || '', align: 'center', sortable: true },
  { name: 'redOutcome', label: t('findingColumns.redOutcome'), field: row => row.redTeam?.outcome || '', align: 'center', sortable: true },
  { name: 'status', label: t('findingColumns.status'), field: 'status', align: 'center', sortable: true },
  { name: 'carryOver', label: t('findingColumns.carryOver'), field: 'carryOver', align: 'center' },
  { name: 'createdAt', label: t('findingColumns.createdAt'), field: row => row.createdAt ? new Date(row.createdAt).toLocaleDateString() : '', align: 'center', sortable: true },
  { name: 'updatedAt', label: t('findingColumns.updatedAt'), field: row => row.updatedAt ? new Date(row.updatedAt).toLocaleDateString() : '', align: 'center', sortable: true },
  { name: 'actions', label: t('findingColumns.actions'), field: '_id', align: 'center' }
])

const defaultVisibleColumns = ['title', 'techniqueId', 'severity', 'detectionStatus', 'status', 'carryOver']

const COLUMNS_STORAGE_KEY = 'uchimattack-finding-columns'
const visibleColumns = ref(
  JSON.parse(localStorage.getItem(COLUMNS_STORAGE_KEY) || 'null') || [...defaultVisibleColumns]
)

const findingColumns = computed(() =>
  allFindingColumns.value.filter(c => c.name === 'actions' || visibleColumns.value.includes(c.name))
)

function toggleColumn (name) {
  const idx = visibleColumns.value.indexOf(name)
  if (idx >= 0) {
    if (visibleColumns.value.length > 1) visibleColumns.value.splice(idx, 1)
  } else {
    visibleColumns.value.push(name)
  }
  localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(visibleColumns.value))
}

function resetColumns () {
  visibleColumns.value = [...defaultVisibleColumns]
  localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(visibleColumns.value))
}

async function toggleCarryOver (finding, val) {
  try {
    await findingsStore.update(engagementId, finding._id, { carryOver: val })
    // Actualizar el finding en la lista local sin recargar toda la tabla
    finding.carryOver = val
  } catch {
    $q.notify({ type: 'negative', message: t('errors.carryOverUpdate') })
  }
}

async function onCreateFinding () {
  creating.value = true
  createError.value = ''
  try {
    const currentSession = getActiveSession(activeTabKey.value)
    await findingsStore.create(engagementId, { ...findingForm.value, tabKey: activeTabKey.value, session: currentSession })
    await findingsStore.fetchAll(engagementId, activeTabKey.value, currentSession)
    showCreateDialog.value = false
    findingForm.value = { title: '', techniqueId: '', severity: 'high' }
    $q.notify({ type: 'positive', message: t('engagementDetail.findingCreated') })
  } catch (err) {
    const data = err.response?.data || err
    let msg = data?.error || data?.message || err?.message || t('errors.generic')
    if (data?.details?.length) {
      msg += ': ' + data.details.map(d => d.message || d).join(', ')
    }
    $q.notify({ type: 'negative', message: msg })
  } finally {
    creating.value = false
  }
}

function confirmDeleteFinding (finding) {
  $q.dialog({
    title: t('engagementDetail.confirmDeleteFinding'),
    message: t('engagementDetail.confirmDeleteFindingMsg', { title: finding.title }),
    cancel: true,
    persistent: true,
    color: 'red'
  }).onOk(async () => {
    try {
      await findingsStore.remove(engagementId, finding._id)
      $q.notify({ type: 'positive', message: t('engagementDetail.findingDeleted') })
    } catch (err) {
      const data = err.response?.data || err
      const msg = data?.error || data?.message || err?.message || t('errors.generic')
      $q.notify({ type: 'negative', message: t('errors.deleting') + ': ' + msg })
    }
  })
}

// ============================================================
// Notas por pestaña
// ============================================================
const tabNotes = reactive({})
const savingNotes = ref(false)

async function saveTabNotes (tabKey) {
  savingNotes.value = true
  try {
    // Guardar en el campo notes del engagement con prefijo de pestaña
    const currentNotes = engagement.value.notes || ''
    const marker = `[${tabKey}]`
    const regex = new RegExp(`\\[${tabKey}\\][\\s\\S]*?(?=\\[|$)`)
    const newSection = `${marker}\n${tabNotes[tabKey] || ''}\n`
    const updatedNotes = currentNotes.match(regex)
      ? currentNotes.replace(regex, newSection)
      : currentNotes + '\n' + newSection

    await engagementsStore.update(engagementId, { notes: updatedNotes })
    $q.notify({ type: 'positive', message: t('engagementDetail.notesSaved') })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('engagementDetail.errorSavingNotes') })
  } finally {
    savingNotes.value = false
  }
}

// ============================================================
// Generar informe
// ============================================================
const showImportDialog = ref(false)
const importTabKey = ref('killchain')

function openImport (tabKey) {
  importTabKey.value = tabKey
  showImportDialog.value = true
}

async function onImported (tabKeys) {
  if (Array.isArray(tabKeys) && tabKeys.length) {
    for (const tabKey of tabKeys) {
      const session = getActiveSession(tabKey)
      await findingsStore.fetchAll(engagementId, tabKey, session)
    }
  } else {
    const session = getActiveSession(activeTab.value)
    await findingsStore.fetchAll(engagementId, activeTab.value, session)
  }
}

const showReportDialog = ref(false)
const generatingReport = ref(false)
const selectedTemplateId = ref(null)

const templateOptions = computed(() =>
  templatesStore.templates.map(t => ({
    label: t.name + (t.isDefault ? ' (Default)' : ''),
    value: t._id
  }))
)

async function doGenerateReport () {
  generatingReport.value = true
  try {
    const response = await templatesStore.generateReport(engagementId, selectedTemplateId.value)

    const blob = new Blob([response.data], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const disposition = response.headers['content-disposition']
    let filename = 'informe.docx'
    if (disposition) {
      const match = disposition.match(/filename="?([^"]+)"?/)
      if (match) filename = match[1]
    }
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)

    showReportDialog.value = false
    $q.notify({ type: 'positive', message: t('engagementDetail.reportDownloaded', { filename }) })
  } catch (error) {
    const data = error.response?.data || error
    let msg = data.error || data.message || t('engagementDetail.errorGeneratingReport')
    if (data.details?.length) {
      msg += ': ' + data.details.map(d => d.message).join(', ')
    }
    $q.notify({ type: 'negative', message: msg })
  } finally {
    generatingReport.value = false
  }
}

// ============================================================
// Exportar findings (CSV / JSON)
// ============================================================
async function exportFindings (format) {
  try {
    const response = await api.get(`/engagements/${engagementId}/findings/export`, {
      params: { format },
      responseType: 'blob'
    })

    const mimeTypes = { json: 'application/json', yaml: 'text/yaml', csv: 'text/csv' }
    const blob = new Blob([response.data], {
      type: mimeTypes[format] || 'text/csv'
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const disposition = response.headers['content-disposition']
    let filename = `findings.${format}`
    if (disposition) {
      const match = disposition.match(/filename="?([^"]+)"?/)
      if (match) filename = match[1]
    }
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)

    $q.notify({ type: 'positive', message: t('engagementDetail.exportSuccess', { format: format.toUpperCase() }) })
  } catch {
    $q.notify({ type: 'negative', message: t('engagementDetail.exportError', { format: format.toUpperCase() }) })
  }
}

// ============================================================
// Helpers
// ============================================================
function statusColor (status) {
  const colors = { draft: 'grey', active: 'blue', in_review: 'orange', completed: 'green', archived: 'purple' }
  return colors[status] || 'grey'
}

function severityColor (severity) {
  const colors = { critical: 'red-10', high: 'red', medium: 'orange', low: 'blue', info: 'grey' }
  return colors[severity] || 'grey'
}

function detectionStatusColor (status) {
  const colors = {
    none: 'grey',
    telemetry: 'blue-grey',
    alerted: 'orange',
    detected: 'green',
    blocked: 'blue-9'
  }
  return colors[status] || 'grey'
}

function detectionStatusLabel (status) {
  return t(`detectionStatus.${status || 'none'}`)
}

const detectionOptions = computed(() => [
  { value: 'none', label: t('detectionStatus.none') },
  { value: 'telemetry', label: t('detectionStatus.telemetry') },
  { value: 'alerted', label: t('detectionStatus.alerted') },
  { value: 'detected', label: t('detectionStatus.detected') },
  { value: 'blocked', label: t('detectionStatus.blocked') }
])

const findingStatusOptions = computed(() => [
  { value: 'draft', label: t('findingStatus.draft') },
  { value: 'in_review', label: t('findingStatus.in_review') },
  { value: 'validated', label: t('findingStatus.validated') },
  { value: 'disputed', label: t('findingStatus.disputed') }
])

function findingStatusColor (status) {
  const colors = { draft: 'grey', in_review: 'orange', validated: 'green', disputed: 'red' }
  return colors[status] || 'grey'
}

function findingStatusLabel (status) {
  return t(`findingStatus.${status || 'draft'}`)
}

function redOutcomeColor (outcome) {
  const colors = { success: 'red', partial: 'orange', blocked: 'blue-9' }
  return colors[outcome] || 'grey'
}

function redOutcomeLabel (outcome) {
  if (!outcome) return ''
  return t(`redOutcome.${outcome}`)
}

async function updateDetectionStatus (finding, newStatus) {
  try {
    await findingsStore.update(engagementId, finding._id, {
      blueTeam: { ...finding.blueTeam, detectionStatus: newStatus }
    })
    if (!finding.blueTeam) finding.blueTeam = {}
    finding.blueTeam.detectionStatus = newStatus
  } catch {
    $q.notify({ type: 'negative', message: t('errors.detectionUpdate') })
  }
}

async function updateFindingStatus (finding, newStatus) {
  try {
    await findingsStore.update(engagementId, finding._id, { status: newStatus })
    finding.status = newStatus
  } catch {
    $q.notify({ type: 'negative', message: t('errors.statusUpdate') })
  }
}

// ============================================================
// Cargar datos
// ============================================================
onMounted(async () => {
  try {
    const [eng] = await Promise.all([
      engagementsStore.fetchById(engagementId),
      templatesStore.fetchTemplates(),
      typesStore.fetchTypes()
    ])
    engagement.value = eng
    populateForm(engagement.value)

    // Activar pestaña: la del query param ?tab= si existe, o la primera del tipo
    const engType = eng?.engagementType
    const resolvedType = (engType && typeof engType === 'object' && engType.tabs?.length)
      ? engType
      : typesStore.types.find(t => t._id === (typeof engType === 'object' ? engType?._id : engType))
    const defaultTabKey = (resolvedType && resolvedType.tabs.length) ? resolvedType.tabs.sort((a, b) => a.order - b.order)[0].key : 'general'
    const requestedTab = route.query.tab
    const targetTabKey = (requestedTab && dynamicTabs.value.some(t => t.key === requestedTab))
      ? requestedTab
      : defaultTabKey
    activeTab.value = targetTabKey

    // Cargar sesiones y findings de la pestaña activa
    const targetTab = dynamicTabs.value.find(t => t.key === targetTabKey)
    if (targetTab && targetTab.type === 'findings') {
      await loadTabSessions(targetTabKey)
      const session = getActiveSession(targetTabKey)
      await findingsStore.fetchAll(engagementId, targetTabKey, session)
    }
  } catch (error) {
    $q.notify({ type: 'negative', message: error.error || error.message || t('errors.loading') })
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.clickable-rows :deep(tbody tr) {
  cursor: pointer;
}
.clickable-rows :deep(tbody tr:hover) {
  background: rgba(0, 0, 0, 0.04);
}
</style>
