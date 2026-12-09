<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="col">
        <h5 class="q-my-none text-primary">{{ t('profile.title') }}</h5>
        <p class="text-grey-7 q-mb-none">{{ t('profile.subtitle') }}</p>
      </div>
    </div>

    <div class="row q-col-gutter-md">

      <!-- Información del perfil -->
      <div class="col-12 col-md-6">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-h6 text-primary q-mb-md">
              <q-icon name="person" class="q-mr-sm" />
              {{ t('profile.information') }}
            </div>

            <div class="q-gutter-sm">
              <q-field :label="t('users.username')" stack-label outlined>
                <template #control>
                  <div class="self-center full-width">{{ profile.username }}</div>
                </template>
              </q-field>

              <q-field :label="t('users.email')" stack-label outlined>
                <template #control>
                  <div class="self-center full-width">{{ profile.email }}</div>
                </template>
              </q-field>

              <q-field :label="t('users.role')" stack-label outlined>
                <template #control>
                  <q-badge :color="roleColor(profile.role)" :label="(profile.role || '').toUpperCase()" />
                </template>
              </q-field>

              <q-field :label="t('users.lastLogin')" stack-label outlined>
                <template #control>
                  <div class="self-center full-width">
                    {{ profile.lastLogin ? formatDate(profile.lastLogin) : t('common.never') }}
                  </div>
                </template>
              </q-field>
            </div>
          </q-card-section>
        </q-card>
      </div>

      <!-- Cambio de contraseña -->
      <div class="col-12 col-md-6">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-h6 text-primary q-mb-md">
              <q-icon name="lock" class="q-mr-sm" />
              {{ t('profile.changePassword') }}
            </div>

            <div class="q-gutter-sm">
              <q-input
                v-model="passwordForm.currentPassword"
                :label="t('profile.currentPassword')"
                :type="showCurrent ? 'text' : 'password'"
                outlined
              >
                <template #append>
                  <q-icon
                    :name="showCurrent ? 'visibility_off' : 'visibility'"
                    class="cursor-pointer"
                    @click="showCurrent = !showCurrent"
                  />
                </template>
              </q-input>

              <q-input
                v-model="passwordForm.newPassword"
                :label="t('profile.newPassword')"
                :type="showNew ? 'text' : 'password'"
                outlined
                :rules="passwordRules"
              >
                <template #append>
                  <q-icon
                    :name="showNew ? 'visibility_off' : 'visibility'"
                    class="cursor-pointer"
                    @click="showNew = !showNew"
                  />
                </template>
              </q-input>

              <q-input
                v-model="passwordForm.confirmPassword"
                :label="t('profile.confirmPassword')"
                :type="showConfirm ? 'text' : 'password'"
                outlined
                :rules="[val => val === passwordForm.newPassword || t('profile.passwordsNoMatch')]"
              >
                <template #append>
                  <q-icon
                    :name="showConfirm ? 'visibility_off' : 'visibility'"
                    class="cursor-pointer"
                    @click="showConfirm = !showConfirm"
                  />
                </template>
              </q-input>
            </div>
          </q-card-section>

          <q-card-actions align="right" class="q-pa-md">
            <q-btn
              :label="t('profile.changePassword')"
              color="primary"
              icon="lock_reset"
              :loading="savingPassword"
              :disable="!passwordForm.currentPassword || !passwordForm.newPassword || passwordForm.newPassword !== passwordForm.confirmPassword"
              @click="onChangePassword"
            />
          </q-card-actions>
        </q-card>
      </div>

      <!-- Autenticación de Dos Factores -->
      <div class="col-12">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-h6 text-primary q-mb-md">
              <q-icon name="security" class="q-mr-sm" />
              {{ t('profile.twoFA') }}
              <q-badge
                :color="profile.totpEnabled ? 'green' : 'orange'"
                :label="profile.totpEnabled ? t('users.active').toUpperCase() : t('users.inactive').toUpperCase()"
                class="q-ml-sm"
              />
            </div>

            <!-- Estado: 2FA desactivado -->
            <template v-if="!profile.totpEnabled && !totpSetupData">
              <p class="text-body2 text-grey-8">
                {{ t('profile.twoFADescription') }}
              </p>
              <q-btn
                :label="t('profile.enable2FA')"
                color="primary"
                icon="verified_user"
                :loading="settingUpTotp"
                @click="onSetupTotp"
              />
            </template>

            <!-- Estado: Configurando 2FA (mostrando QR) -->
            <template v-if="totpSetupData">
              <div class="row q-col-gutter-md items-start">
                <div class="col-12 col-sm-auto text-center">
                  <p class="text-body2 text-grey-8 q-mb-sm">{{ t('profile.scanQR') }}</p>
                  <img :src="totpSetupData.qrCode" alt="QR Code" style="width: 200px; height: 200px;" />
                  <p class="text-caption text-grey-6 q-mt-sm">
                    {{ t('profile.manualKey') }}: <code>{{ totpSetupData.secret }}</code>
                  </p>
                </div>
                <div class="col-12 col-sm">
                  <p class="text-body2 text-grey-8">{{ t('profile.enterCode') }}</p>
                  <q-input
                    v-model="totpCode"
                    :label="t('login.totpCode')"
                    outlined
                    mask="######"
                    :rules="[val => !!val && val.length === 6 || t('profile.digitsRequired')]"
                    class="q-mb-md"
                    style="max-width: 200px;"
                  />
                  <div class="q-gutter-sm">
                    <q-btn
                      :label="t('profile.verifyAndActivate')"
                      color="green"
                      icon="check"
                      :loading="verifyingTotp"
                      :disable="!totpCode || totpCode.length !== 6"
                      @click="onVerifyTotp"
                    />
                    <q-btn
                      flat
                      :label="t('common.cancel')"
                      color="grey"
                      @click="totpSetupData = null; totpCode = ''"
                    />
                  </div>
                </div>
              </div>
            </template>

            <!-- Estado: 2FA activado -->
            <template v-if="profile.totpEnabled">
              <p class="text-body2 text-grey-8">
                {{ t('profile.twoFAProtected') }}
              </p>
              <q-btn
                :label="t('profile.disable2FA')"
                color="red"
                icon="no_encryption"
                outline
                @click="showDisableTotpDialog = true"
              />
            </template>
          </q-card-section>
        </q-card>
      </div>
    </div>

    <!-- Dialog: Confirmar desactivar 2FA -->
    <q-dialog v-model="showDisableTotpDialog" persistent>
      <q-card style="min-width: 400px">
        <q-card-section class="bg-red text-white">
          <div class="text-h6">{{ t('profile.disable2FA') }}</div>
        </q-card-section>

        <q-card-section>
          <p>{{ t('profile.confirmDisable2FA') }}</p>
          <q-input
            v-model="disableTotpPassword"
            :label="t('login.password')"
            :type="showDisablePassword ? 'text' : 'password'"
            outlined
          >
            <template #append>
              <q-icon
                :name="showDisablePassword ? 'visibility_off' : 'visibility'"
                class="cursor-pointer"
                @click="showDisablePassword = !showDisablePassword"
              />
            </template>
          </q-input>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat :label="t('common.cancel')" color="grey" @click="showDisableTotpDialog = false" />
          <q-btn
            :label="t('profile.disable2FA')"
            color="red"
            :loading="disablingTotp"
            :disable="!disableTotpPassword"
            @click="onDisableTotp"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '../stores/auth'

