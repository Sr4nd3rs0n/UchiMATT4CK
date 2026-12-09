<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <q-btn flat icon="arrow_back" :to="backRoute" />
      <h5 class="q-my-none q-ml-sm">{{ isNew ? t('findingEditor.newFinding') : t('findingEditor.editFinding') }}</h5>
    </div>

    <q-form @submit.prevent="onSave" class="q-gutter-md">

      <!-- SECCIÓN 1: Información General (siempre visible) -->
      <q-card>
        <q-card-section>
          <div class="text-h6 text-primary">{{ t('findingEditor.generalInfo') }}</div>
        </q-card-section>
        <q-card-section>
          <div class="row q-col-gutter-md">
            <div class="col-12 col-md-8">
              <q-input
                v-model="form.title"
                :label="t('findingEditor.title') + ' *'"
                outlined
                :rules="[val => !!val || t('common.required')]"
              />
            </div>
            <div class="col-12 col-md-4">
              <q-input
                v-model="form.techniqueId"
                :label="t('findingEditor.technique')"
                outlined
              />
            </div>
            <div class="col-12 col-md-4">
              <q-select
                v-model="form.severity"
                :options="severityOptions"
                :label="t('findingEditor.severity') + ' *'"
                outlined
                emit-value
                map-options
                :rules="[val => !!val || t('common.required')]"
              />
            </div>
            <div class="col-12 col-md-4">
              <q-select
                v-model="form.status"
                :options="statusOptions"
                :label="t('findingEditor.status')"
                outlined
                emit-value
                map-options
              />
            </div>
            <div class="col-12 col-md-4">
              <q-select
                v-model="form.detectionStatus"
                :options="detectionStatusOptions"
                :label="t('findingEditor.detectionStatus')"
                outlined
                emit-value
                map-options
              />
            </div>
          </div>
          <!-- Custom fields for 'general' section -->
          <CustomFieldsRenderer
            v-if="customFieldsBySection.general.length"
            :fields="customFieldsBySection.general"
            :values="form.customFields"
            @update:field="(k, v) => form.customFields[k] = v"
            class="q-mt-md"
          />
        </q-card-section>
      </q-card>

      <!-- SUB-TABS: Red Team / Blue Team / Custom -->
      <q-card>
        <q-tabs
          v-model="findingTab"
          class="text-grey-8"
          active-color="primary"
          indicator-color="primary"
          align="left"
          no-caps
          dense
        >
          <q-tab name="redteam" icon="gps_fixed" :label="t('findingEditor.redTeam')" />
          <q-tab name="blueteam" icon="shield" :label="t('findingEditor.blueTeam')" />
          <q-tab
            v-if="customFieldsBySection.custom.length"
            name="custom"
            icon="tune"
            :label="t('findingEditor.customFields')"
          />
        </q-tabs>

        <q-separator />

        <q-tab-panels v-model="findingTab" animated>

          <!-- Panel: Red Team -->
          <q-tab-panel name="redteam">
            <RichTextEditor
              v-model="form.description"
              :label="t('findingEditor.procedure')"
              :placeholder="t('findingEditor.procedurePlaceholder')"
              :hint="t('findingEditor.procedureHint')"
            />

            <div class="q-mt-md">
              <RichTextEditor
                v-model="form.stepsToReproduce"
                :label="t('findingEditor.commands')"
                :placeholder="t('findingEditor.commandsPlaceholder')"
                :hint="t('findingEditor.commandsHint')"
              />
            </div>

            <div class="row q-col-gutter-md q-mt-sm">
              <div class="col-12 col-md-6">
                <q-input
                  v-model="form.affectedAssets"
                  :label="t('findingEditor.affectedAssets')"
                  outlined
                  :hint="t('findingEditor.affectedAssetsHint')"
                />
              </div>
              <div class="col-12 col-md-6">
                <q-input
                  v-model="form.tools"
                  :label="t('findingEditor.tools')"
                  outlined
                  :hint="t('findingEditor.toolsHint')"
                />
              </div>
            </div>
            <!-- Custom fields for 'redteam' section -->
            <CustomFieldsRenderer
              v-if="customFieldsBySection.redteam.length"
              :fields="customFieldsBySection.redteam"
              :values="form.customFields"
              @update:field="(k, v) => form.customFields[k] = v"
              class="q-mt-md"
            />
          </q-tab-panel>

          <!-- Panel: Blue Team -->
          <q-tab-panel name="blueteam">
            <RichTextEditor
              v-model="form.detectionMethod"
              :label="t('findingEditor.detectionMethod')"
              :placeholder="t('findingEditor.detectionMethodPlaceholder')"
              :hint="t('findingEditor.detectionMethodHint')"
            />

            <div class="q-mt-md">
              <RichTextEditor
                v-model="form.mitigationSteps"
                :label="t('findingEditor.detectionGaps')"
                :placeholder="t('findingEditor.detectionGapsPlaceholder')"
              />
            </div>

            <div class="q-mt-md">
              <RichTextEditor
                v-model="form.recommendations"
                :label="t('findingEditor.recommendations')"
                :placeholder="t('findingEditor.recommendationsPlaceholder')"
              />
            </div>
            <!-- Custom fields for 'blueteam' section -->
            <CustomFieldsRenderer
              v-if="customFieldsBySection.blueteam.length"
              :fields="customFieldsBySection.blueteam"
              :values="form.customFields"
              @update:field="(k, v) => form.customFields[k] = v"
              class="q-mt-md"
            />
          </q-tab-panel>

          <!-- Panel: Custom fields -->
          <q-tab-panel v-if="customFieldsBySection.custom.length" name="custom">
            <CustomFieldsRenderer
              :fields="customFieldsBySection.custom"
              :values="form.customFields"
              @update:field="(k, v) => form.customFields[k] = v"
            />
          </q-tab-panel>

        </q-tab-panels>
      </q-card>

      <!-- BOTONES -->
      <div class="row justify-end q-gutter-sm q-mt-md">
        <q-btn
          flat
          :label="t('common.cancel')"
          color="grey"
          :to="backRoute"
        />
        <q-btn
          type="submit"
          :label="t('findingEditor.saveFinding')"
          color="primary"
          icon="save"
          :loading="saving"
        />
      </div>

    </q-form>
  </q-page>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useFindingsStore } from '../stores/findings'
