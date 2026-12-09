<template>
  <q-page padding>

    <div class="row items-center justify-between q-mb-lg">
      <div>
        <h4 class="q-ma-none">{{ t('dashboard.title') }}</h4>
        <p class="text-grey-7 q-mb-none">{{ t('dashboard.subtitle') }}</p>
      </div>
      <div class="row items-center q-gutter-sm">
        <q-select
          v-model="selectedEngagement"
          :options="engagementOptions"
          multiple
          :label="t('dashboard.filterByEngagement')"
          outlined dense
          emit-value
          map-options
          clearable
          style="min-width: 280px"
          @update:model-value="onEngagementChange"
        >
          <template #prepend>
            <q-icon name="filter_list" />
          </template>
        </q-select>
        <q-btn flat round icon="refresh" color="primary" :loading="loading" @click="loadStats">
          <q-tooltip>{{ t('common.refresh') }}</q-tooltip>
        </q-btn>
      </div>
    </div>

    <!-- SELECTOR DE SESIONES (aparece cuando hay 1 engagement seleccionado) -->
    <q-card v-if="selectedEngagement.length === 1 && availableSessions.length > 1" flat bordered class="q-mb-lg q-pa-md">
      <div class="row items-center q-gutter-md">
        <q-icon name="compare_arrows" size="24px" color="primary" />
        <div class="text-subtitle2 text-weight-medium">{{ t('dashboard.compareSessions') }}</div>
        <q-select
          v-model="selectedSessions"
          :options="sessionOptions"
          multiple
          :label="t('dashboard.selectSessions')"
          outlined dense
          emit-value
          map-options
          style="min-width: 300px"
          @update:model-value="onSessionChange"
        />
        <q-btn
          v-if="selectedSessions.length >= 2"
          color="primary"
          icon="analytics"
          :label="t('common.compare')"
          no-caps dense
          :loading="loadingCompare"
          @click="loadCompare"
        />
      </div>
    </q-card>

    <div v-if="loading && !stats" class="flex flex-center q-pa-xl">
      <q-spinner-dots color="primary" size="40px" />
    </div>

    <template v-if="stats">

      <!-- FILA 1: Contadores principales -->
      <div class="row q-col-gutter-md q-mb-lg">
        <div class="col-12 col-sm-6 col-md-3">
          <q-card flat bordered class="text-center q-pa-md">
            <q-icon name="work" size="36px" color="primary" />
            <div class="text-h4 text-weight-bold q-mt-sm">{{ stats.engagements.total }}</div>
            <div class="text-grey-7">{{ t('dashboard.engagements') }}</div>
          </q-card>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <q-card flat bordered class="text-center q-pa-md">
            <q-icon name="bug_report" size="36px" color="red" />
            <div class="text-h4 text-weight-bold q-mt-sm">{{ stats.findings.total }}</div>
            <div class="text-grey-7">{{ t('dashboard.findings') }}</div>
          </q-card>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <q-card flat bordered class="text-center q-pa-md">
            <q-icon name="visibility" size="36px" color="blue" />
            <div class="text-h4 text-weight-bold q-mt-sm">{{ stats.findings.detection.detectionRate }}%</div>
            <div class="text-grey-7">{{ t('dashboard.detectionRate') }}</div>
          </q-card>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <q-card flat bordered class="text-center q-pa-md">
            <q-icon name="shield" size="36px" color="green" />
            <div class="text-h4 text-weight-bold q-mt-sm">{{ stats.findings.detection.blockRate }}%</div>
            <div class="text-grey-7">{{ t('dashboard.blockRate') }}</div>
          </q-card>
        </div>
      </div>

      <!-- FILA 2: Gráficas -->
      <div class="row q-col-gutter-md q-mb-lg">

        <!-- Findings por severidad -->
        <div class="col-12 col-md-6">
          <q-card flat bordered class="q-pa-md">
            <div class="text-subtitle1 text-weight-medium q-mb-md">{{ t('dashboard.findingsBySeverity') }}</div>
            <div v-if="severityData.length" class="q-gutter-sm">
              <div v-for="item in severityData" :key="item.label" class="row items-center q-mb-sm">
                <div class="col-2 text-right text-caption text-weight-medium q-pr-sm">{{ item.label }}</div>
                <div class="col-8">
                  <q-linear-progress
                    :value="item.count / stats.findings.total"
                    :color="item.color"
                    size="24px"
                    rounded
                    class="q-mr-sm"
                  >
                    <div class="absolute-full flex flex-center text-white text-caption text-weight-bold">
                      {{ item.count }}
                    </div>
                  </q-linear-progress>
                </div>
                <div class="col-2 text-caption text-grey-7 q-pl-sm">{{ item.percent }}%</div>
              </div>
            </div>
            <div v-else class="text-grey-6 text-center q-pa-lg">{{ t('common.noData') }}</div>
          </q-card>
        </div>

        <!-- Engagements por estado -->
        <div class="col-12 col-md-6">
          <q-card flat bordered class="q-pa-md">
            <div class="text-subtitle1 text-weight-medium q-mb-md">{{ t('dashboard.engagementsByStatus') }}</div>
            <div v-if="statusData.length" class="q-gutter-sm">
              <div v-for="item in statusData" :key="item.label" class="row items-center q-mb-sm">
                <div class="col-3 text-right text-caption text-weight-medium q-pr-sm">{{ item.label }}</div>
                <div class="col-7">
                  <q-linear-progress
                    :value="item.count / stats.engagements.total"
                    :color="item.color"
                    size="24px"
                    rounded
                  >
                    <div class="absolute-full flex flex-center text-white text-caption text-weight-bold">
                      {{ item.count }}
                    </div>
                  </q-linear-progress>
                </div>
                <div class="col-2 text-caption text-grey-7 q-pl-sm">{{ item.percent }}%</div>
              </div>
            </div>
            <div v-else class="text-grey-6 text-center q-pa-lg">{{ t('common.noData') }}</div>
          </q-card>
        </div>
      </div>

      <!-- FILA 3: Detección y tácticas -->
      <div class="row q-col-gutter-md q-mb-lg">

        <!-- Detección vs Bloqueo -->
        <div class="col-12 col-md-4">
          <q-card flat bordered class="q-pa-md">
            <div class="text-subtitle1 text-weight-medium q-mb-md">{{ t('dashboard.detectionAndBlock') }}</div>
            <div class="text-center q-gutter-md">
              <div>
                <q-circular-progress
                  :value="stats.findings.detection.detectionRate"
                  size="100px"
                  :thickness="0.2"
                  color="blue"
                  track-color="grey-3"
                  show-value
                  class="text-blue text-weight-bold"
                />
                <div class="text-caption text-grey-7 q-mt-xs">{{ t('dashboard.detected') }}</div>
                <div class="text-caption">{{ stats.findings.detection.detected }} / {{ stats.findings.detection.total }}</div>
              </div>
              <div>
                <q-circular-progress
                  :value="stats.findings.detection.blockRate"
                  size="100px"
                  :thickness="0.2"
                  color="green"
                  track-color="grey-3"
                  show-value
                  class="text-green text-weight-bold"
                />
                <div class="text-caption text-grey-7 q-mt-xs">{{ t('dashboard.blocked') }}</div>
                <div class="text-caption">{{ stats.findings.detection.blocked }} / {{ stats.findings.detection.total }}</div>
              </div>
            </div>
          </q-card>
        </div>

        <!-- Top tácticas -->
        <div class="col-12 col-md-8">
          <q-card flat bordered class="q-pa-md">
            <div class="text-subtitle1 text-weight-medium q-mb-md">{{ t('dashboard.topTactics') }}</div>
            <q-list v-if="stats.findings.byTactic.length" dense separator>
              <q-item v-for="(tactic, index) in stats.findings.byTactic" :key="tactic._id">
                <q-item-section avatar>
                  <q-badge :color="index < 3 ? 'primary' : 'grey'" rounded>
                    {{ index + 1 }}
                  </q-badge>
                </q-item-section>
                <q-item-section>
                  <q-item-label>{{ tactic._id || t('dashboard.noTactic') }}</q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-badge outline color="primary">{{ tactic.count }} {{ t('dashboard.findings').toLowerCase() }}</q-badge>
                </q-item-section>
              </q-item>
            </q-list>
            <div v-else class="text-grey-6 text-center q-pa-lg">{{ t('common.noData') }}</div>
          </q-card>
        </div>
      </div>

      <!-- FILA 4: Engagements recientes -->
      <q-card flat bordered class="q-pa-md q-mb-lg">
        <div class="text-subtitle1 text-weight-medium q-mb-md">{{ t('dashboard.recentEngagements') }}</div>
        <q-table
          v-if="stats.recentEngagements.length"
          :rows="stats.recentEngagements"
          :columns="recentColumns"
          row-key="_id"
          flat
          dense
          hide-pagination
          :pagination="{ rowsPerPage: 5 }"
        >
          <template #body-cell-status="props">
            <q-td :props="props">
              <q-badge :color="statusColor(props.row.status)" :label="props.row.status" />
            </q-td>
          </template>
          <template #body-cell-actions="props">
            <q-td :props="props">
              <q-btn
                flat round dense icon="visibility" color="primary" size="sm"
                @click="$router.push(`/engagements/${props.row._id}`)"
              />
            </q-td>
          </template>
        </q-table>
        <div v-else class="text-grey-6 text-center q-pa-lg">{{ t('dashboard.noEngagementsYet') }}</div>
      </q-card>

    </template>

    <!-- ============================================================ -->
    <!-- SECCIÓN COMPARATIVA DE SESIONES -->
    <!-- ============================================================ -->
    <template v-if="compareData && compareData.sessions.length >= 2">
      <q-separator class="q-mb-lg" />
      <div class="text-h5 q-mb-md">
        <q-icon name="compare_arrows" class="q-mr-sm" color="primary" />
        {{ t('dashboard.sessionComparison') }}
      </div>

      <!-- Tabla comparativa de métricas -->
      <q-card flat bordered class="q-pa-md q-mb-lg">
        <div class="text-subtitle1 text-weight-medium q-mb-md">{{ t('dashboard.comparativeSummary') }}</div>
        <q-table
          :rows="compareTableRows"
          :columns="compareTableColumns"
          row-key="metric"
          flat dense
          hide-pagination
          :pagination="{ rowsPerPage: 20 }"
        >
          <template #body-cell-delta="props">
            <q-td :props="props">
              <span
                :class="props.row.deltaPositive ? 'text-green-8 text-weight-bold' : props.row.deltaNegative ? 'text-red-8 text-weight-bold' : ''"
              >
                {{ props.row.delta }}
              </span>
            </q-td>
          </template>
        </q-table>
      </q-card>

      <!-- Barra apilada: Detección + Bloqueo Acumulados -->
      <q-card flat bordered class="q-pa-md q-mb-lg">
        <div class="text-subtitle1 text-weight-medium q-mb-sm">
          {{ t('dashboard.cumulativeCoverage') }}
          <q-badge outline color="primary" class="q-ml-sm">{{ t('dashboard.base') }}: {{ compareData.baseTotal }} findings</q-badge>
        </div>
        <div class="row items-center q-gutter-sm q-mb-md">
          <q-badge class="q-pa-xs stacked-bar__legend--blocked">
            <q-icon name="shield" size="12px" class="q-mr-xs" />{{ t('dashboard.blocked') }}
          </q-badge>
          <q-badge class="q-pa-xs stacked-bar__legend--detected">
            <q-icon name="visibility" size="12px" class="q-mr-xs" />{{ t('dashboard.detected') }}
          </q-badge>
          <q-badge class="q-pa-xs stacked-bar__legend--alerted">
            <q-icon name="notifications" size="12px" class="q-mr-xs" />{{ t('dashboard.alerted') }}
          </q-badge>
          <q-badge class="q-pa-xs stacked-bar__legend--telemetry">
            <q-icon name="sensors" size="12px" class="q-mr-xs" />{{ t('dashboard.telemetry') }}
          </q-badge>
          <q-badge color="grey-4" text-color="grey-7" class="q-pa-xs">{{ t('dashboard.notDetected') }}</q-badge>
        </div>

        <div v-for="sess in compareData.sessions" :key="'cov-' + sess.session" class="q-mb-lg">
          <div class="text-caption text-weight-medium q-mb-xs">
            {{ sessionLabel(sess.session) }}
            <span class="text-grey-6 q-ml-sm">
              ({{ sess.detection.detected }}/{{ sess.detection.total }} {{ t('dashboard.inThisSession') }})
            </span>
          </div>

          <div class="stacked-bar">
            <div
              v-if="getCoverageSegments(sess).blocked > 0"
              class="stacked-bar__segment stacked-bar__segment--blocked"
              :style="{ width: Math.max(getCoverageSegments(sess).blockedPct, 4) + '%' }"
            >
              {{ getCoverageSegments(sess).blocked }}
            </div>
            <div
              v-if="getCoverageSegments(sess).detectedOnly > 0"
              class="stacked-bar__segment stacked-bar__segment--detected"
              :style="{ width: Math.max(getCoverageSegments(sess).detectedOnlyPct, 4) + '%' }"
            >
              <span v-if="getCoverageSegments(sess).detectedOnlyPct > 6">{{ getCoverageSegments(sess).detectedOnly }}</span>
            </div>
            <div
              v-if="getCoverageSegments(sess).alerted > 0"
              class="stacked-bar__segment stacked-bar__segment--alerted"
              :style="{ width: Math.max(getCoverageSegments(sess).alertedPct, 4) + '%' }"
            >
              <span v-if="getCoverageSegments(sess).alertedPct > 6">{{ getCoverageSegments(sess).alerted }}</span>
            </div>
            <div
              v-if="getCoverageSegments(sess).telemetry > 0"
              class="stacked-bar__segment stacked-bar__segment--telemetry"
              :style="{ width: Math.max(getCoverageSegments(sess).telemetryPct, 4) + '%' }"
            >
              <span v-if="getCoverageSegments(sess).telemetryPct > 6">{{ getCoverageSegments(sess).telemetry }}</span>
            </div>
          </div>

          <div class="text-caption text-grey-7 q-mt-xs">
            {{ t('dashboard.coverage') }}:
            <strong>{{ getCoverageSegments(sess).total }}/{{ getCoverageSegments(sess).base }}</strong>
            ({{ getCoverageSegments(sess).totalPct }}%)
            —
            <span class="stacked-bar__text--blocked">{{ getCoverageSegments(sess).blocked }} {{ t('dashboard.blocked').toLowerCase() }}</span>,
            <span class="stacked-bar__text--detected">{{ getCoverageSegments(sess).detectedOnly }} {{ t('dashboard.detected').toLowerCase() }}</span>,
            <span class="stacked-bar__text--alerted">{{ getCoverageSegments(sess).alerted }} {{ t('dashboard.alerted').toLowerCase() }}</span>,
            <span class="stacked-bar__text--telemetry">{{ getCoverageSegments(sess).telemetry }} {{ t('dashboard.telemetry').toLowerCase() }}</span>
          </div>
        </div>
      </q-card>

      <!-- Desglose por pestaña (IOA Validation, Battery Test, Kill Chain, etc.) -->
      <q-card v-if="compareData.byTab && Object.keys(compareData.byTab).length > 1" flat bordered class="q-pa-md q-mb-lg">
        <div class="text-subtitle1 text-weight-medium q-mb-sm">
          <q-icon name="tab" class="q-mr-xs" color="primary" />
          {{ t('dashboard.coverageByTab') }}
        </div>
        <div v-for="(tabData, tabKey) in compareData.byTab" :key="'tab-' + tabKey" class="q-mb-lg">
          <div class="text-subtitle2 text-weight-medium text-primary q-mb-sm">
            {{ tabData.label }}
            <q-badge outline color="primary" class="q-ml-sm">{{ tabData.baseTotal }} findings</q-badge>
          </div>

          <div v-for="tabSess in tabData.sessions" :key="'tab-' + tabKey + '-' + tabSess.session" class="q-mb-md q-ml-md">
            <div class="text-caption text-weight-medium q-mb-xs">
              {{ sessionLabel(tabSess.session) }}
              <span class="text-grey-6 q-ml-sm">
                ({{ tabSess.detected }}/{{ tabSess.total }} {{ t('dashboard.inThisSession') }})
              </span>
            </div>

            <div class="stacked-bar">
              <div
                v-if="getTabSegments(tabSess).blocked > 0"
                class="stacked-bar__segment stacked-bar__segment--blocked"
                :style="{ width: Math.max(getTabSegments(tabSess).blockedPct, 4) + '%' }"
              >
                {{ getTabSegments(tabSess).blocked }}
              </div>
              <div
                v-if="getTabSegments(tabSess).detectedOnly > 0"
                class="stacked-bar__segment stacked-bar__segment--detected"
                :style="{ width: Math.max(getTabSegments(tabSess).detectedOnlyPct, 4) + '%' }"
              >
                <span v-if="getTabSegments(tabSess).detectedOnlyPct > 6">{{ getTabSegments(tabSess).detectedOnly }}</span>
              </div>
              <div
                v-if="getTabSegments(tabSess).alerted > 0"
                class="stacked-bar__segment stacked-bar__segment--alerted"
                :style="{ width: Math.max(getTabSegments(tabSess).alertedPct, 4) + '%' }"
              >
                <span v-if="getTabSegments(tabSess).alertedPct > 6">{{ getTabSegments(tabSess).alerted }}</span>
              </div>
              <div
                v-if="getTabSegments(tabSess).telemetry > 0"
                class="stacked-bar__segment stacked-bar__segment--telemetry"
                :style="{ width: Math.max(getTabSegments(tabSess).telemetryPct, 4) + '%' }"
              >
                <span v-if="getTabSegments(tabSess).telemetryPct > 6">{{ getTabSegments(tabSess).telemetry }}</span>
              </div>
            </div>

            <div class="text-caption text-grey-7 q-mt-xs">
              {{ t('dashboard.coverage') }}:
              <strong>{{ getTabSegments(tabSess).total }}/{{ getTabSegments(tabSess).base }}</strong>
              ({{ getTabSegments(tabSess).totalPct }}%)
              —
              <span class="stacked-bar__text--blocked">{{ getTabSegments(tabSess).blocked }} {{ t('dashboard.blocked').toLowerCase() }}</span>,
              <span class="stacked-bar__text--detected">{{ getTabSegments(tabSess).detectedOnly }} {{ t('dashboard.detected').toLowerCase() }}</span>,
              <span class="stacked-bar__text--alerted">{{ getTabSegments(tabSess).alerted }} {{ t('dashboard.alerted').toLowerCase() }}</span>,
              <span class="stacked-bar__text--telemetry">{{ getTabSegments(tabSess).telemetry }} {{ t('dashboard.telemetry').toLowerCase() }}</span>
            </div>
          </div>
        </div>
      </q-card>

      <!-- Comparativa de severidad por sesión -->
      <q-card flat bordered class="q-pa-md q-mb-lg">
        <div class="text-subtitle1 text-weight-medium q-mb-md">{{ t('dashboard.severityBySession') }}</div>
        <div class="row q-col-gutter-md">
          <div v-for="sess in compareData.sessions" :key="'sev-' + sess.session" class="col-12 col-md-6">
            <div class="text-subtitle2 text-weight-medium text-primary q-mb-sm">{{ sessionLabel(sess.session) }}</div>
            <div v-for="sev in severityOrder" :key="sev" class="row items-center q-mb-xs">
              <div class="col-2 text-right text-caption q-pr-sm">{{ sev }}</div>
              <div class="col-8">
                <q-linear-progress
                  :value="getSeverityCount(sess, sev) / (sess.total || 1)"
                  :color="severityColors[sev]"
                  size="20px"
                  rounded
                >
                  <div class="absolute-full flex flex-center text-white text-caption text-weight-bold">
                    {{ getSeverityCount(sess, sev) }}
                  </div>
                </q-linear-progress>
              </div>
              <div class="col-2 text-caption text-grey-7 q-pl-sm">
                {{ sess.total > 0 ? Math.round((getSeverityCount(sess, sev) / sess.total) * 100) : 0 }}%
              </div>
            </div>
          </div>
        </div>
      </q-card>

      <!-- Margen de mejora acumulativo -->
      <q-card flat bordered class="q-pa-md q-mb-lg">
        <div class="text-subtitle1 text-weight-medium q-mb-md">
          <q-icon name="trending_up" color="green" class="q-mr-xs" />
          {{ t('dashboard.cumulativeImprovement') }} ({{ sessionLabel(compareData.sessions[0].session) }} → {{ sessionLabel(compareData.sessions[compareData.sessions.length - 1].session) }})
        </div>
        <div class="row q-col-gutter-lg">
          <div class="col-12 col-sm-6 col-md-3 text-center">
            <div class="text-h5 text-weight-bold" :class="improvementDetection >= 0 ? 'text-green-8' : 'text-red-8'">
              {{ improvementDetection >= 0 ? '+' : '' }}{{ improvementDetection }}pp
            </div>
            <div class="text-caption text-grey-7">{{ t('dashboard.cumulativeDetectionLabel') }}</div>
          </div>
          <div class="col-12 col-sm-6 col-md-3 text-center">
            <div class="text-h5 text-weight-bold" :class="improvementBlock >= 0 ? 'text-green-8' : 'text-red-8'">
              {{ improvementBlock >= 0 ? '+' : '' }}{{ improvementBlock }}pp
            </div>
            <div class="text-caption text-grey-7">{{ t('dashboard.cumulativeBlockLabel') }}</div>
          </div>
          <div class="col-12 col-sm-6 col-md-3 text-center">
            <div class="text-h5 text-weight-bold text-blue-8">
              {{ lastSessionPending }}
            </div>
            <div class="text-caption text-grey-7">{{ t('dashboard.pendingLastSession') }}</div>
          </div>
          <div class="col-12 col-sm-6 col-md-3 text-center">
            <div class="text-h5 text-weight-bold text-primary">
              {{ lastCumulativeBlockRate }}%
            </div>
            <div class="text-caption text-grey-7">{{ t('dashboard.finalBlockRate') }}</div>
          </div>
        </div>
      </q-card>
    </template>

  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { api } from '../boot/axios'
