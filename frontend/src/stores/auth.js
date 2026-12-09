// src/stores/auth.js
// ============================================================
// Store de autenticación con Pinia
// ============================================================
// Gestiona: login, logout, refresh token, TOTP, estado del usuario
// Se persiste en localStorage para sobrevivir recargas de página

import { defineStore } from 'pinia';
import { api } from '../boot/axios'

export const useAuthStore = defineStore('auth', {

  // ============================================================
  // STATE — datos reactivos del store
  // ============================================================
  state: () => ({
    user: JSON.parse(localStorage.getItem('user')) || null,
    accessToken: localStorage.getItem('accessToken') || null,
    // VULN-16: refreshToken ya no se guarda en localStorage (httpOnly cookie)
    totpRequired: false,    // true si el servidor pide código TOTP
    tempToken: null,         // token temporal durante flujo TOTP
  }),

  // ============================================================
  // GETTERS — propiedades computadas del estado
  // ============================================================
  getters: {
    isAuthenticated: (state) => !!state.accessToken,
    userRole: (state) => state.user?.role || null,
    isAdmin: (state) => state.user?.role === 'admin',
    username: (state) => state.user?.username || '',
  },

  // ============================================================
  // ACTIONS — métodos que modifican el estado
  // ============================================================
  actions: {

    // Login: envía credenciales al backend
    async login(username, password) {
      try {
        const { data } = await api.post('/auth/login', { username, password });

        // Si el usuario tiene TOTP activado, el backend devuelve
        // un token temporal y pide el código
        if (data.totpRequired) {
          this.totpRequired = true;
          this.tempToken = data.tempToken;
          return { totpRequired: true };
        }

        // Login completo — guardamos tokens y datos del usuario
        this.setSession(data);
        return { success: true };
      } catch (error) {
        throw error.response?.data || { error: 'Error de conexión' };
      }
    },

    // Verificar código TOTP
    async verifyTotp(code) {
      try {
        const { data } = await api.post('/auth/totp/verify', {
          tempToken: this.tempToken,
          code
        });

        this.totpRequired = false;
        this.tempToken = null;
        this.setSession(data);
        return { success: true };
      } catch (error) {
        throw error.response?.data || { error: 'Código TOTP inválido' };
      }
    },

    // Guardar sesión en estado + localStorage
    setSession(data) {
      this.accessToken = data.accessToken;
      this.user = data.user;

      localStorage.setItem('accessToken', data.accessToken);
      // VULN-16: refreshToken se gestiona via httpOnly cookie, no localStorage
      localStorage.setItem('user', JSON.stringify(data.user));
    },

    // Logout: avisa al backend y limpia todo
    async logout() {
      try {
        await api.post('/auth/logout');
      } catch {
        // Si falla el logout en el backend, no importa
        // Limpiamos localmente de todas formas
      }

      this.accessToken = null;
      this.user = null;
      this.totpRequired = false;
      this.tempToken = null;

      localStorage.removeItem('accessToken');
      localStorage.removeItem('user');
      // refreshToken cookie se borra en la respuesta del backend
    },

    // Configurar TOTP (obtener QR)
    async setupTotp() {
      try {
        const { data } = await api.post('/auth/totp/setup');
        return data;  // { qrCode, secret }
      } catch (error) {
        throw error.response?.data || { error: 'Error configurando TOTP' };
      }
    },

    // Activar TOTP (verificar código desde perfil)
    async activateTotp(token) {
      try {
        const { data } = await api.post('/auth/totp/verify', { token });
        // Actualizar estado local
        if (this.user) {
          this.user.totpEnabled = true;
          localStorage.setItem('user', JSON.stringify(this.user));
        }
        return data;
      } catch (error) {
        throw error.response?.data || { error: 'Código TOTP inválido' };
      }
    },

    // Desactivar TOTP propio
    async disableTotp(password) {
      try {
        const { data } = await api.post('/auth/totp/disable', { password });
        if (this.user) {
          this.user.totpEnabled = false;
          localStorage.setItem('user', JSON.stringify(this.user));
        }
        return data;
      } catch (error) {
        throw error.response?.data || { error: 'Error desactivando TOTP' };
      }
    },

    // Cambiar contraseña propia
    async changePassword(currentPassword, newPassword) {
      try {
        const { data } = await api.post('/auth/change-password', {
          currentPassword,
          newPassword
        });
        return data;
      } catch (error) {
        throw error.response?.data || { error: 'Error cambiando contraseña' };
      }
    },

    // Obtener perfil actualizado
    async fetchProfile() {
      try {
        const { data } = await api.get('/auth/profile');
        this.user = data;
        localStorage.setItem('user', JSON.stringify(data));
        return data;
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando perfil' };
      }
    },
  }
});