import { useEngagementsStore } from '../stores/engagements'
import { useEngagementTypesStore } from '../stores/engagementTypes'
import RichTextEditor from '../components/RichTextEditor.vue'
import CustomFieldsRenderer from '../components/CustomFieldsRenderer.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const $q = useQuasar()
const findingsStore = useFindingsStore()
const engagementsStore = useEngagementsStore()
const typesStore = useEngagementTypesStore()

const saving = ref(false)
const isNew = computed(() => route.params.findingId === 'new')
const findingTabKey = ref('')
const findingTab = ref('redteam')
const backRoute = computed(() => {
  const path = `/engagements/${route.params.engagementId}`
  return findingTabKey.value ? { path, query: { tab: findingTabKey.value } } : path
})

const customFieldDefs = ref([])

const customFieldsBySection = computed(() => {
  const sections = { general: [], redteam: [], blueteam: [], custom: [] }
  for (const def of customFieldDefs.value) {
    if (def.tabKey && def.tabKey !== findingTabKey.value) continue
    const sec = sections[def.section] || sections.custom
    sec.push(def)
  }
  return sections
})

const form = ref({
  title: '',
  techniqueId: '',
  severity: 'medium',
  status: 'draft',
  detectionStatus: 'none',
  description: '',
  stepsToReproduce: '',
  affectedAssets: '',
  tools: '',
  detectionMethod: '',
  mitigationSteps: '',
  recommendations: '',
  customFields: reactive({})
})

const severityOptions = computed(() => [
  { label: t('severity.critical'), value: 'critical' },
  { label: t('severity.high'), value: 'high' },
  { label: t('severity.medium'), value: 'medium' },
  { label: t('severity.low'), value: 'low' },
  { label: t('severity.info'), value: 'info' }
])

const statusOptions = computed(() => [
  { label: t('findingStatus.draft'), value: 'draft' },
  { label: t('findingStatus.in_review'), value: 'in_review' },
  { label: t('findingStatus.validated'), value: 'validated' },
  { label: t('findingStatus.disputed'), value: 'disputed' }
])

const detectionStatusOptions = computed(() => [
  { label: t('detectionStatus.none'), value: 'none' },
  { label: t('detectionStatus.telemetry'), value: 'telemetry' },
  { label: t('detectionStatus.alerted'), value: 'alerted' },
  { label: t('detectionStatus.detected'), value: 'detected' },
  { label: t('detectionStatus.blocked'), value: 'blocked' }
])