import { useEngagementsStore } from '../stores/engagements'

const { t } = useI18n()
const engagementsStore = useEngagementsStore()
const selectedEngagement = ref([])
const loading = ref(false)
const stats = ref(null)

// Sesiones
const availableSessions = ref([])
const selectedSessions = ref([])
const loadingCompare = ref(false)
const compareData = ref(null)

const engagementOptions = computed(() =>
  engagementsStore.engagements.map(e => ({
    label: e.name + (e.client?.name ? ` — ${e.client.name}` : ''),
    value: e._id
  }))
)

const sessionOptions = computed(() =>
  availableSessions.value.map(s => ({
    label: s.label,
    value: s.key
  }))
)

const severityOrder = ['critical', 'high', 'medium', 'low', 'info']
const severityColors = { critical: 'red-10', high: 'red', medium: 'orange', low: 'blue', info: 'grey' }
const statusColors = { draft: 'grey', active: 'blue', in_review: 'orange', completed: 'green', archived: 'purple' }
const statusLabels = computed(() => ({
  draft: t('engagementStatus.draft'),
  active: t('engagementStatus.active'),
  in_review: t('engagementStatus.in_review'),
  completed: t('engagementStatus.completed'),
  archived: t('engagementStatus.archived')
}))

const severityData = computed(() => {
  if (!stats.value) return []
  return severityOrder.map(sev => {
    const found = stats.value.findings.bySeverity.find(s => s._id === sev)
    const count = found ? found.count : 0
    return {
      label: t('severity.' + sev),
      count,
      color: severityColors[sev],
      percent: stats.value.findings.total > 0 ? Math.round((count / stats.value.findings.total) * 100) : 0
    }
  }).filter(s => s.count > 0)
})

