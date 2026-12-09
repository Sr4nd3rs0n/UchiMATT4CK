<template>
  <q-page padding>
    <!-- Cabecera -->
    <div class="row items-center q-mb-md">
      <h5 class="q-my-none">{{ t('attackMatrix.title') }}</h5>
      <q-space />
      <!-- Selector de engagement -->
      <q-select
        v-model="selectedEngagement"
        :options="engagementOptions"
        :label="t('attackMatrix.engagement')"
        style="min-width: 300px"
        outlined
        dense
        emit-value
        map-options
        clearable
      />
      <q-toggle
        v-model="onlyWithFindings"
        :label="t('attackMatrix.onlyWithFindings')"
        color="primary"
        class="q-ml-md"
        :disable="!selectedEngagement"
      />
      <q-toggle
        v-model="showDetectionColors"
        :label="t('attackMatrix.detectionView')"
        color="blue-8"
        class="q-ml-md"
        :disable="!selectedEngagement"
      />
      <q-btn-dropdown
        outline
        dense
        no-caps
        icon="image"
        :label="t('attackMatrix.exportImage')"
        color="primary"
        class="q-ml-md"
        :disable="loading || filteredTactics.length === 0"
        :loading="exporting"
      >
        <q-list dense>
          <q-item clickable v-close-popup @click="exportMatrix('png')">
            <q-item-section avatar><q-icon name="image" /></q-item-section>
            <q-item-section>{{ t('attackMatrix.exportPng') }}</q-item-section>
          </q-item>
          <q-item clickable v-close-popup @click="exportMatrix('jpeg')">
            <q-item-section avatar><q-icon name="photo" /></q-item-section>
            <q-item-section>{{ t('attackMatrix.exportJpg') }}</q-item-section>
          </q-item>
        </q-list>
      </q-btn-dropdown>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="text-center q-pa-xl">
      <q-spinner-dots size="40px" color="primary" />
      <div class="q-mt-sm">{{ t('attackMatrix.loading') }}</div>
    </div>

    <!-- Matriz + Leyenda (ref para captura como imagen) -->
    <div v-else ref="matrixRef">
      <div class="matrix-container">
        <div class="matrix-scroll">
          <div class="matrix-grid">
            <!-- Una columna por táctica -->
            <div
              v-for="tactic in filteredTactics"
              :key="tactic.attackId"
              class="tactic-column"
            >
              <!-- Cabecera de la táctica -->
              <div
                class="tactic-header bg-primary text-white q-pa-sm"
                @mouseenter="onTacticEnter($event, tactic)"
                @mouseleave="onHoverLeave"
              >
                <div class="text-caption text-bold">{{ tactic.name }}</div>
                <div class="text-caption" style="opacity: 0.7">{{ tactic.attackId }}</div>
              </div>

              <!-- Técnicas de esta táctica -->
              <div
                v-for="tech in getVisibleTechniques(tactic.attackId)"
                :key="tech.attackId"
                class="technique-cell q-pa-xs"
                :class="getCellClass(tech.attackId)"
                @click="onCellClick(tech)"
                @mouseenter="onTechEnter($event, tech, tactic)"
                @mouseleave="onHoverLeave"
              >
                <div class="text-caption text-bold">{{ tech.attackId }}</div>
                <div class="text-caption ellipsis-2-lines">{{ tech.name }}</div>
                <!-- Badge con número de findings -->
                <q-badge
                  v-if="getFindingsCount(tech.attackId) > 0"
                  :color="getBadgeColor(tech.attackId)"
                  floating
                >
                  {{ getFindingsCount(tech.attackId) }}
                </q-badge>
              </div>

              <!-- Mensaje si no hay técnicas -->
              <div v-if="getVisibleTechniques(tactic.attackId).length === 0" class="text-caption text-grey q-pa-sm">
                {{ t('attackMatrix.noTechniques') }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Leyenda -->
      <div class="row q-mt-md q-gutter-md items-center">
        <span class="text-caption text-bold">{{ t('attackMatrix.legend') }}</span>
        <template v-if="showDetectionColors">
          <q-chip size="sm" color="grey-3" text-color="dark">{{ t('attackMatrix.noFindings') }}</q-chip>
          <q-chip size="sm" color="blue-2" text-color="blue-10">{{ t('attackMatrix.blocked') }}</q-chip>
          <q-chip size="sm" color="green-2" text-color="green-10">{{ t('attackMatrix.detected') }}</q-chip>
          <q-chip size="sm" color="red-2" text-color="red-10">{{ t('attackMatrix.bypass') }}</q-chip>
        </template>
        <template v-else>
          <q-chip size="sm" color="grey-3" text-color="dark">{{ t('attackMatrix.noFindings') }}</q-chip>
          <q-chip size="sm" color="red-2" text-color="red-10">{{ t('severity.critical') }}</q-chip>
          <q-chip size="sm" color="orange-2" text-color="orange-10">{{ t('severity.high') }}</q-chip>
          <q-chip size="sm" color="yellow-2" text-color="yellow-10">{{ t('severity.medium') }}</q-chip>
          <q-chip size="sm" color="blue-2" text-color="blue-10">{{ t('severity.low') }}</q-chip>
          <q-chip size="sm" color="green-2" text-color="green-10">{{ t('severity.info') }}</q-chip>
        </template>
      </div>
    </div>
    <!-- Hover popup flotante -->
    <Teleport to="body">
      <transition name="fade">
        <div
          v-if="hoverData"
          class="tech-hover-popup"
          :style="hoverPopupStyle"
          @mouseenter="onPopupEnter"
          @mouseleave="onPopupLeave"
        >
          <!-- Táctica -->
          <div class="q-mb-xs">
            <a
              :href="mitreUrl('tactic', hoverData.tactic.attackId)"
              target="_blank"
              class="tooltip-link"
            >{{ hoverData.tactic.name }} ({{ hoverData.tactic.attackId }})</a>
          </div>
          <!-- Técnica (solo si se hace hover en una técnica) -->
          <template v-if="hoverData.tech">
            <div class="text-bold q-mb-xs">
              <a
                :href="mitreUrl('technique', hoverData.tech.attackId)"
                target="_blank"
                class="tooltip-link"
              >{{ hoverData.tech.attackId }} — {{ hoverData.tech.name }}</a>
            </div>
            <div v-if="getFindingsForTechnique(hoverData.tech.attackId).length" class="q-mt-xs">
              <div class="text-caption" style="opacity: 0.7">{{ t('attackMatrix.findings') }}:</div>
              <div
                v-for="f in getFindingsForTechnique(hoverData.tech.attackId)"
                :key="f._id"
                class="text-caption q-ml-sm"
              >
                • {{ f.title }} <q-badge :color="sevColor(f.severity)" :label="f.severity" class="q-ml-xs" />
              </div>
            </div>
          </template>
        </div>
      </transition>
    </Teleport>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import html2canvas from 'html2canvas'
import { useAttackStore } from '../stores/attack'
import { useEngagementsStore } from '../stores/engagements'
import { useFindingsStore } from '../stores/findings'

const { t } = useI18n()
const $q = useQuasar()
const router = useRouter()
const attackStore = useAttackStore()
const engagementsStore = useEngagementsStore()
const findingsStore = useFindingsStore()

const loading = ref(true)
const selectedEngagement = ref(null)
const onlyWithFindings = ref(false)
const showDetectionColors = ref(false)
const exporting = ref(false)
const matrixRef = ref(null)

// Datos de ATT&CK
const tactics = computed(() => attackStore.tactics)

// Tácticas filtradas: si el toggle está activo, solo las que tienen findings
const filteredTactics = computed(() => {
  if (!onlyWithFindings.value || !selectedEngagement.value) return tactics.value
  return tactics.value.filter(tactic => {
    // Una táctica se muestra si tiene al menos una técnica con findings
    return getTechniquesForTactic(tactic.attackId).some(tech =>
      getFindingsCount(tech.attackId) > 0
    )
  })
})

// Opciones del selector de engagement
const engagementOptions = computed(() =>
  engagementsStore.engagements.map(e => ({
    label: e.name,
    value: e._id
  }))
)

// Findings del engagement seleccionado, indexados por techniqueId
const findingsByTechnique = computed(() => {
  const map = {}
  for (const f of findingsStore.findings) {
    const techId = f.techniqueRef?.attackId
    if (techId) {
      if (!map[techId]) map[techId] = []
      map[techId].push(f)
      if (techId.includes('.')) {
        const parentId = techId.split('.')[0]
        if (!map[parentId]) map[parentId] = []
        map[parentId].push(f)
      }
    }
  }
  return map
})

// Obtener técnicas que pertenecen a una táctica
function getTechniquesForTactic (tacticId) {
  return attackStore.techniques.filter(t =>
    t.tacticRefs && t.tacticRefs.includes(tacticId) && !t.parentTechnique
  )
}

// Técnicas visibles: si el toggle está activo, solo las que tienen findings
function getVisibleTechniques (tacticId) {
  const techs = getTechniquesForTactic(tacticId)
  if (!onlyWithFindings.value || !selectedEngagement.value) return techs
  return techs.filter(t => getFindingsCount(t.attackId) > 0)
}

// Número de findings para una técnica
function getFindingsCount (techId) {
  return findingsByTechnique.value[techId]?.length || 0
}

// Severidad más alta de los findings de una técnica
function getMaxSeverity (techId) {
  const findings = findingsByTechnique.value[techId]
  if (!findings || findings.length === 0) return null
  const order = ['critical', 'high', 'medium', 'low', 'info']
  let maxIdx = order.length
  for (const f of findings) {
    const idx = order.indexOf(f.severity)
    if (idx < maxIdx) maxIdx = idx
  }
  return order[maxIdx]
}

// Estado de detección simplificado: blocked > detected > none
function getDetectionCategory (techId) {
  const findings = findingsByTechnique.value[techId]
  if (!findings || findings.length === 0) return null
  let hasDetected = false
  for (const f of findings) {
    const status = f.blueTeam?.detectionStatus || 'none'
    if (status === 'blocked') return 'blocked'
    if (status === 'detected' || status === 'alerted') hasDetected = true
  }
  return hasDetected ? 'detected' : 'none'
}

// Clase CSS de la celda
function getCellClass (techId) {
  if (showDetectionColors.value) {
    const det = getDetectionCategory(techId)
    if (!det) return 'cell-none'
    return 'cell-det-' + det
  }
  const sev = getMaxSeverity(techId)
  if (!sev) return 'cell-none'
  return 'cell-' + sev
}

// Color del badge
function getBadgeColor (techId) {
  if (showDetectionColors.value) {
    const det = getDetectionCategory(techId)
    const colors = { blocked: 'blue', detected: 'green', none: 'red' }
    return colors[det] || 'grey'
  }
  const sev = getMaxSeverity(techId)
  const colors = { critical: 'red', high: 'orange', medium: 'yellow-8', low: 'blue', info: 'green' }
  return colors[sev] || 'grey'
}

// === Hover popup interactivo ===
const hoverData = ref(null)
let hoverTimer = null

const hoverPopupStyle = computed(() => {
  if (!hoverData.value) return { display: 'none' }
  const r = hoverData.value.rect
  const popupWidth = 360
  const popupEstHeight = 200
  let top = r.bottom + 6
  let left = r.left
  if (top + popupEstHeight > window.innerHeight) {
    top = r.top - popupEstHeight - 6
  }
  if (left + popupWidth > window.innerWidth) {
    left = window.innerWidth - popupWidth - 8
  }
  if (left < 8) left = 8
  return {
    position: 'fixed',
    top: top + 'px',
    left: left + 'px',
    zIndex: 9999
  }
})

function onTechEnter (event, tech, tactic) {
  clearTimeout(hoverTimer)
  const rect = event.currentTarget.getBoundingClientRect()
  hoverData.value = { tech, tactic, rect }
}

function onTacticEnter (event, tactic) {
  clearTimeout(hoverTimer)
  const rect = event.currentTarget.getBoundingClientRect()
  hoverData.value = { tech: null, tactic, rect }
}

function onHoverLeave () {
  hoverTimer = setTimeout(() => { hoverData.value = null }, 500)
}

function onPopupEnter () {
  clearTimeout(hoverTimer)
}

function onPopupLeave () {
  hoverData.value = null
}

// URL de MITRE ATT&CK
function mitreUrl (type, attackId) {
  if (type === 'tactic') {
    return `https://attack.mitre.org/tactics/${attackId}/`
  }
  const parts = attackId.split('.')
  if (parts.length > 1) {
    return `https://attack.mitre.org/techniques/${parts[0]}/${parts[1]}/`
  }
  return `https://attack.mitre.org/techniques/${attackId}/`
}

function getFindingsForTechnique (techId) {
  return findingsByTechnique.value[techId] || []
}

function sevColor (severity) {
  const c = { critical: 'red-10', high: 'red', medium: 'orange', low: 'blue', info: 'grey' }
  return c[severity] || 'grey'
}

// Click en celda → navegar al finding o mostrar lista
function onCellClick (tech) {
  const findings = findingsByTechnique.value[tech.attackId]
  if (!findings || findings.length === 0) return
  if (findings.length === 1) {
    // Ir directo al finding
    const f = findings[0]
    router.push(`/engagements/${f.engagementId}/findings/${f._id}`)
  } else {
    // Mostrar diálogo con lista de findings
    $q.dialog({
      title: `${tech.attackId} — ${tech.name}`,
      message: findings.map(f => `• ${f.title} (${f.severity})`).join('\n'),
      ok: t('common.close')
    })
  }
}

// Cargar findings cuando cambia el engagement
watch(selectedEngagement, async (engId) => {
  if (engId) {
    try {
      await findingsStore.fetchAll(engId)
    } catch (err) {
      let msg = err.error || t('errors.loading')
      if (err.details?.length) {
        msg += ': ' + err.details.map(d => d.message || d).join(', ')
      }
      $q.notify({ type: 'negative', message: msg })
    }
  } else {
    findingsStore.findings = []
  }
})

// Exportar matriz como imagen PNG/JPG
async function exportMatrix (format) {
  if (!matrixRef.value) return
  exporting.value = true
  try {
    const containerEl = matrixRef.value.querySelector('.matrix-container')
    const scrollEl = matrixRef.value.querySelector('.matrix-scroll')
    const gridEl = matrixRef.value.querySelector('.matrix-grid')

    const savedContainer = containerEl?.style.overflow
    const savedScroll = scrollEl?.style.overflow
    const savedWidth = matrixRef.value.style.width

    if (containerEl) containerEl.style.overflow = 'visible'
    if (scrollEl) scrollEl.style.overflow = 'visible'

    const fullWidth = gridEl ? gridEl.scrollWidth + 40 : matrixRef.value.scrollWidth + 40
    matrixRef.value.style.width = fullWidth + 'px'

    const canvas = await html2canvas(matrixRef.value, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      scrollX: 0,
      scrollY: -window.scrollY,
      width: fullWidth,
      windowWidth: fullWidth
    })

    if (containerEl) containerEl.style.overflow = savedContainer
    if (scrollEl) scrollEl.style.overflow = savedScroll
    matrixRef.value.style.width = savedWidth || ''

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png'
    const ext = format === 'jpeg' ? 'jpg' : 'png'
    const engName = engagementsStore.engagements
      .find(e => e._id === selectedEngagement.value)?.name || 'ATT&CK'
    const safeName = engName.replace(/[^a-zA-Z0-9]/g, '_')

    canvas.toBlob(blob => {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `UchiMattack_Matrix_${safeName}.${ext}`
      a.click()
      URL.revokeObjectURL(url)
      $q.notify({ type: 'positive', message: t('attackMatrix.exportedAs', { format: ext.toUpperCase() }) })
    }, mimeType, 0.95)
  } catch (err) {
    $q.notify({ type: 'negative', message: t('attackMatrix.errorExporting') + ': ' + (err.message || err) })
  } finally {
    exporting.value = false
  }
}

