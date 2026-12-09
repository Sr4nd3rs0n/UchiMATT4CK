import { defineStore } from 'pinia'
import { api } from '../boot/axios'

export const useEngagementsStore = defineStore('engagements', {
  state: () => ({
    engagements: [],
    current: null,
    loading: false,
    error: null
  }),

  actions: {
    async fetchAll () {
      this.loading = true
      this.error = null
      try {
        const { data } = await api.get('/engagements')
        this.engagements = data.engagements || data
      } catch (err) {
        this.error = err.response?.data?.message || 'Error al cargar engagements'
        throw err
      } finally {
        this.loading = false
      }
    },

    async fetchById (id) {
      this.loading = true
      this.error = null
      try {
        const { data } = await api.get(`/engagements/${id}`)
        this.current = data
        return data
      } catch (err) {
        this.error = err.response?.data?.message || 'Error al cargar engagement'
        throw err
      } finally {
        this.loading = false
      }
    },

    async create (payload) {
      this.loading = true
      this.error = null
      try {
        const { data } = await api.post('/engagements', payload)
        const created = data.engagement || data
        this.engagements.push(created)
        return created
      } catch (err) {
        this.error = err.response?.data?.message || 'Error al crear engagement'
        throw err
      } finally {
        this.loading = false
      }
    },

    async update (id, payload) {
      this.loading = true
      this.error = null
      try {
        const { data } = await api.patch(`/engagements/${id}`, payload)
        const updated = data.engagement || data
        const idx = this.engagements.findIndex(e => e._id === id)
        if (idx !== -1) this.engagements[idx] = updated
        if (this.current?._id === id) this.current = updated
        return data
      } catch (err) {
        this.error = err.response?.data?.message || 'Error al actualizar engagement'
        throw err
      } finally {
        this.loading = false
      }
    },

    async remove (id) {
      this.loading = true
      this.error = null
      try {
        await api.delete(`/engagements/${id}`)
        this.engagements = this.engagements.filter(e => e._id !== id)
        if (this.current?._id === id) this.current = null
      } catch (err) {
        this.error = err.response?.data?.message || 'Error al eliminar engagement'
        throw err
      } finally {
        this.loading = false
      }
    }
  }
})