const statusData = computed(() => {
  if (!stats.value) return []
  return stats.value.engagements.byStatus.map(s => ({
    label: statusLabels.value[s._id] || s._id,
    count: s.count,
    color: statusColors[s._id] || 'grey',
    percent: stats.value.engagements.total > 0 ? Math.round((s.count / stats.value.engagements.total) * 100) : 0
  })).sort((a, b) => b.count - a.count)
})

const recentColumns = computed(() => [
  { name: 'name', label: t('engagements.columns.name'), field: 'name', align: 'left' },
  { name: 'client', label: t('dashboard.client'), field: row => row.client?.name || '-', align: 'left' },
  { name: 'status', label: t('engagements.columns.status'), field: 'status', align: 'center' },
  {
    name: 'startDate',
    label: t('dashboard.start'),
    field: 'startDate',
    align: 'center',
    format: val => val ? new Date(val).toLocaleDateString() : '-'
  },
  { name: 'actions', label: '', field: '_id', align: 'center' }
])

// ============================================================
// Columnas y filas de la tabla comparativa
// ============================================================
const compareTableColumns = computed(() => {
  if (!compareData.value) return []
  const cols = [
    { name: 'metric', label: t('dashboard.metric'), field: 'metric', align: 'left' }
  ]
  for (const sess of compareData.value.sessions) {
    cols.push({
      name: sess.session,
      label: sessionLabel(sess.session),
      field: sess.session,
      align: 'center'
    })
  }
  cols.push({ name: 'delta', label: t('dashboard.delta'), field: 'delta', align: 'center' })
  return cols
})

