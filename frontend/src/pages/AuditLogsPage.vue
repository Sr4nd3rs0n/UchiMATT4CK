<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="col">
        <h5 class="q-my-none text-primary">{{ t('auditLogs.title') }}</h5>
        <p class="text-grey-7 q-mb-none">{{ t('auditLogs.subtitle') }}</p>
      </div>
    </div>

    <!-- Filtros -->
    <q-card flat bordered class="q-mb-md">
      <q-card-section>
        <div class="row q-col-gutter-sm items-end">
          <div class="col-12 col-sm-3">
            <q-input
              v-model="filters.search"
              :label="t('auditLogs.search')"
              outlined
              dense
              clearable
              debounce="400"
              @update:model-value="onFilter"
            >
              <template #prepend>
                <q-icon name="search" />
              </template>
            </q-input>
          </div>
          <div class="col-12 col-sm-2">
            <q-select
              v-model="filters.action"
              :options="actionOptions"
              :label="t('auditLogs.action')"
              outlined
              dense
              clearable
              emit-value
              map-options
              @update:model-value="onFilter"
            />
          </div>
          <div class="col-12 col-sm-2">
            <q-select
              v-model="filters.result"
              :options="resultOptions"
              :label="t('auditLogs.result')"
              outlined
              dense
              clearable
              emit-value
              map-options
              @update:model-value="onFilter"
            />
          </div>
          <div class="col-12 col-sm-2">
            <q-input
              v-model="filters.dateFrom"
              :label="t('auditLogs.from')"
              type="date"
              outlined
              dense
              clearable
              @update:model-value="onFilter"
            />
          </div>
          <div class="col-12 col-sm-2">
            <q-input
              v-model="filters.dateTo"
              :label="t('auditLogs.to')"
              type="date"
              outlined
              dense
              clearable
              @update:model-value="onFilter"
            />
          </div>
          <div class="col-12 col-sm-1">
            <q-btn flat icon="refresh" color="primary" @click="onFilter" dense>
              <q-tooltip>{{ t('common.refresh') }}</q-tooltip>
            </q-btn>
          </div>
        </div>
      </q-card-section>
    </q-card>

    <!-- Tabla -->
    <q-table
      :rows="store.logs"
      :columns="columns"
      row-key="_id"
      :loading="store.loading"
      flat
      bordered
      :pagination="tablePagination"
      @request="onRequest"
    >
      <!-- Columna acción -->
      <template #body-cell-action="props">
        <q-td :props="props">
          <q-badge :color="actionColor(props.row.action)" :label="props.row.action" />
        </q-td>
      </template>

      <!-- Columna resultado -->
      <template #body-cell-result="props">
        <q-td :props="props">
          <q-icon
            :name="resultIcon(props.row.result)"
            :color="resultColor(props.row.result)"
            size="sm"
          >
            <q-tooltip>{{ props.row.result }}</q-tooltip>
          </q-icon>
        </q-td>
      </template>

      <!-- Columna fecha -->
      <template #body-cell-createdAt="props">
        <q-td :props="props">
          {{ formatDate(props.row.createdAt) }}
        </q-td>
      </template>

      <!-- Columna detalles -->
      <template #body-cell-details="props">
        <q-td :props="props">
          <q-btn
            v-if="props.row.details && Object.keys(props.row.details).length > 0"
            flat round dense
            icon="info"
            color="primary"
            size="sm"
            @click="showDetails(props.row)"
          >
            <q-tooltip>{{ t('auditLogs.details') }}</q-tooltip>
          </q-btn>
          <span v-else class="text-grey-5">—</span>
        </q-td>
      </template>
    </q-table>

    <!-- Dialog: Detalles -->
    <q-dialog v-model="detailsDialogOpen">
      <q-card style="min-width: 500px; max-width: 700px">
        <q-card-section class="bg-primary text-white">
          <div class="text-h6">{{ t('auditLogs.eventDetails') }}</div>
        </q-card-section>

        <q-card-section v-if="selectedLog">
          <div class="q-gutter-sm">
            <div><strong>{{ t('auditLogs.action') }}:</strong> {{ selectedLog.action }}</div>
            <div><strong>{{ t('auditLogs.user') }}:</strong> {{ selectedLog.username }}</div>
            <div><strong>{{ t('auditLogs.ip') }}:</strong> {{ selectedLog.ip || '—' }}</div>
            <div><strong>{{ t('common.date') }}:</strong> {{ formatDate(selectedLog.createdAt) }}</div>
            <div><strong>{{ t('auditLogs.result') }}:</strong>
              <q-badge :color="resultColor(selectedLog.result)" :label="selectedLog.result" />
            </div>
            <div v-if="selectedLog.resourceType">
              <strong>{{ t('auditLogs.resource') }}:</strong> {{ selectedLog.resourceType }}
              <span v-if="selectedLog.resourceId"> ({{ selectedLog.resourceId }})</span>
            </div>
            <div v-if="selectedLog.userAgent">
              <strong>User-Agent:</strong>
              <span class="text-caption text-grey-7">{{ selectedLog.userAgent }}</span>
            </div>
            <q-separator class="q-my-sm" />
            <div><strong>{{ t('auditLogs.details') }}:</strong></div>
            <pre class="bg-grey-2 q-pa-sm rounded-borders text-caption" style="white-space: pre-wrap; word-break: break-all;">{{ JSON.stringify(selectedLog.details, null, 2) }}</pre>
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat :label="t('common.close')" color="primary" @click="detailsDialogOpen = false" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuditLogsStore } from '../stores/auditLogs'

