<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="col">
        <h5 class="q-my-none text-primary">{{ t('users.title') }}</h5>
        <p class="text-grey-7 q-mb-none">{{ t('users.subtitle') }}</p>
      </div>
      <q-btn
        color="primary"
        icon="person_add"
        :label="t('users.new')"
        @click="openCreateDialog"
      />
    </div>

    <!-- Tabla de usuarios -->
    <q-table
      :rows="usersStore.users"
      :columns="columns"
      row-key="_id"
      :loading="usersStore.loading"
      flat
      bordered
      :pagination="{ rowsPerPage: 20 }"
    >
      <!-- Columna rol -->
      <template #body-cell-role="props">
        <q-td :props="props">
          <q-badge :color="roleColor(props.row.role)" :label="t('users.roles.' + props.row.role)" />
        </q-td>
      </template>

      <!-- Columna activo -->
      <template #body-cell-active="props">
        <q-td :props="props">
          <q-badge
            :color="props.row.active !== false ? 'green' : 'red'"
            :label="props.row.active !== false ? t('users.active') : t('users.inactive')"
          />
        </q-td>
      </template>

      <!-- Columna TOTP -->
      <template #body-cell-totpEnabled="props">
        <q-td :props="props">
          <q-icon
            :name="props.row.totpEnabled ? 'verified_user' : 'no_encryption'"
            :color="props.row.totpEnabled ? 'green' : 'grey'"
            size="sm"
          >
            <q-tooltip>{{ props.row.totpEnabled ? t('users.twoFAActive') : t('users.twoFAInactive') }}</q-tooltip>
          </q-icon>
        </q-td>
      </template>

      <!-- Columna último login -->
      <template #body-cell-lastLogin="props">
        <q-td :props="props">
          {{ props.row.lastLogin ? formatDate(props.row.lastLogin) : t('common.never') }}
        </q-td>
      </template>

      <!-- Columna acciones -->
      <template #body-cell-actions="props">
        <q-td :props="props">
          <q-btn flat round dense icon="edit" color="primary" @click="openEditDialog(props.row)">
            <q-tooltip>{{ t('common.edit') }}</q-tooltip>
          </q-btn>
          <q-btn flat round dense icon="lock_reset" color="orange" @click="openResetPasswordDialog(props.row)">
            <q-tooltip>{{ t('users.resetPassword') }}</q-tooltip>
          </q-btn>
          <q-btn
            v-if="props.row.totpEnabled"
            flat round dense
            icon="phonelink_erase"
            color="blue-grey"
            @click="confirmResetTotp(props.row)"
          >
            <q-tooltip>{{ t('users.disableTotp') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat round dense
            :icon="props.row.active !== false ? 'person_off' : 'person'"
            :color="props.row.active !== false ? 'red' : 'green'"
            @click="toggleActive(props.row)"
          >
            <q-tooltip>{{ props.row.active !== false ? t('users.deactivate') : t('users.reactivate') }}</q-tooltip>
          </q-btn>
        </q-td>
      </template>
    </q-table>

    <!-- Dialog: Crear usuario -->
    <q-dialog v-model="createDialogOpen" persistent>
      <q-card style="min-width: 400px">
        <q-card-section class="bg-primary text-white">
          <div class="text-h6">{{ t('users.new') }}</div>
        </q-card-section>

        <q-card-section class="q-gutter-sm">
          <q-input
            v-model="createForm.username"
            :label="t('users.username')"
            outlined
            :rules="[val => !!val || t('common.required'), val => /^[a-zA-Z0-9_.-]+$/.test(val) || t('users.onlyAlphanumeric')]"
          />
          <q-input
            v-model="createForm.email"
            :label="t('users.email')"
            type="email"
            outlined
            :rules="[val => !!val || t('common.required')]"
          />
          <q-input
            v-model="createForm.password"
            :label="t('users.password')"
            :type="showPassword ? 'text' : 'password'"
            outlined
            :rules="[val => !!val || t('common.required'), val => val.length >= 8 || t('users.minChars', { n: 8 })]"
          >
            <template #append>
              <q-icon
                :name="showPassword ? 'visibility_off' : 'visibility'"
                class="cursor-pointer"
                @click="showPassword = !showPassword"
              />
            </template>
          </q-input>
          <q-select
            v-model="createForm.role"
            :options="roleOptions"
            :label="t('users.role')"
            outlined
            emit-value
            map-options
          />
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat :label="t('common.cancel')" color="grey" @click="createDialogOpen = false" />
          <q-btn :label="t('common.create')" color="primary" @click="onCreateUser" :loading="saving" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Dialog: Editar usuario -->
    <q-dialog v-model="editDialogOpen" persistent>
      <q-card style="min-width: 400px">
        <q-card-section class="bg-primary text-white">
          <div class="text-h6">{{ t('users.editUser') }}: {{ editForm.username }}</div>
        </q-card-section>

        <q-card-section class="q-gutter-sm">
          <q-input
            v-model="editForm.email"
            :label="t('users.email')"
            type="email"
            outlined
          />
          <q-select
            v-model="editForm.role"
            :options="roleOptions"
            :label="t('users.role')"
            outlined
            emit-value
            map-options
          />
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat :label="t('common.cancel')" color="grey" @click="editDialogOpen = false" />
          <q-btn :label="t('common.save')" color="primary" @click="onUpdateUser" :loading="saving" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Dialog: Reset contraseña -->
    <q-dialog v-model="resetPasswordDialogOpen" persistent>
      <q-card style="min-width: 400px">
        <q-card-section class="bg-orange text-white">
          <div class="text-h6">{{ t('users.resetPassword') }}: {{ resetPasswordTarget?.username }}</div>
        </q-card-section>

        <q-card-section class="q-gutter-sm">
          <q-input
            v-model="newPassword"
            :label="t('users.newPassword')"
            :type="showNewPassword ? 'text' : 'password'"
            outlined
            :rules="[val => !!val || t('common.required'), val => val.length >= 8 || t('users.minChars', { n: 8 })]"
          >
            <template #append>
              <q-icon
                :name="showNewPassword ? 'visibility_off' : 'visibility'"
                class="cursor-pointer"
                @click="showNewPassword = !showNewPassword"
              />
            </template>
          </q-input>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat :label="t('common.cancel')" color="grey" @click="resetPasswordDialogOpen = false" />
          <q-btn :label="t('users.resetPassword')" color="orange" @click="onResetPassword" :loading="saving" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useUsersStore } from '../stores/users'

const { t } = useI18n()
const $q = useQuasar()
const usersStore = useUsersStore()

// --- Estado ---
const saving = ref(false)
const showPassword = ref(false)
const showNewPassword = ref(false)

// Crear usuario
const createDialogOpen = ref(false)
const createForm = ref({ username: '', email: '', password: '', role: 'red' })

// Editar usuario
const editDialogOpen = ref(false)
const editForm = ref({ _id: '', username: '', email: '', role: 'red' })

// Reset contraseña
const resetPasswordDialogOpen = ref(false)
const resetPasswordTarget = ref(null)
const newPassword = ref('')

// --- Columnas de tabla ---
const columns = computed(() => [
  { name: 'username', label: t('users.username'), field: 'username', align: 'left', sortable: true },
  { name: 'email', label: t('users.email'), field: 'email', align: 'left', sortable: true },
  { name: 'role', label: t('users.role'), field: 'role', align: 'center', sortable: true },
  { name: 'active', label: t('common.status'), field: 'active', align: 'center', sortable: true },
  { name: 'totpEnabled', label: t('users.twoFA'), field: 'totpEnabled', align: 'center' },
  { name: 'lastLogin', label: t('users.lastLogin'), field: 'lastLogin', align: 'center', sortable: true },
  { name: 'actions', label: t('common.actions'), field: 'actions', align: 'center' }
])

const roleOptions = computed(() => [
  { label: t('users.roles.red'), value: 'red' },
  { label: t('users.roles.blue'), value: 'blue' },
  { label: t('users.roles.lead'), value: 'lead' },
  { label: t('users.roles.admin'), value: 'admin' }
])

// --- Helpers ---
function roleColor (role) {
  const colors = { red: 'red', blue: 'blue', lead: 'teal', admin: 'primary' }
  return colors[role] || 'grey'
}

function formatDate (dateStr) {
  if (!dateStr) return t('common.never')
  return new Date(dateStr).toLocaleString(undefined, {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}

// --- Acciones ---
function openCreateDialog () {
  createForm.value = { username: '', email: '', password: '', role: 'red' }
  showPassword.value = false
  createDialogOpen.value = true
}

async function onCreateUser () {
  if (!createForm.value.username || !createForm.value.email || !createForm.value.password) return
  saving.value = true
  try {
    await usersStore.create(createForm.value)
    createDialogOpen.value = false
    $q.notify({ type: 'positive', message: t('users.created') })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('errors.creating') })
  } finally {
    saving.value = false
  }
}

function openEditDialog (user) {
  editForm.value = {
    _id: user._id,
    username: user.username,
    email: user.email,
    role: user.role
  }
  editDialogOpen.value = true
}

async function onUpdateUser () {
  saving.value = true
  try {
    await usersStore.update(editForm.value._id, {
      email: editForm.value.email,
      role: editForm.value.role
    })
    editDialogOpen.value = false
    $q.notify({ type: 'positive', message: t('users.updated') })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('errors.updating') })
  } finally {
    saving.value = false
  }
}

