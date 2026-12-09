import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAuthStore } from 'src/stores/auth';
import { api } from 'src/boot/axios';

describe('Store: auth', () => {

  let store;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    setActivePinia(createPinia());
    store = useAuthStore();
  });

  // ── Estado inicial ──────────────────────────────────────────
  describe('estado inicial', () => {
    it('no está autenticado por defecto', () => {
      expect(store.isAuthenticated).toBe(false);
      expect(store.user).toBeNull();
      expect(store.accessToken).toBeNull();
    });
  });

  // ── login ───────────────────────────────────────────────────
  describe('login', () => {
    it('guarda tokens y usuario en login exitoso', async () => {
      api.post.mockResolvedValueOnce({
        data: {
          accessToken: 'at-123',
          refreshToken: 'rt-456',
          user: { _id: '1', username: 'admin', role: 'admin' }
        }
      });

      const result = await store.login('admin', 'pass');
      expect(result).toEqual({ success: true });
      expect(store.accessToken).toBe('at-123');
      expect(store.refreshToken).toBe('rt-456');
      expect(store.user.username).toBe('admin');
      expect(store.isAuthenticated).toBe(true);
      expect(store.isAdmin).toBe(true);
      expect(localStorage.setItem).toHaveBeenCalledWith('accessToken', 'at-123');
    });

    it('detecta cuando se requiere TOTP', async () => {
      api.post.mockResolvedValueOnce({
        data: { totpRequired: true, tempToken: 'temp-123' }
      });

      const result = await store.login('admin', 'pass');
      expect(result).toEqual({ totpRequired: true });
      expect(store.totpRequired).toBe(true);
      expect(store.tempToken).toBe('temp-123');
      expect(store.isAuthenticated).toBe(false);
    });

    it('lanza error con credenciales inválidas', async () => {
      api.post.mockRejectedValueOnce({
        response: { data: { error: 'Credenciales invalidas' } }
      });

      await expect(store.login('bad', 'creds'))
        .rejects.toEqual({ error: 'Credenciales invalidas' });
    });
  });

  // ── logout ──────────────────────────────────────────────────
  describe('logout', () => {
    it('limpia estado y localStorage', async () => {
      store.accessToken = 'token';
      store.refreshToken = 'refresh';
      store.user = { username: 'admin' };

      api.post.mockResolvedValueOnce({});
      await store.logout();

      expect(store.accessToken).toBeNull();
      expect(store.refreshToken).toBeNull();
      expect(store.user).toBeNull();
      expect(store.isAuthenticated).toBe(false);
      expect(localStorage.removeItem).toHaveBeenCalledWith('accessToken');
      expect(localStorage.removeItem).toHaveBeenCalledWith('refreshToken');
      expect(localStorage.removeItem).toHaveBeenCalledWith('user');
    });

    it('limpia estado incluso si la API falla', async () => {
      store.accessToken = 'token';
      api.post.mockRejectedValueOnce(new Error('Network'));
      await store.logout();
      expect(store.accessToken).toBeNull();
    });
  });

  // ── getters ─────────────────────────────────────────────────
  describe('getters', () => {
    it('username devuelve string vacío sin usuario', () => {
      expect(store.username).toBe('');
    });

    it('userRole devuelve null sin usuario', () => {
      expect(store.userRole).toBeNull();
    });

    it('isAdmin devuelve false para no-admin', () => {
      store.user = { role: 'red' };
      expect(store.isAdmin).toBe(false);
    });
  });

  // ── changePassword ──────────────────────────────────────────
  describe('changePassword', () => {
    it('envía password actual y nueva', async () => {
      api.post.mockResolvedValueOnce({ data: { message: 'ok' } });
      const result = await store.changePassword('old', 'new');
      expect(api.post).toHaveBeenCalledWith('/auth/change-password', {
        currentPassword: 'old',
        newPassword: 'new'
      });
      expect(result.message).toBe('ok');
    });
  });

  // ── fetchProfile ────────────────────────────────────────────
  describe('fetchProfile', () => {
    it('actualiza usuario con datos del servidor', async () => {
      api.get.mockResolvedValueOnce({
        data: { _id: '1', username: 'admin', role: 'admin', totpEnabled: false }
      });

      await store.fetchProfile();
      expect(store.user.username).toBe('admin');
      expect(localStorage.setItem).toHaveBeenCalledWith('user', expect.any(String));
    });
  });
});
