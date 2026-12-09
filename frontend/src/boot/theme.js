import { setCssVar } from 'quasar'

export const PALETTES = {
  purple: { primary: '#7B1FA2', label: 'Púrpura' },
  indigo: { primary: '#283593', label: 'Índigo' },
  blue: { primary: '#1565C0', label: 'Azul' },
  cyan: { primary: '#00838F', label: 'Cian' },
  teal: { primary: '#00796B', label: 'Teal' },
  green: { primary: '#2E7D32', label: 'Verde' },
  red: { primary: '#C62828', label: 'Rojo' },
  'deep-orange': { primary: '#D84315', label: 'Naranja' }
}

export function applyTheme (key) {
  const palette = PALETTES[key] || PALETTES.purple
  setCssVar('primary', palette.primary)
  localStorage.setItem('uchimattack-theme', key)
}

export function applyCustomColor (hex) {
  setCssVar('primary', hex)
  localStorage.setItem('uchimattack-theme', 'custom')
  localStorage.setItem('uchimattack-theme-custom', hex)
}

export function getSavedTheme () {
  return localStorage.getItem('uchimattack-theme') || 'purple'
}

export function getSavedCustomColor () {
  return localStorage.getItem('uchimattack-theme-custom') || ''
}

export default () => {
  const saved = getSavedTheme()
  if (saved === 'custom') {
    const hex = getSavedCustomColor()
    if (hex) {
      setCssVar('primary', hex)
      return
    }
  }
  applyTheme(saved)
}