const compareTableRows = computed(() => {
  if (!compareData.value || compareData.value.sessions.length < 2) return []
  const sessions = compareData.value.sessions

  const rows = [
    buildCompareRow(t('dashboard.findingsInSession'), sessions, s => s.total, false),
    buildCompareRow(t('dashboard.sessionDetection'), sessions, s => s.detection.detectionRate + '%', true, s => s.detection.detectionRate),
    buildCompareRow(t('dashboard.sessionBlock'), sessions, s => s.detection.blockRate + '%', true, s => s.detection.blockRate),
    buildCompareRow(t('dashboard.cumulativeDetectionLabel'), sessions, s => (s.cumulative?.detectionRate || s.detection.detectionRate) + '%', true, s => s.cumulative?.detectionRate || s.detection.detectionRate),
    buildCompareRow(t('dashboard.cumulativeBlockLabel'), sessions, s => (s.cumulative?.blockRate || s.detection.blockRate) + '%', true, s => s.cumulative?.blockRate || s.detection.blockRate),
    buildCompareRow('Critical', sessions, s => getSeverityCount(s, 'critical'), false),
    buildCompareRow('High', sessions, s => getSeverityCount(s, 'high'), false),
  ]
  return rows
})

// Mejoras acumulativas entre primera y última sesión
const improvementDetection = computed(() => {
  if (!compareData.value || compareData.value.sessions.length < 2) return 0
  const s = compareData.value.sessions
  const firstRate = s[0].cumulative?.detectionRate || s[0].detection.detectionRate
  const lastRate = s[s.length - 1].cumulative?.detectionRate || s[s.length - 1].detection.detectionRate
  return lastRate - firstRate
})