const { t } = useI18n()
const store = useAuditLogsStore()

// --- Filtros ---
const filters = reactive({
  search: '',
  action: null,
  result: null,
  dateFrom: null,
  dateTo: null
})

// --- Paginación de tabla (server-side) ---
const tablePagination = computed(() => ({
  page: store.pagination.page,
  rowsPerPage: store.pagination.limit,
  rowsNumber: store.pagination.total,
  sortBy: 'createdAt',
  descending: true
}))

// --- Dialog detalles ---
const detailsDialogOpen = ref(false)
const selectedLog = ref(null)

// --- Columnas ---
const columns = computed(() => [
  { name: 'createdAt', label: t('common.date'), field: 'createdAt', align: 'left', sortable: true },
  { name: 'action', label: t('auditLogs.action'), field: 'action', align: 'left' },
  { name: 'username', label: t('auditLogs.user'), field: 'username', align: 'left' },
  { name: 'ip', label: t('auditLogs.ip'), field: 'ip', align: 'left' },
  { name: 'result', label: t('auditLogs.result'), field: 'result', align: 'center' },
  { name: 'resourceType', label: t('auditLogs.resource'), field: 'resourceType', align: 'center' },
  { name: 'details', label: t('auditLogs.details'), field: 'details', align: 'center' }
])

// --- Opciones de filtro ---
const resultOptions = computed(() => [
  { label: t('auditLogs.resultOptions.success'), value: 'success' },
  { label: t('auditLogs.resultOptions.failure'), value: 'failure' },
  { label: t('auditLogs.resultOptions.error'), value: 'error' }
])

const actionOptions = computed(() =>
  store.actions.map(a => ({ label: a, value: a }))
)

// --- Helpers ---
function actionColor (action) {
  if (action.includes('login') || action.includes('logout')) return 'blue'
  if (action.includes('create') || action.includes('enable')) return 'green'
  if (action.includes('update') || action.includes('change')) return 'orange'
  if (action.includes('delete') || action.includes('disable') || action.includes('reset')) return 'red'
  if (action.includes('sync') || action.includes('generate')) return 'primary'
  return 'grey'
}

function resultColor (result) {
  const colors = { success: 'green', failure: 'orange', error: 'red' }
  return colors[result] || 'grey'
}

function resultIcon (result) {
  const icons = { success: 'check_circle', failure: 'warning', error: 'error' }
  return icons[result] || 'help'
}

function formatDate (dateStr) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleString(undefined, {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

function showDetails (log) {
  selectedLog.value = log
  detailsDialogOpen.value = true
}

// --- Cargar datos ---
function buildParams (page = 1, limit = 50) {
  const params = { page, limit }
  if (filters.search) params.search = filters.search
  if (filters.action) params.action = filters.action
  if (filters.result) params.result = filters.result
  if (filters.dateFrom) params.dateFrom = filters.dateFrom
  if (filters.dateTo) params.dateTo = filters.dateTo
  return params
}

function onFilter () {
  store.fetchLogs(buildParams(1))
}

function onRequest (props) {
  const { page, rowsPerPage } = props.pagination
  store.fetchLogs(buildParams(page, rowsPerPage))
}

onMounted(() => {
  store.fetchActions()
  store.fetchLogs(buildParams())
})
</script>