const { t } = useI18n()
const $q = useQuasar()
const authStore = useAuthStore()

// --- Estado del perfil ---
const profile = reactive({
  username: '',
  email: '',
  role: '',
  lastLogin: null,
  totpEnabled: false
})

// --- Cambio de contraseña ---
const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
})
const showCurrent = ref(false)
const showNew = ref(false)
const showConfirm = ref(false)
const savingPassword = ref(false)

const passwordRules = computed(() => [
  val => !!val || t('profile.passwordRules.required'),
  val => val.length >= 12 || t('profile.passwordRules.minLength'),
  val => /[A-Z]/.test(val) || t('profile.passwordRules.uppercase'),
  val => /[a-z]/.test(val) || t('profile.passwordRules.lowercase'),
  val => /[0-9]/.test(val) || t('profile.passwordRules.number'),
  val => /[^A-Za-z0-9]/.test(val) || t('profile.passwordRules.special')
])

// --- TOTP Setup ---
const totpSetupData = ref(null)
const totpCode = ref('')
const settingUpTotp = ref(false)
const verifyingTotp = ref(false)

// --- TOTP Disable ---
const showDisableTotpDialog = ref(false)
const disableTotpPassword = ref('')
const showDisablePassword = ref(false)
const disablingTotp = ref(false)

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

function loadProfile () {
  const user = authStore.user
  if (user) {
    profile.username = user.username || ''
    profile.email = user.email || ''
    profile.role = user.role || ''
    profile.lastLogin = user.lastLogin || null
    profile.totpEnabled = user.totpEnabled || false
  }
}

// --- Acciones ---
async function onChangePassword () {
  savingPassword.value = true
  try {
    await authStore.changePassword(passwordForm.currentPassword, passwordForm.newPassword)
    passwordForm.currentPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
    $q.notify({ type: 'positive', message: t('profile.passwordChanged') })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('errors.updating') })
  } finally {
    savingPassword.value = false
  }
}

async function onSetupTotp () {
  settingUpTotp.value = true
  try {
    const data = await authStore.setupTotp()
    totpSetupData.value = data
    totpCode.value = ''
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('errors.updating') })
  } finally {
    settingUpTotp.value = false
  }
}

async function onVerifyTotp () {
  verifyingTotp.value = true
  try {
    await authStore.activateTotp(totpCode.value)
    totpSetupData.value = null
    totpCode.value = ''
    profile.totpEnabled = true
    $q.notify({ type: 'positive', message: t('profile.twoFAActivated') })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('login.invalidCode') })
  } finally {
    verifyingTotp.value = false
  }
}

async function onDisableTotp () {
  disablingTotp.value = true
  try {
    await authStore.disableTotp(disableTotpPassword.value)
    showDisableTotpDialog.value = false
    disableTotpPassword.value = ''
    profile.totpEnabled = false
    $q.notify({ type: 'positive', message: t('profile.twoFADeactivated') })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.error || t('errors.updating') })
  } finally {
    disablingTotp.value = false
  }
}

// --- Cargar perfil ---
onMounted(async () => {
  try {
    await authStore.fetchProfile()
  } catch {
    // Si falla, usamos los datos del store
  }
  loadProfile()
})
</script>