const improvementBlock = computed(() => {
  if (!compareData.value || compareData.value.sessions.length < 2) return 0
  const s = compareData.value.sessions
  const firstRate = s[0].cumulative?.blockRate || s[0].detection.blockRate
  const lastRate = s[s.length - 1].cumulative?.blockRate || s[s.length - 1].detection.blockRate
  return lastRate - firstRate
})

// Findings pendientes (no bloqueados) en la última sesión
const lastSessionPending = computed(() => {
  if (!compareData.value || !compareData.value.sessions.length) return 0
  const last = compareData.value.sessions[compareData.value.sessions.length - 1]
  return last.total - (last.detection.blocked || 0)
})

// Tasa de bloqueo acumulada final
const lastCumulativeBlockRate = computed(() => {
  if (!compareData.value || !compareData.value.sessions.length) return 0
  const last = compareData.value.sessions[compareData.value.sessions.length - 1]
  return last.cumulative?.blockRate || last.detection.blockRate
})

// ============================================================
// Funciones
// ============================================================
function statusColor (status) {
  return statusColors[status] || 'grey'
}

function sessionLabel (key) {
  const found = availableSessions.value.find(s => s.key === key)
  return found ? found.label : key
}

function getSeverityCount (sess, severity) {
  const found = sess.bySeverity.find(s => s._id === severity)
  return found ? found.count : 0
}