async function toggleActive (user) {
  const newVal = user.active === false
  const action = newVal ? t('users.reactivate') : t('users.deactivate')

  $q.dialog({
    title: action,
    message: t('users.confirmDeactivate', { action: action.toLowerCase(), username: user.username }),
    cancel: true,
    persistent: true
  }).onOk(async () => {
    try {
      await usersStore.update(user._id, { active: newVal })
      $q.notify({ type: 'positive', message: t('users.updated') })
    } catch (err) {
      $q.notify({ type: 'negative', message: err.error || t('errors.updating') })
    }
  })
}

function openResetPasswordDialog (user) {
  resetPasswordTarget.value = user
  newPassword.value = ''
  showNewPassword.value = false
  resetPasswordDialogOpen.value = true
}

async function onResetPassword () {
  if (!newPassword.value || newPassword.value.length < 8) return
  saving.value = true
  try {
    await usersStore.resetPassword(resetPasswordTarget.value._id, newPassword.value)
    resetPasswordDialogOpen.value = false
    $q.notify({ type: 'positive', message: t('users.passwordReset') })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('errors.updating') })
  } finally {
    saving.value = false
  }
}

function confirmResetTotp (user) {
  $q.dialog({
    title: t('users.disableTotp'),
    message: t('users.confirmDisableTotp', { username: user.username }),
    cancel: true,
    persistent: true
  }).onOk(async () => {
    try {
      await usersStore.resetTotp(user._id)
      const index = usersStore.users.findIndex(u => u._id === user._id)
      if (index !== -1) usersStore.users[index].totpEnabled = false
      $q.notify({ type: 'positive', message: t('users.totpDisabled') })
    } catch (err) {
      $q.notify({ type: 'negative', message: err.error || t('errors.updating') })
    }
  })
}

// --- Cargar datos ---
onMounted(() => {
  usersStore.fetchAll()
})
</script>
