// Store para datos de MITRE ATT&CK (tácticas y técnicas)
// Se usa en la vista de Matriz ATT&CK para construir el heatmap

import { defineStore } from 'pinia'
import { api } from '../boot/axios'

export const useAttackStore = defineStore('attack', {
  state: () => ({
    tactics: [],
    techniques: [],
    loading: false
  }),

  actions: {
    // Cargar todas las tácticas
    async fetchTactics () {
      try {
        const { data } = await api.get('/tactics')
        this.tactics = data.tactics || data
        return this.tactics
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando tácticas' }
      }
    },

    // Cargar todas las técnicas
    async fetchTechniques () {
      try {
        const { data } = await api.get('/techniques', { params: { limit: 250, parent: 'true' } })
        this.techniques = data.techniques || data
        return this.techniques
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando técnicas' }
      }
    },

    // Cargar todo junto
    async fetchAll () {
      this.loading = true
      try {
        await Promise.all([
          this.fetchTactics(),
          this.fetchTechniques()
        ])
      } finally {
        this.loading = false
      }
    }
  }
})