function getCoverageSegments (sess) {
  const base = sess.cumulative?.baseTotal || sess.detection.total
  const detected = sess.cumulative?.detected ?? sess.detection.detected
  const blocked = sess.cumulative?.blocked ?? sess.detection.blocked
  const telemetry = sess.cumulative?.telemetry ?? sess.detection.telemetry ?? 0
  const alerted = sess.cumulative?.alerted ?? sess.detection.alerted ?? 0
  const detectedOnly = sess.cumulative?.detectedOnly ?? sess.detection.detectedOnly ?? 0
  const pct = v => base > 0 ? Math.round((v / base) * 100) : 0
  return {
    blocked, detectedOnly, alerted, telemetry,
    total: detected, base,
    blockedPct: pct(blocked),
    detectedOnlyPct: pct(detectedOnly),
    alertedPct: pct(alerted),
    telemetryPct: pct(telemetry),
    totalPct: pct(detected)
  }
}

function getTabSegments (tabSess) {
  const base = tabSess.cumulative?.baseTotal || 0
  const detected = tabSess.cumulative?.detected ?? tabSess.detected
  const blocked = tabSess.cumulative?.blocked ?? tabSess.blocked
  const telemetry = tabSess.cumulative?.telemetry ?? tabSess.telemetry ?? 0
  const alerted = tabSess.cumulative?.alerted ?? tabSess.alerted ?? 0
  const detectedOnly = tabSess.cumulative?.detectedOnly ?? tabSess.detectedOnly ?? 0
  const pct = v => base > 0 ? Math.round((v / base) * 100) : 0
  return {
    blocked, detectedOnly, alerted, telemetry,
    total: detected, base,
    blockedPct: pct(blocked),
    detectedOnlyPct: pct(detectedOnly),
    alertedPct: pct(alerted),
    telemetryPct: pct(telemetry),
    totalPct: pct(detected)
  }
}

