const request = require('supertest');
const { app, createAndLogin } = require('../helpers');

describe('API Findings — /api/engagements/:eid/findings', () => {

  let adminToken;
  let engagementId;

  beforeEach(async () => {
    const login = await createAndLogin({ username: 'admin_f', email: 'af@t.com', role: 'admin' });
    adminToken = login.accessToken;

    const eng = await request(app)
      .post('/api/engagements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'PT-Findings-Test',
        client: { name: 'TestCorp' },
        scope: 'Test scope',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-01-31T00:00:00.000Z'
      });

    engagementId = eng.body.engagement._id;
  });

  const basePath = () => `/api/engagements/${engagementId}/findings`;

  const validFinding = () => ({
    title: 'Dump de LSASS con Mimikatz',
    severity: 'critical',
    techniqueRef: { attackId: 'T1003', name: 'OS Credential Dumping' },
    tacticRef: { attackId: 'TA0006', name: 'Credential Access' },
    redTeam: {
      procedure: '<p>Se ejecutó mimikatz sekurlsa::logonpasswords</p>',
      tools: ['Mimikatz'],
      outcome: 'success'
    },
    blueTeam: {
      detectionStatus: 'alerted',
      detectionMethod: 'CrowdStrike rule'
    }
  });

  // ── POST — Crear finding ────────────────────────────────────
  describe('POST / — Crear finding', () => {
    it('crea finding con datos completos → 201', async () => {
      const res = await request(app)
        .post(basePath())
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFinding());

      expect(res.status).toBe(201);
      expect(res.body.finding.title).toContain('Mimikatz');
      expect(res.body.finding.severity).toBe('critical');
    });

    it('sin autenticación → 401', async () => {
      const res = await request(app)
        .post(basePath())
        .send(validFinding());

      expect(res.status).toBe(401);
    });
  });

  // ── GET — Listar findings ───────────────────────────────────
  describe('GET / — Listar', () => {
    it('devuelve findings del engagement', async () => {
      await request(app)
        .post(basePath())
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFinding());

      const res = await request(app)
        .get(basePath())
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const findings = res.body.findings || res.body;
      expect(Array.isArray(findings)).toBe(true);
      expect(findings.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ── GET /:id — Detalle ──────────────────────────────────────
  describe('GET /:id — Detalle', () => {
    it('devuelve finding por ID', async () => {
      const createRes = await request(app)
        .post(basePath())
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFinding());

      const id = createRes.body.finding._id;
      const res = await request(app)
        .get(`${basePath()}/${id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
    });
  });

  // ── PATCH /:id — Actualizar ─────────────────────────────────
  describe('PATCH /:id — Actualizar', () => {
    it('actualiza detección del blue team', async () => {
      const createRes = await request(app)
        .post(basePath())
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFinding());

      const id = createRes.body.finding._id;
      const res = await request(app)
        .patch(`${basePath()}/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ blueTeam: { detectionStatus: 'blocked' } });

      expect(res.status).toBe(200);
    });
  });

  // ── DELETE /:id — Eliminar ──────────────────────────────────
  describe('DELETE /:id — Eliminar', () => {
    it('elimina finding existente', async () => {
      const createRes = await request(app)
        .post(basePath())
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFinding());

      const id = createRes.body.finding._id;
      const res = await request(app)
        .delete(`${basePath()}/${id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
    });
  });
});
