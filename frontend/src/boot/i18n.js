import { createI18n } from 'vue-i18n'
import es from '../i18n/es.js'
import en from '../i18n/en.js'

const savedLocale = localStorage.getItem('uchimattack-locale') || 'es'

const i18n = createI18n({
  locale: savedLocale,
  fallbackLocale: 'es',
  legacy: false,
  messages: { es, en }
})

export default ({ app }) => {
  app.use(i18n)
}

export { i18n }
