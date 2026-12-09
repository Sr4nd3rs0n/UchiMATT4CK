const request = require('supertest');
const { app, createAndLogin, createUser } = require('../helpers');

describe('API Engagements — /api/engagements', () => {

  let adminToken;
  let adminId;

  beforeEach(async () => {
    const login = await createAndLogin({ username: 'admin1', email: 'a@t.com', role: 'admin' });
    adminToken = login.accessToken;
  });

  const validPayload = () => ({
    name: 'PT-2026-001 — Test',
    client: { name: 'Acme Corp' },
    scope: 'Red interna + AD',
    startDate: '2026-01-01T00:00:00.000Z',
    endDate: '2026-01-31T00:00:00.000Z'
  });

  // ── POST /engagements ───────────────────────────────────────
  describe('POST / — Crear engagement', () => {
    it('admin puede crear → 201', async () => {
      const res = await request(app)
        .post('/api/engagements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload());

      expect(res.status).toBe(201);
      expect(res.body.engagement.name).toContain('PT-2026-001');
      expect(res.body.engagement.status).toBe('draft');
    });

    it('red team no puede crear → 403', async () => {
      const { accessToken } = await createAndLogin({
        username: 'red1', email: 'red@t.com', role: 'red'
      });

      const res = await request(app)
        .post('/api/engagements')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(validPayload());

      expect(res.status).toBe(403);
    });

    it('sin autenticación → 401', async () => {
      const res = await request(app)
        .post('/api/engagements')
        .send(validPayload());

      expect(res.status).toBe(401);
    });
  });

  // ── GET /engagements ────────────────────────────────────────
  describe('GET / — Listar engagements', () => {
    it('devuelve lista de engagements', async () => {
      await request(app)
        .post('/api/engagements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload());

      const res = await request(app)
        .get('/api/engagements')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.engagements || res.body)).toBe(true);
    });
  });

  // ── GET /engagements/:id ────────────────────────────────────
  describe('GET /:id — Detalle', () => {
    it('devuelve engagement por ID', async () => {
      const createRes = await request(app)
        .post('/api/engagements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload());

      const id = createRes.body.engagement._id;

      const res = await request(app)
        .get(`/api/engagements/${id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
    });

    it('ID inexistente → 404', async () => {
      const res = await request(app)
        .get('/api/engagements/000000000000000000000000')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── PATCH /engagements/:id ──────────────────────────────────
  describe('PATCH /:id — Actualizar', () => {
    it('actualiza el nombre del engagement', async () => {
      const createRes = await request(app)
        .post('/api/engagements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload());

      const id = createRes.body.engagement._id;

      const res = await request(app)
        .patch(`/api/engagements/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'PT-2026-001 — Updated' });

      expect(res.status).toBe(200);
    });
  });

  // ── DELETE /engagements/:id ─────────────────────────────────
  describe('DELETE /:id — Eliminar', () => {
    it('admin puede eliminar', async () => {
      const createRes = await request(app)
        .post('/api/engagements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload());

      const id = createRes.body.engagement._id;

      const res = await request(app)
        .delete(`/api/engagements/${id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);

      const getRes = await request(app)
        .get(`/api/engagements/${id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(getRes.status).toBe(404);
    });

    it('red no puede eliminar → 403', async () => {
      const createRes = await request(app)
        .post('/api/engagements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload());

      const id = createRes.body.engagement._id;

      const { accessToken } = await createAndLogin({
        username: 'red2', email: 'red2@t.com', role: 'red'
      });

      const res = await request(app)
        .delete(`/api/engagements/${id}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(403);
    });
  });
});
