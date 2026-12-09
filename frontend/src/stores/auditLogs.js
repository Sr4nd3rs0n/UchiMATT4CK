import { defineStore } from 'pinia'
import { api } from '../boot/axios'

export const useAuditLogsStore = defineStore('auditLogs', {

  state: () => ({
    logs: [],
    pagination: { page: 1, limit: 50, total: 0, pages: 0 },
    actions: [],
    loading: false,
  }),

  actions: {
    async fetchLogs (params = {}) {
      this.loading = true
      try {
        const { data } = await api.get('/audit-logs', { params })
        this.logs = data.logs
        this.pagination = data.pagination
        return data
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando audit logs' }
      } finally {
        this.loading = false
      }
    },

    async fetchActions () {
      try {
        const { data } = await api.get('/audit-logs/actions')
        this.actions = data
        return data
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando acciones' }
      }
    },
  }
})
