import { defineStore } from 'pinia'
import { api } from '../boot/axios'

export const useEngagementTypesStore = defineStore('engagementTypes', {
  state: () => ({
    types: [],
    loading: false
  }),

  getters: {
    defaultType: (state) => state.types.find(t => t.isDefault)
  },

  actions: {
    async fetchTypes () {
      this.loading = true
      try {
        const { data } = await api.get('/engagement-types')
        this.types = data.engagementTypes || []
        return this.types
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando tipos de engagement' }
      } finally {
        this.loading = false
      }
    },

    async create ({ name, description, tabs, isDefault }) {
      try {
        const { data } = await api.post('/engagement-types', { name, description, tabs, isDefault })
        this.types.push(data.engagementType)
        return data
      } catch (error) {
        throw error.response?.data || { error: 'Error creando tipo de engagement' }
      }
    },

    async update (id, payload) {
      try {
        const { data } = await api.patch(`/engagement-types/${id}`, payload)
        const idx = this.types.findIndex(t => t._id === id)
        if (idx !== -1) this.types[idx] = data.engagementType
        return data
      } catch (error) {
        throw error.response?.data || { error: 'Error actualizando tipo de engagement' }
      }
    },

    async remove (id) {
      try {
        await api.delete(`/engagement-types/${id}`)
        this.types = this.types.filter(t => t._id !== id)
      } catch (error) {
        throw error.response?.data || { error: 'Error eliminando tipo de engagement' }
      }
    }
  }
})