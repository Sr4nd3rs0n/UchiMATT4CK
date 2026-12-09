import { defineStore } from 'pinia'
import { api } from '../boot/axios'

export const useUsersStore = defineStore('users', {

  state: () => ({
    users: [],
    loading: false,
  }),

  actions: {
    async fetchAll () {
      this.loading = true
      try {
        const { data } = await api.get('/users')
        this.users = Array.isArray(data) ? data : data.users || data
        return this.users
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando usuarios' }
      } finally {
        this.loading = false
      }
    },

    async create (userData) {
      try {
        const { data } = await api.post('/users', userData)
        const user = data.user || data
        this.users.unshift(user)
        return user
      } catch (error) {
        throw error.response?.data || { error: 'Error creando usuario' }
      }
    },

    async update (userId, userData) {
      try {
        const { data } = await api.patch(`/users/${userId}`, userData)
        const user = data.user || data
        const index = this.users.findIndex(u => u._id === userId)
        if (index !== -1) this.users[index] = user
        return user
      } catch (error) {
        throw error.response?.data || { error: 'Error actualizando usuario' }
      }
    },

    async resetPassword (userId, newPassword) {
      try {
        await api.post(`/users/${userId}/reset-password`, { newPassword })
      } catch (error) {
        throw error.response?.data || { error: 'Error reseteando contraseña' }
      }
    },

    async resetTotp (userId) {
      try {
        await api.post(`/users/${userId}/reset-totp`)
      } catch (error) {
        throw error.response?.data || { error: 'Error reseteando TOTP' }
      }
    },
  }
})
