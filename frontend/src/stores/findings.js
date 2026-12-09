import { defineStore } from 'pinia'
import { api } from '../boot/axios'

export const useFindingsStore = defineStore('findings', {

  state: () => ({
    findings: [],
    currentFinding: null,
    loading: false,
  }),

  actions: {
    async fetchAll(engagementId, tabKey, session) {
      this.loading = true
      try {
        const params = {}
        if (tabKey) params.tabKey = tabKey
        if (session) params.session = session
        const { data } = await api.get(`/engagements/${engagementId}/findings`, { params })
        this.findings = Array.isArray(data) ? data : data.findings || data
        return this.findings
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando findings' }
      } finally {
        this.loading = false
      }
    },

    async fetchById(engagementId, findingId) {
      this.loading = true
      try {
        const { data } = await api.get(`/engagements/${engagementId}/findings/${findingId}`)
        this.currentFinding = data
        return data
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando finding' }
      } finally {
        this.loading = false
      }
    },

    async create(engagementId, findingData) {
      try {
        const { data } = await api.post(`/engagements/${engagementId}/findings`, findingData)
        const finding = data.finding || data
        this.findings.push(finding)
        return finding
      } catch (error) {
        throw error.response?.data || { error: 'Error creando finding' }
      }
    },

    async update(engagementId, findingId, findingData) {
      try {
        const { data } = await api.patch(
          `/engagements/${engagementId}/findings/${findingId}`,
          findingData
        )
        const finding = data.finding || data
        const index = this.findings.findIndex(f => f._id === findingId)
        if (index !== -1) this.findings[index] = finding
        if (this.currentFinding?._id === findingId) this.currentFinding = finding
        return finding
      } catch (error) {
        throw error.response?.data || { error: 'Error actualizando finding' }
      }
    },

    async remove(engagementId, findingId) {
      try {
        await api.delete(`/engagements/${engagementId}/findings/${findingId}`)
        this.findings = this.findings.filter(f => f._id !== findingId)
        if (this.currentFinding?._id === findingId) this.currentFinding = null
      } catch (error) {
        throw error.response?.data || { error: 'Error eliminando finding' }
      }
    },
  }
})