// src/boot/axios.js
// ============================================================
// Configuracion de Axios para comunicarse con el backend
// ============================================================
// - baseURL apunta a nuestro backend Express
// - Interceptor de REQUEST: anyade el JWT a cada peticion
// - Interceptor de RESPONSE: si recibe 401, intenta renovar el token
//   con el refresh token antes de fallar

import { boot } from 'quasar/wrappers';
import axios from 'axios';

// Creamos una instancia de axios con configuracion base
// Asi no usamos el axios global y podemos tener configuraciones distintas
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

export default boot(({ app, router }) => {
  // ============================================================
  // INTERCEPTOR DE REQUEST
  // ============================================================
  // Antes de cada peticion, si hay token guardado, lo anyade
  // al header Authorization como Bearer token
  api.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem('accessToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  // ============================================================
  // INTERCEPTOR DE RESPONSE
  // ============================================================
  // Si el servidor responde 401 (token expirado), intentamos
  // renovar el token usando el refresh token.
  // Si la renovacion funciona, reintentamos la peticion original.
  // Si falla, redirigimos al login.
  api.interceptors.response.use(
    (response) => response,  // Si todo va bien, devolvemos la respuesta tal cual
    async (error) => {
      const originalRequest = error.config;

      // Solo intentamos renovar si:
      // 1. El error es 401 (no autorizado)
      // 2. No es la propia peticion de refresh (evita bucle infinito)
      // 3. No hemos intentado ya renovar esta peticion (_retry flag)
      if (
        error.response?.status === 401 &&
        !originalRequest.url.includes('/auth/refresh') &&
        !originalRequest.url.includes('/auth/login') &&
        !originalRequest.url.includes('/auth/register') &&
        !originalRequest._retry
      ) {
        originalRequest._retry = true;  // Marcamos para no reintentar infinitamente

        try {
          // VULN-16: refresh token va en httpOnly cookie (withCredentials lo envía)
          const { data } = await api.post('/auth/refresh');

          localStorage.setItem('accessToken', data.accessToken);

          originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(originalRequest);
        } catch (refreshError) {
          localStorage.removeItem('accessToken');
          router.push('/login');
          return Promise.reject(refreshError);
        }
      }

      return Promise.reject(error);
    }
  );

  // Hacemos la instancia disponible globalmente en Vue
  // En cualquier componente: this.$api o mediante import
  app.config.globalProperties.$api = api;
});

// Exportamos para usar con import { api } from 'src/boot/axios'
export { api };