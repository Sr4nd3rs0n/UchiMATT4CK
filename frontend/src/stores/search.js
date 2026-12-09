import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../boot/axios'

export const useSearchStore = defineStore('search', () => {
  const results = ref({ engagements: [], findings: [], users: [] })
  const loading = ref(false)

  async function search (query) {
    if (!query || query.trim().length < 2) {
      results.value = { engagements: [], findings: [], users: [] }
      return
    }
    loading.value = true
    try {
      const { data } = await api.get('/search', { params: { q: query } })
      results.value = data
    } catch {
      results.value = { engagements: [], findings: [], users: [] }
    } finally {
      loading.value = false
    }
  }

  function clear () {
    results.value = { engagements: [], findings: [], users: [] }
  }

  return { results, loading, search, clear }
})
