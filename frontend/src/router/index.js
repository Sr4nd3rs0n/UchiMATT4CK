import { defineRouter } from '#q-app'
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router'

import routes from './routes.js'

export default defineRouter((/* { store, ssrContext } */) => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  })

  // ============================================================
  // NAVIGATION GUARD — protege rutas que requieren autenticación
  // ============================================================
  Router.beforeEach((to, from, next) => {
    const token = localStorage.getItem('accessToken')

    // Ruta protegida sin token → al login
    if (to.meta.requiresAuth && !token) {
      next('/login')
      return
    }

    // Ya autenticado pero va al login → al dashboard
    if (to.path === '/login' && token) {
      next('/')
      return
    }

    next()
  })

  return Router
})