// Carga inicial
onMounted(async () => {
  try {
    await Promise.all([
      attackStore.fetchAll(),
      engagementsStore.fetchAll()
    ])
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('errors.loading') })
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.matrix-container {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  overflow: hidden;
}

.matrix-scroll {
  overflow-x: auto;
  padding: 8px;
}

.matrix-grid {
  display: flex;
  gap: 4px;
  min-width: fit-content;
}

.tactic-column {
  min-width: 180px;
  max-width: 200px;
  flex-shrink: 0;
}

.tactic-header {
  border-radius: 6px 6px 0 0;
  text-align: center;
  position: sticky;
  top: 0;
}

.technique-cell {
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  margin-top: 2px;
  cursor: pointer;
  position: relative;
  min-height: 48px;
  transition: all 0.2s;
}

.technique-cell:hover {
  transform: scale(1.02);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

/* Colores por severidad — light */
.cell-none {
  background: #f5f5f5;
}
.cell-critical {
  background: #ffebee;
  border-color: #ef5350;
}
.cell-high {
  background: #fff3e0;
  border-color: #ff9800;
}
.cell-medium {
  background: #fffde7;
  border-color: #fdd835;
}
.cell-low {
  background: #e3f2fd;
  border-color: #42a5f5;
}
.cell-info {
  background: #e8f5e9;
  border-color: #66bb6a;
}

/* Colores por estado de detección — light */
.cell-det-blocked {
  background: #e3f2fd;
  border-color: #1e88e5;
}
.cell-det-detected {
  background: #e8f5e9;
  border-color: #43a047;
}
.cell-det-none {
  background: #ffebee;
  border-color: #e53935;
}

.ellipsis-2-lines {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>

<style>
.tech-hover-popup {
  background: #212121;
  color: white;
  border-radius: 8px;
  padding: 10px 14px;
  max-width: 360px;
  font-size: 13px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  pointer-events: auto;
}
.tech-hover-popup .tooltip-link {
  color: #90caf9;
  text-decoration: none;
}
.tech-hover-popup .tooltip-link:hover {
  text-decoration: underline;
  color: #bbdefb;
}
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.15s;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>