function buildCompareRow (metric, sessions, valueFn, higherIsBetter, numericFn) {
  const row = { metric }
  for (const sess of sessions) {
    row[sess.session] = valueFn(sess)
  }
  // Delta entre primera y última sesión
  const first = sessions[0]
  const last = sessions[sessions.length - 1]
  if (numericFn) {
    const diff = numericFn(last) - numericFn(first)
    row.delta = (diff >= 0 ? '+' : '') + diff + 'pp'
    row.deltaPositive = higherIsBetter ? diff > 0 : diff < 0
    row.deltaNegative = higherIsBetter ? diff < 0 : diff > 0
  } else {
    const firstVal = typeof valueFn(first) === 'number' ? valueFn(first) : 0
    const lastVal = typeof valueFn(last) === 'number' ? valueFn(last) : 0
    const diff = lastVal - firstVal
    row.delta = (diff >= 0 ? '+' : '') + diff
    row.deltaPositive = !higherIsBetter ? diff < 0 : diff > 0
    row.deltaNegative = !higherIsBetter ? diff > 0 : diff < 0
  }
  return row
}

async function loadStats () {
  loading.value = true
  try {
    const params = {}
    if (selectedEngagement.value.length) params.engagementIds = selectedEngagement.value.join(',')
    const { data } = await api.get('/dashboard/stats', { params })
    stats.value = data
  } catch (error) {
    console.error('Error cargando stats:', error)
  } finally {
    loading.value = false
  }
}

