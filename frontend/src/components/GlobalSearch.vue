<template>
  <div>
    <!-- Botón trigger en el header -->
    <q-btn
      flat
      dense
      round
      icon="search"
      color="white"
      @click="open"
    >
      <q-tooltip>{{ t('header.search') }}</q-tooltip>
    </q-btn>

    <!-- Dialog de búsqueda -->
    <q-dialog v-model="visible" position="top" seamless>
      <q-card style="width: 600px; max-width: 90vw; margin-top: 60px">
        <q-card-section class="q-pb-none">
          <q-input
            ref="inputRef"
            v-model="query"
            :placeholder="t('search.placeholder')"
            outlined
            dense
            clearable
            @update:model-value="onSearch"
          >
            <template #prepend>
              <q-icon name="search" />
            </template>
            <template #append>
              <q-badge color="grey-5" text-color="grey-8" class="text-caption">
                Ctrl+K
              </q-badge>
            </template>
          </q-input>
        </q-card-section>

        <!-- Resultados -->
        <q-card-section
          v-if="hasResults || searchStore.loading"
          class="q-pt-sm"
          style="max-height: 400px; overflow-y: auto"
        >
          <q-inner-loading :showing="searchStore.loading" />

          <!-- Engagements -->
          <div v-if="searchStore.results.engagements.length">
            <q-item-label header class="text-primary text-weight-bold q-pb-xs">
              <q-icon name="work" class="q-mr-xs" /> {{ t('search.engagements') }}
            </q-item-label>
            <q-item
              v-for="item in searchStore.results.engagements"
              :key="item._id"
              clickable
              v-ripple
              dense
              @click="goTo(`/engagements/${item._id}`)"
            >
              <q-item-section>
                <q-item-label>{{ item.name }}</q-item-label>
                <q-item-label caption>{{ item.client?.name }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge
                  :color="statusColor(item.status)"
                  :label="item.status"
                />
              </q-item-section>
            </q-item>
          </div>

          <!-- Findings -->
          <div v-if="searchStore.results.findings.length">
            <q-separator v-if="searchStore.results.engagements.length" class="q-my-xs" />
            <q-item-label header class="text-red-9 text-weight-bold q-pb-xs">
              <q-icon name="bug_report" class="q-mr-xs" /> {{ t('search.findings') }}
            </q-item-label>
            <q-item
              v-for="item in searchStore.results.findings"
              :key="item._id"
              clickable
              v-ripple
              dense
              @click="goTo(`/engagements/${item.engagementId}/findings/${item._id}`)"
            >
              <q-item-section>
                <q-item-label>{{ item.title }}</q-item-label>
                <q-item-label caption>
                  {{ item.techniqueRef?.attackId || '' }}
                  {{ item.techniqueRef?.name ? `— ${item.techniqueRef.name}` : '' }}
                </q-item-label>
                <q-item-label v-if="item.matchField && item.matchField !== 'Título' && item.matchField !== 'Técnica'" caption class="text-grey-6 ellipsis-2-lines">
                  <q-icon name="format_quote" size="xs" class="q-mr-xs" />
                  <span class="text-weight-medium">{{ item.matchField }}:</span> {{ item.matchSnippet }}
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge
                  :color="severityColor(item.severity)"
                  :label="item.severity"
                />
              </q-item-section>
            </q-item>
          </div>

          <!-- Users -->
          <div v-if="searchStore.results.users.length">
            <q-separator
              v-if="searchStore.results.engagements.length || searchStore.results.findings.length"
              class="q-my-xs"
            />
            <q-item-label header class="text-blue-9 text-weight-bold q-pb-xs">
              <q-icon name="people" class="q-mr-xs" /> {{ t('search.users') }}
            </q-item-label>
            <q-item
              v-for="item in searchStore.results.users"
              :key="item._id"
              clickable
              v-ripple
              dense
              @click="goTo('/admin/users')"
            >
              <q-item-section>
                <q-item-label>{{ item.username }}</q-item-label>
                <q-item-label caption>{{ item.email }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge :color="roleColor(item.role)" :label="item.role" />
              </q-item-section>
            </q-item>
          </div>
        </q-card-section>

        <!-- Sin resultados -->
        <q-card-section
          v-else-if="query && query.length >= 2 && !searchStore.loading"
          class="text-center text-grey q-pt-sm"
        >
          <q-icon name="search_off" size="sm" class="q-mr-xs" />
          {{ t('search.noResults', { query }) }}
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSearchStore } from '../stores/search'

const { t } = useI18n()
const router = useRouter()
const searchStore = useSearchStore()

const visible = ref(false)
const query = ref('')
const inputRef = ref(null)

let debounceTimer = null

const hasResults = computed(() => {
  const r = searchStore.results
  return r.engagements.length > 0 || r.findings.length > 0 || r.users.length > 0
})

function open () {
  visible.value = true
  query.value = ''
  searchStore.clear()
  setTimeout(() => {
    inputRef.value?.focus()
  }, 100)
}

function onSearch (val) {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    searchStore.search(val)
  }, 300)
}

function goTo (path) {
  visible.value = false
  query.value = ''
  searchStore.clear()
  router.push(path)
}

function statusColor (status) {
  const map = {
    draft: 'grey',
    in_progress: 'blue',
    completed: 'green',
    reported: 'purple'
  }
  return map[status] || 'grey'
}

function severityColor (severity) {
  const map = {
    critical: 'red-10',
    high: 'red',
    medium: 'orange',
    low: 'blue',
    info: 'grey'
  }
  return map[severity] || 'grey'
}

function roleColor (role) {
  const map = {
    admin: 'purple',
    lead: 'blue',
    red: 'red',
    blue: 'cyan'
  }
  return map[role] || 'grey'
}

// Ctrl+K shortcut
function onKeydown (e) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault()
    if (visible.value) {
      visible.value = false
    } else {
      open()
    }
  }
  if (e.key === 'Escape' && visible.value) {
    visible.value = false
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
})
</script>
