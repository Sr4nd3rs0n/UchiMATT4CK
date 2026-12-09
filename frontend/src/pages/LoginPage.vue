<template>
  <!-- Centramos el formulario en la pantalla completa -->
<div class="flex flex-center login-bg" style="min-height: 100vh;">
    <q-card class="login-card" style="width: 400px; max-width: 90vw;">

      <!-- Cabecera -->
      <q-card-section class="bg-primary text-white text-center">
        <div class="text-h5 text-weight-bold">{{ t('app.title') }}</div>
        <div class="text-caption">{{ t('app.subtitle') }}</div>
      </q-card-section>

      <!-- Formulario de Login -->
      <q-card-section v-if="!authStore.totpRequired">
        <q-form @submit.prevent="onLogin" class="q-gutter-md">
          <q-input
            v-model="username"
            :label="t('login.username')"
            outlined
            dense
            :rules="[val => !!val || t('login.usernameRequired')]"
          >
            <template #prepend>
              <q-icon name="person" />
            </template>
          </q-input>

          <q-input
            v-model="password"
            :label="t('login.password')"
            outlined
            dense
            :type="showPassword ? 'text' : 'password'"
            :rules="[val => !!val || t('login.passwordRequired')]"
          >
            <template #prepend>
              <q-icon name="lock" />
            </template>
            <template #append>
              <q-icon
                :name="showPassword ? 'visibility_off' : 'visibility'"
                class="cursor-pointer"
                @click="showPassword = !showPassword"
              />
            </template>
          </q-input>

          <!-- Mensaje de error -->
          <q-banner v-if="errorMsg" class="bg-red-1 text-red-8" rounded dense>
            <template #avatar>
              <q-icon name="error" color="red" />
            </template>
            {{ errorMsg }}
          </q-banner>

          <q-btn
            type="submit"
            :label="t('login.submit')"
            color="primary"
            class="full-width"
            :loading="loading"
            no-caps
          />
        </q-form>
      </q-card-section>

      <!-- Formulario TOTP (aparece si el usuario tiene 2FA activo) -->
      <q-card-section v-else>
        <div class="text-subtitle1 text-center q-mb-md">
          {{ t('login.totpPrompt') }}
        </div>

        <q-form @submit.prevent="onVerifyTotp" class="q-gutter-md">
          <q-input
            v-model="totpCode"
            :label="t('login.totpCode')"
            outlined
            dense
            mask="######"
            maxlength="6"
            class="text-center"
            :rules="[val => (!!val && val.length === 6) || t('login.totpRequired')]"
          >
            <template #prepend>
              <q-icon name="security" />
            </template>
          </q-input>

          <q-banner v-if="errorMsg" class="bg-red-1 text-red-8" rounded dense>
            <template #avatar>
              <q-icon name="error" color="red" />
            </template>
            {{ errorMsg }}
          </q-banner>

          <q-btn
            type="submit"
            :label="t('login.verify')"
            color="primary"
            class="full-width"
            :loading="loading"
            no-caps
          />

          <q-btn
            :label="t('login.back')"
            flat
            color="grey-7"
            class="full-width"
            @click="cancelTotp"
            no-caps
          />
        </q-form>
      </q-card-section>

    </q-card>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '../stores/auth'

const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()

// Estado del formulario
const username = ref('')
const password = ref('')
const totpCode = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMsg = ref('')

// Login con usuario y contraseña
async function onLogin() {
  loading.value = true
  errorMsg.value = ''

  try {
    const result = await authStore.login(username.value, password.value)

    // Si no requiere TOTP, login completo → al dashboard
    if (result.success) {
      router.push('/')
    }
    // Si requiere TOTP, el template cambia automáticamente
    // porque authStore.totpRequired es reactivo
  } catch (error) {
    let msg = error.error || t('login.loginError')
    if (error.details?.length) {
      msg += ': ' + error.details.map(d => d.message || d).join(', ')
    }
    errorMsg.value = msg
  } finally {
    loading.value = false
  }
}

// Verificar código TOTP
async function onVerifyTotp() {
  loading.value = true
  errorMsg.value = ''

  try {
    await authStore.verifyTotp(totpCode.value)
    router.push('/')
  } catch (error) {
    let msg = error.error || t('login.invalidCode')
    if (error.details?.length) {
      msg += ': ' + error.details.map(d => d.message || d).join(', ')
    }
    errorMsg.value = msg
    totpCode.value = ''
  } finally {
    loading.value = false
  }
}

// Cancelar flujo TOTP y volver al login
function cancelTotp() {
  authStore.totpRequired = false
  authStore.tempToken = null
  totpCode.value = ''
  errorMsg.value = ''
}
</script>

<style lang="scss" scoped>
.login-bg {
  background: #eeeeee;
}
.login-card {
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
</style>