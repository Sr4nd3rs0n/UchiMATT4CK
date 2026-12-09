import { defineStore } from 'pinia'
import { api } from '../boot/axios'

export const useTemplatesStore = defineStore('templates', {
  state: () => ({
    templates: [],
    loading: false
  }),

  getters: {
    defaultTemplate: (state) => state.templates.find(t => t.isDefault)
  },

  actions: {
    async fetchTemplates () {
      this.loading = true
      try {
        const { data } = await api.get('/templates')
        this.templates = data.templates || []
        return this.templates
      } catch (error) {
        throw error.response?.data || { error: 'Error cargando plantillas' }
      } finally {
        this.loading = false
      }
    },

    async uploadTemplate ({ name, description, file, language, isDefault, imageBorder, imageDefaultWidth }) {
      try {
        const { data } = await api.post('/templates/upload', {
          name,
          description,
          file,
          language,
          isDefault,
          imageBorder,
          imageDefaultWidth
        })
        this.templates.unshift(data.template)
        return data
      } catch (error) {
        throw error.response?.data || { error: 'Error subiendo plantilla' }
      }
    },

    async updateTemplate (id, updates) {
      try {
        const { data } = await api.put(`/templates/${id}`, updates)
        const idx = this.templates.findIndex(t => t._id === id)
        if (idx !== -1) this.templates[idx] = data.template
        return data
      } catch (error) {
        throw error.response?.data || { error: 'Error actualizando plantilla' }
      }
    },

    async deleteTemplate (id) {
      try {
        await api.delete(`/templates/${id}`)
        this.templates = this.templates.filter(t => t._id !== id)
      } catch (error) {
        throw error.response?.data || { error: 'Error eliminando plantilla' }
      }
    },

    async generateReport (engagementId, templateId) {
      try {
        const response = await api.post(
          `/templates/generate/${engagementId}`,
          { templateId },
          { responseType: 'blob' }
        )
        return response
      } catch (error) {
        throw error.response?.data || { error: 'Error generando informe' }
      }
    }
  }
})