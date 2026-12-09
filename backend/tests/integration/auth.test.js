const request = require('supertest');
const { app, createUser, loginAs, createAndLogin } = require('../helpers');

describe('API Auth — /api/auth', () => {

  // ── POST /register ──────────────────────────────────────────
  describe('POST /register', () => {
    it('registra un usuario nuevo con token admin → 201', async () => {
      const { accessToken } = await createAndLogin();
      const res = await request(app)
        .post('/api/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          username: 'newuser',
          email: 'new@test.com',
          password: 'SecureP@ss2026!',
          role: 'red'
        });

      expect(res.status).toBe(201);
      expect(res.body.user.username).toBe('newuser');
      expect(res.body.user.role).toBe('red');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rechaza usuario duplicado → 409', async () => {
      await createUser();
      await createUser({ username: 'dup', email: 'dup@test.com', role: 'red' });
      const { accessToken } = await loginAs();
      const res = await request(app)
        .post('/api/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          username: 'dup',
          email: 'other@test.com',
          password: 'SecureP@ss2026!',
        });

      expect(res.status).toBe(409);
    });

    it('rechaza datos inválidos (password débil) → 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'weakpass',
          email: 'weak@test.com',
          password: '123',
        });

      expect(res.status).toBe(400);
    });
  });

  // ── POST /login ─────────────────────────────────────────────
  describe('POST /login', () => {
    it('login correcto devuelve tokens → 200', async () => {
      await createUser();
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'testadmin', password: 'SecureP@ss2026!' });

      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
      const setCookie = res.headers['set-cookie'];
      expect(setCookie).toBeDefined();
      expect(setCookie.some(c => c.startsWith('refreshToken='))).toBe(true);
      expect(res.body.user.username).toBe('testadmin');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('password incorrecta → 401', async () => {
      await createUser();
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'testadmin', password: 'WrongP@ss2026!' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Credenciales invalidas');
    });

    it('usuario inexistente → 401 (sin revelar que no existe)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'noexiste', password: 'P@ss2026!' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Credenciales invalidas');
    });

    it('cuenta bloqueada → 423', async () => {
      const user = await createUser();
      for (let i = 0; i < 5; i++) {
        await user.registerFailedAttempt();
      }

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'testadmin', password: 'SecureP@ss2026!' });

      expect(res.status).toBe(423);
    });
  });

  // ── POST /refresh ───────────────────────────────────────────
  describe('POST /refresh', () => {
    it('renueva access token con refresh token válido (cookie)', async () => {
      const { refreshToken } = await createAndLogin();
      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `refreshToken=${refreshToken}`);

      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
    });

    it('rechaza refresh token inválido → 401', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', 'refreshToken=invalid.token.here');

      expect(res.status).toBe(401);
    });
  });

  // ── POST /logout ────────────────────────────────────────────
  describe('POST /logout', () => {
    it('logout invalida el refresh token', async () => {
      const { accessToken, refreshToken } = await createAndLogin();

      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(logoutRes.status).toBe(200);

      const refreshRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `refreshToken=${refreshToken}`);

      expect(refreshRes.status).toBe(401);
    });

    it('requiere autenticación', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.status).toBe(401);
    });
  });

  // ── POST /change-password ───────────────────────────────────
  describe('POST /change-password', () => {
    it('cambia password correctamente', async () => {
      const { accessToken } = await createAndLogin();

      const res = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: 'SecureP@ss2026!',
          newPassword: 'NewSecureP@ss2026!'
        });

      expect(res.status).toBe(200);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ username: 'testadmin', password: 'NewSecureP@ss2026!' });

      expect(loginRes.status).toBe(200);
    });

    it('rechaza si password actual es incorrecta → 401', async () => {
      const { accessToken } = await createAndLogin();

      const res = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: 'WrongP@ss2026!',
          newPassword: 'NewSecureP@ss2026!'
        });

      expect(res.status).toBe(401);
    });
  });

  // ── GET /profile ────────────────────────────────────────────
  describe('GET /profile', () => {
    it('devuelve perfil del usuario autenticado', async () => {
      const { accessToken } = await createAndLogin();

      const res = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.username).toBe('testadmin');
      expect(res.body.passwordHash).toBeUndefined();
    });

    it('requiere autenticación → 401', async () => {
      const res = await request(app).get('/api/auth/profile');
      expect(res.status).toBe(401);
    });
  });
});
