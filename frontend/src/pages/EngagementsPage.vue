<template>
  <q-page padding>

    <!-- CABECERA -->
    <div class="row items-center justify-between q-mb-lg">
      <h5 class="q-ma-none">{{ t('engagements.title') }}</h5>
      <q-btn
        color="primary"
        icon="add"
        :label="t('engagements.new')"
        no-caps
        @click="showCreateDialog = true"
      />
    </div>

    <!-- LOADING -->
    <div v-if="store.loading" class="flex flex-center q-pa-xl">
      <q-spinner-dots color="primary" size="40px" />
    </div>

    <!-- LISTA VACÍA -->
    <q-banner v-else-if="store.engagements.length === 0" class="bg-grey-2" rounded>
      {{ t('engagements.empty') }}
    </q-banner>

    <!-- TABLA DE ENGAGEMENTS -->
    <q-table
      v-else
      :rows="store.engagements"
      :columns="columns"
      row-key="_id"
      flat
      bordered
      :pagination="{ rowsPerPage: 10 }"
      class="clickable-rows"
      @row-click="(evt, row) => $router.push(`/engagements/${row._id}`)"
    >
      <!-- Estado con badge de color -->
      <template #body-cell-status="props">
        <q-td :props="props">
          <q-badge
            :color="statusColor(props.row.status)"
            :label="t('engagementStatus.' + props.row.status)"
          />
        </q-td>
      </template>

      <!-- Acciones -->
      <template #body-cell-actions="props">
        <q-td :props="props">
          <q-btn
            flat round dense
            icon="visibility"
            color="primary"
            @click.stop="$router.push(`/engagements/${props.row._id}`)"
          >
            <q-tooltip>{{ t('engagements.viewDetail') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat round dense
            icon="delete"
            color="red"
            @click.stop="confirmDelete(props.row)"
          >
            <q-tooltip>{{ t('common.delete') }}</q-tooltip>
          </q-btn>
        </q-td>
      </template>
    </q-table>

    <!-- DIÁLOGO CREAR ENGAGEMENT -->
    <q-dialog v-model="showCreateDialog" persistent>
      <q-card style="width: 500px; max-width: 90vw;">
        <q-card-section class="bg-primary text-white">
          <div class="text-h6">{{ t('engagements.new') }}</div>
        </q-card-section>

        <q-card-section>
          <q-form @submit.prevent="onCreate" class="q-gutter-md">
            <q-select
              v-model="form.engagementType"
              :label="t('engagements.type')"
              outlined dense
              :options="typesStore.types"
              option-value="_id"
              option-label="name"
              emit-value
              map-options
              clearable
            >
              <template #option="{ itemProps, opt }">
                <q-item v-bind="itemProps">
                  <q-item-section>
                    <q-item-label>{{ opt.name }}</q-item-label>
                    <q-item-label caption>{{ opt.description }}</q-item-label>
                  </q-item-section>
                  <q-item-section side v-if="opt.isDefault">
                    <q-badge color="green" label="Default" />
                  </q-item-section>
                </q-item>
              </template>
            </q-select>
            <q-input
              v-model="form.name"
              :label="t('engagements.name')"
              outlined dense
              :rules="[val => !!val || t('common.required')]"
            />
            <q-input
              v-model="form.clientName"
              :label="t('engagements.client')"
              outlined dense
              :rules="[val => !!val || t('common.required')]"
            />
            <q-input
              v-model="form.clientContact"
              :label="t('engagements.contact')"
              outlined dense
            />
            <q-input
              v-model="form.clientEmail"
              :label="t('engagements.clientEmail')"
              outlined dense
              type="email"
            />
            <div class="row q-gutter-sm">
              <q-input
                v-model="form.startDate"
                :label="t('engagements.startDate')"
                outlined dense
                type="date"
                class="col"
              />
              <q-input
                v-model="form.endDate"
                :label="t('engagements.endDate')"
                outlined dense
                type="date"
                class="col"
              />
            </div>
            <q-input
              v-model="form.scope"
              :label="t('engagements.scope')"
              outlined dense
              type="textarea"
              rows="3"
            />

            <q-banner v-if="errorMsg" class="bg-red-1 text-red-8" rounded dense>
              {{ errorMsg }}
            </q-banner>

            <div class="row justify-end q-gutter-sm">
              <q-btn flat :label="t('common.cancel')" no-caps @click="showCreateDialog = false" />
              <q-btn
                type="submit"
                :label="t('common.create')"
                color="primary"
                no-caps
                :loading="creating"
              />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>

  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useEngagementsStore } from '../stores/engagements'
import { useEngagementTypesStore } from '../stores/engagementTypes'

const { t } = useI18n()
const $q = useQuasar()
const store = useEngagementsStore()
const typesStore = useEngagementTypesStore()

const showCreateDialog = ref(false)
const creating = ref(false)
const errorMsg = ref('')

// Formulario de creación
const form = ref({
  name: '',
  clientName: '',
  clientContact: '',
  clientEmail: '',
  startDate: '',
  endDate: '',
  scope: '',
  engagementType: null,
})

// Columnas de la tabla
const columns = computed(() => [
  { name: 'name', label: t('engagements.columns.name'), field: 'name', align: 'left', sortable: true },
  { name: 'clientName', label: t('engagements.columns.client'), field: row => row.client?.name || '-', align: 'left', sortable: true },
  { name: 'status', label: t('engagements.columns.status'), field: 'status', align: 'center', sortable: true },
  {
    name: 'startDate',
    label: t('engagements.columns.start'),
    field: 'startDate',
    align: 'center',
    format: val => val ? new Date(val).toLocaleDateString() : '-'
  },
  {
    name: 'endDate',
    label: t('engagements.columns.end'),
    field: 'endDate',
    align: 'center',
    format: val => val ? new Date(val).toLocaleDateString() : '-'
  },
  { name: 'actions', label: t('engagements.columns.actions'), field: '_id', align: 'center' },
])

// Colores por estado
function statusColor(status) {
  const colors = {
    draft: 'grey',
    active: 'blue',
    in_review: 'orange',
    completed: 'green',
    archived: 'purple',
  }
  return colors[status] || 'grey'
}

// Cargar engagements al montar
onMounted(() => {
  store.fetchAll()
  typesStore.fetchTypes()
})

// Crear engagement
async function onCreate() {
  creating.value = true
  errorMsg.value = ''
  try {
    const payload = {
      name: form.value.name,
      client: {
        name: form.value.clientName,
        contactName: form.value.clientContact || undefined,
        contactEmail: form.value.clientEmail || undefined
      },
      startDate: form.value.startDate ? form.value.startDate + 'T00:00:00.000Z' : undefined,
      endDate: form.value.endDate ? form.value.endDate + 'T00:00:00.000Z' : undefined,
      scope: form.value.scope || undefined,
      engagementType: form.value.engagementType || undefined
    }

    await store.create(payload)    
    showCreateDialog.value = false
    // Reset form
    form.value = { name: '', clientName: '', clientContact: '', clientEmail: '', startDate: '', endDate: '', scope: '', engagementType: null }
    $q.notify({ type: 'positive', message: t('engagements.created') })
  } catch (error) {
    let msg = error.error || t('errors.creating')
    if (error.details?.length) {
      msg += ': ' + error.details.map(d => d.message || d).join(', ')
    }
    errorMsg.value = msg
  } finally {
    creating.value = false
  }
}

// Confirmar eliminación
function confirmDelete(engagement) {
  $q.dialog({
    title: t('engagements.confirmDelete'),
    message: t('engagements.confirmDeleteMsg', { name: engagement.name }),
    cancel: true,
    persistent: true,
    color: 'red',
  }).onOk(async () => {
    try {
      await store.remove(engagement._id)
      $q.notify({ type: 'positive', message: t('engagements.deleted') })
    } catch (error) {
      let msg = error.error || t('errors.deleting')
      if (error.details?.length) {
        msg += ': ' + error.details.map(d => d.message || d).join(', ')
      }
      $q.notify({ type: 'negative', message: msg })
    }
  })
}
</script>

<style scoped>
.clickable-rows :deep(tbody tr) {
  cursor: pointer;
}
.clickable-rows :deep(tbody tr:hover) {
  background: rgba(0, 0, 0, 0.04);
}
</style>