async function onEngagementChange () {
  compareData.value = null
  selectedSessions.value = []
  availableSessions.value = []
  await loadStats()

  // Si hay exactamente 1 engagement, cargar sus sesiones
  if (selectedEngagement.value.length === 1) {
    await loadAvailableSessions(selectedEngagement.value[0])
  }
}

async function onSessionChange () {
  // Clear comparison when selections change
  compareData.value = null
}

async function loadAvailableSessions (engagementId) {
  try {
    // Cargar sesiones de todas las pestañas findings
    // Usamos la primera pestaña findings como referencia
    const { data } = await api.get(`/engagements/${engagementId}/all-sessions`)
    availableSessions.value = data.sessions || [{ key: 'initial', label: 'Initial Execution', order: 0 }]

    // Auto-seleccionar todas si hay más de 1
    if (availableSessions.value.length > 1) {
      selectedSessions.value = availableSessions.value.map(s => s.key)
    }
  } catch {
    availableSessions.value = [{ key: 'initial', label: 'Initial Execution', order: 0 }]
  }
}

async function loadCompare () {
  if (selectedSessions.value.length < 2 || selectedEngagement.value.length !== 1) return
  loadingCompare.value = true
  try {
    const { data } = await api.get('/dashboard/compare', {
      params: {
        engagementId: selectedEngagement.value[0],
        sessions: selectedSessions.value.join(',')
      }
    })
    compareData.value = data
  } catch (error) {
    console.error('Error comparando sesiones:', error)
  } finally {
    loadingCompare.value = false
  }
}

onMounted(() => {
  engagementsStore.fetchAll()
  loadStats()
})
</script>

<style scoped>
.stacked-bar {
  display: flex;
  height: 28px;
  border-radius: 14px;
  overflow: hidden;
  background: #e0e0e0;
}
.stacked-bar__segment {
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 12px;
  font-weight: 600;
  min-width: 2px;
  transition: width 0.3s ease;
}
.stacked-bar__segment--blocked {
  background: #4CAF50;
}
.stacked-bar__segment--detected {
  background: #2196F3;
}
.stacked-bar__segment--alerted {
  background: #FF9800;
}
.stacked-bar__segment--telemetry {
  background: #9C27B0;
}

.stacked-bar__legend--blocked { background: #4CAF50; color: white; }
.stacked-bar__legend--detected { background: #2196F3; color: white; }
.stacked-bar__legend--alerted { background: #FF9800; color: white; }
.stacked-bar__legend--telemetry { background: #9C27B0; color: white; }

.stacked-bar__text--blocked { color: #4CAF50; }
.stacked-bar__text--detected { color: #2196F3; }
.stacked-bar__text--alerted { color: #FF9800; }
.stacked-bar__text--telemetry { color: #9C27B0; }
</style>
