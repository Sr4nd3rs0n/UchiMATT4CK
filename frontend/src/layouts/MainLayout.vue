<template>
  <q-layout view="lHh Lpr lFf">

    <!-- BARRA SUPERIOR -->
    <q-header elevated class="bg-primary">
      <q-toolbar>
        <q-btn flat dense round icon="menu" @click="toggleDrawer" />
        <q-toolbar-title class="text-weight-bold cursor-pointer" @click="router.push('/')">
          UchiMatt&ck
        </q-toolbar-title>

        <!-- Búsqueda global -->
        <GlobalSearch />

        <!-- Info del usuario + lang + logout -->
        <div class="row items-center q-gutter-sm">
          <q-chip color="primary" text-color="white" dense clickable @click="router.push('/profile')">
            <q-icon name="person" size="xs" class="q-mr-xs" />
            {{ authStore.username }}
            <q-tooltip>{{ t('header.myProfile') }}</q-tooltip>
          </q-chip>
          <q-btn flat round icon="palette" size="sm">
            <q-tooltip>{{ t('header.colorTheme') }}</q-tooltip>
            <q-popup-proxy>
              <q-card class="q-pa-sm" style="min-width: 200px">
                <div class="text-caption text-weight-medium q-mb-sm q-px-xs">{{ t('header.colorTheme') }}</div>
                <div class="row q-gutter-xs justify-center">
                  <div
                    v-for="(palette, key) in PALETTES"
                    :key="key"
                    class="palette-circle cursor-pointer"
                    :class="{ 'palette-circle--active': currentTheme === key }"
                    :style="{ backgroundColor: palette.primary }"
                    @click="selectTheme(key)"
                  >
                    <q-tooltip>{{ palette.label }}</q-tooltip>
                  </div>
                </div>
                <q-separator class="q-my-sm" />
                <div class="row items-center q-gutter-xs q-px-xs">
                  <div
                    class="palette-circle"
                    :style="{ backgroundColor: isValidHex(customHex) ? customHex : '#888' }"
                  />
                  <q-input
                    v-model="customHex"
                    dense outlined
                    placeholder="#E65100"
                    maxlength="7"
                    class="col"
                    style="min-width: 0"
                    @keyup.enter="onCustomHex"
                  >
                    <template #append>
                      <q-btn
                        flat dense round icon="check" size="xs"
                        :disable="!isValidHex(customHex)"
                        @click="onCustomHex"
                      />
                    </template>
                  </q-input>
                </div>
              </q-card>
            </q-popup-proxy>
          </q-btn>
          <q-btn flat round icon="translate" size="sm">
            <q-tooltip>{{ t('language.label') }}</q-tooltip>
            <q-menu auto-close>
              <q-list dense style="min-width: 120px">
                <q-item clickable @click="switchLocale('es')" :active="locale === 'es'">
                  <q-item-section>Español</q-item-section>
                </q-item>
                <q-item clickable @click="switchLocale('en')" :active="locale === 'en'">
                  <q-item-section>English</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
          <q-btn flat round icon="logout" size="sm" @click="onLogout">
            <q-tooltip>{{ t('header.logout') }}</q-tooltip>
          </q-btn>
        </div>
      </q-toolbar>
    </q-header>

    <!-- SIDEBAR DE NAVEGACIÓN -->
    <q-drawer v-model="drawerOpen" show-if-above bordered class="bg-grey-1">
      <q-list>

        <!-- Logo/Título -->
        <q-item-label header class="text-primary text-weight-bold text-h6 q-pb-md">
          {{ t('nav.menu') }}
        </q-item-label>

        <q-item clickable v-ripple to="/" exact>
          <q-item-section avatar>
            <q-icon name="dashboard" color="primary" />
          </q-item-section>
          <q-item-section>{{ t('nav.dashboard') }}</q-item-section>
        </q-item>

        <q-item clickable v-ripple to="/engagements">
          <q-item-section avatar>
            <q-icon name="work" color="primary" />
          </q-item-section>
          <q-item-section>{{ t('nav.engagements') }}</q-item-section>
        </q-item>

        <q-item clickable v-ripple to="/attack-matrix">
          <q-item-section avatar>
            <q-icon name="grid_view" color="primary" />
          </q-item-section>
          <q-item-section>{{ t('nav.attackMatrix') }}</q-item-section>
        </q-item>

        <q-item clickable v-ripple to="/templates">
          <q-item-section avatar>
            <q-icon name="description" color="primary" />
          </q-item-section>
          <q-item-section>{{ t('nav.templates') }}</q-item-section>
        </q-item>

        <q-separator class="q-my-sm" />

        <q-item clickable v-ripple to="/profile">
          <q-item-section avatar>
            <q-icon name="account_circle" color="primary" />
          </q-item-section>
          <q-item-section>{{ t('nav.profile') }}</q-item-section>
        </q-item>

        <!-- Admin only -->
        <q-separator v-if="authStore.userRole === 'admin'" class="q-my-sm" />
        <q-item-label v-if="authStore.userRole === 'admin'" header class="text-grey-7 text-caption q-pb-none">
          {{ t('nav.admin') }}
        </q-item-label>

        <q-item v-if="authStore.userRole === 'admin'" clickable v-ripple to="/admin/engagement-types">
          <q-item-section avatar>
            <q-icon name="category" color="primary" />
          </q-item-section>
          <q-item-section>{{ t('nav.engagementTypes') }}</q-item-section>
        </q-item>

        <q-item v-if="authStore.userRole === 'admin'" clickable v-ripple to="/admin/users">
          <q-item-section avatar>
            <q-icon name="manage_accounts" color="primary" />
          </q-item-section>
          <q-item-section>{{ t('nav.users') }}</q-item-section>
        </q-item>

        <q-item v-if="authStore.userRole === 'admin'" clickable v-ripple to="/admin/audit-logs">
          <q-item-section avatar>
            <q-icon name="history" color="primary" />
          </q-item-section>
          <q-item-section>{{ t('nav.auditLogs') }}</q-item-section>
        </q-item>

        <q-separator class="q-my-md" />

        <!-- Info de versión -->
        <q-item dense class="text-grey-6 text-caption">
          <q-item-section>
            {{ t('nav.version') }}
          </q-item-section>
        </q-item>

      </q-list>
    </q-drawer>

    <!-- CONTENIDO PRINCIPAL -->
    <q-page-container>
      <router-view />
    </q-page-container>

  </q-layout>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '../stores/auth'
import GlobalSearch from '../components/GlobalSearch.vue'
import { PALETTES, applyTheme, applyCustomColor, getSavedTheme, getSavedCustomColor } from '../boot/theme'

const { t, locale } = useI18n()
const router = useRouter()
const authStore = useAuthStore()
const drawerOpen = ref(false)
const currentTheme = ref(getSavedTheme())
const customHex = ref(getSavedCustomColor() || '#')

function switchLocale (lang) {
  locale.value = lang
  localStorage.setItem('uchimattack-locale', lang)
}

function selectTheme (key) {
  applyTheme(key)
  currentTheme.value = key
}

function isValidHex (val) {
  return /^#[0-9A-Fa-f]{6}$/.test(val)
}

function onCustomHex () {
  if (!isValidHex(customHex.value)) return
  applyCustomColor(customHex.value)
  currentTheme.value = 'custom'
}

function toggleDrawer() {
  drawerOpen.value = !drawerOpen.value
}

async function onLogout() {
  await authStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.palette-circle {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid transparent;
  transition: transform 0.15s, border-color 0.15s;
}
.palette-circle:hover {
  transform: scale(1.15);
}
.palette-circle--active {
  border-color: white;
  box-shadow: 0 0 0 2px currentColor;
}
</style>