onMounted(async () => {
  try {
    const engagement = await engagementsStore.fetchById(route.params.engagementId)
    const engType = engagement?.engagementType
    if (engType?.customFields?.length) {
      customFieldDefs.value = engType.customFields
    } else if (engType && typeof engType === 'string') {
      await typesStore.fetchTypes()
      const found = typesStore.types.find(t => t._id === engType)
      if (found?.customFields?.length) {
        customFieldDefs.value = found.customFields
      }
    }
  } catch {
    // Non-fatal: custom fields just won't appear
  }

  if (!isNew.value) {
    try {
      const finding = await findingsStore.fetchById(
        route.params.engagementId,
        route.params.findingId
      )
      if (finding) {
        findingTabKey.value = finding.tabKey || ''
        const rt = finding.redTeam || {}
        const bt = finding.blueTeam || {}

        const cfRaw = finding.customFields || {}
        const cfValues = reactive({})
        for (const [k, v] of Object.entries(cfRaw)) {
          cfValues[k] = v
        }

        form.value = {
          title: finding.title || '',
          techniqueId: finding.techniqueRef?.attackId || '',
          severity: finding.severity || 'medium',
          status: finding.status || 'draft',
          detectionStatus: bt.detectionStatus || 'none',
          description: rt.procedure || '',
          stepsToReproduce: rt.commands || '',
          affectedAssets: Array.isArray(rt.tools)
            ? rt.tools.join(', ')
            : '',
          tools: Array.isArray(rt.tools)
            ? rt.tools.join(', ')
            : '',
          detectionMethod: bt.detectionMethod || '',
          mitigationSteps: bt.detectionGaps || '',
          recommendations: finding.recommendations || '',
          customFields: cfValues
        }
      }
    } catch (err) {
      let msg
      try {
        console.error('Error loading finding:', JSON.stringify(err, null, 2), err)
        const data = err?.response?.data || err
        msg = data?.error || data?.message || err?.message
        if (!msg && data) msg = typeof data === 'string' ? data : JSON.stringify(data)
        if (data?.details?.length) {
          msg = (msg || '') + ': ' + data.details.map(d => d.message || d).join(', ')
        }
      } catch {
        // ignore inner error
      }
      $q.notify({ type: 'negative', message: t('findingEditor.errorLoading') + ': ' + (msg || t('errors.generic')) })
    }
  }
})

async function onSave () {
  saving.value = true
  try {
    const f = form.value
    const toolsList = f.tools
      ? f.tools.split(',').map(s => s.trim()).filter(Boolean)
      : []

    const payload = {
      title: f.title,
      severity: f.severity,
      status: f.status,
      recommendations: f.recommendations,
      redTeam: {
        procedure: f.description,
        tools: toolsList,
        commands: f.stepsToReproduce,
        outcome: 'success',
        evidenceHtml: ''
      },
      blueTeam: {
        detectionStatus: f.detectionStatus,
        detectionMethod: f.detectionMethod,
        detectionGaps: f.mitigationSteps
      },
      customFields: { ...f.customFields }
    }

    if (f.techniqueId) {
      payload.techniqueRef = {
        attackId: f.techniqueId,
        name: f.techniqueId
      }
    }

    if (isNew.value) {
      await findingsStore.create(route.params.engagementId, payload)
      $q.notify({ type: 'positive', message: t('findingEditor.created') })
    } else {
      await findingsStore.update(
        route.params.engagementId,
        route.params.findingId,
        payload
      )
      $q.notify({ type: 'positive', message: t('findingEditor.updated') })
    }

    const backPath = `/engagements/${route.params.engagementId}`
    router.push(findingTabKey.value ? { path: backPath, query: { tab: findingTabKey.value } } : backPath)
  } catch (err) {
    let msg
    try {
      console.error('Error saving finding:', JSON.stringify(err, null, 2), err)
      const data = err?.response?.data || err
      msg = data?.error || data?.message || err?.message
      if (!msg && data) msg = typeof data === 'string' ? data : JSON.stringify(data)
      if (data?.details?.length) {
        msg = (msg || '') + ': ' + data.details.map(d => d.message || d).join(', ')
      }
    } catch {
      // ignore inner error
    }
    $q.notify({ type: 'negative', message: t('findingEditor.errorSaving') + ': ' + (msg || t('errors.generic')) })
  } finally {
    saving.value = false
  }
}
</script>
