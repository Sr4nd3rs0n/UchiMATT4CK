const request = require('supertest');
const { app } = require('../helpers');

describe('E2E — Flujo completo Purple Team', () => {

  it('flujo completo: register → login → engagement → finding → RBAC → cleanup → logout', async () => {

    // ── 1. Registrar admin (primer usuario, bootstrap sin auth) ──
    const admin = await request(app).post('/api/auth/register').send({
      username: 'pt_admin', email: 'admin@acme.com',
      password: 'AdminP@ss2026!', role: 'admin'
    });
    expect(admin.status).toBe(201);

    // Login admin para poder registrar los demás usuarios
    const a = await request(app).post('/api/auth/login')
      .send({ username: 'pt_admin', password: 'AdminP@ss2026!' });
    expect(a.status).toBe(200);
    const adminToken = a.body.accessToken;

    // Registrar red y blue con token de admin
    const red = await request(app).post('/api/auth/register')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'pt_red', email: 'red@acme.com',
        password: 'RedTeamP@ss2026!', role: 'red'
      });
    expect(red.status).toBe(201);

    const blue = await request(app).post('/api/auth/register')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'pt_blue', email: 'blue@acme.com',
        password: 'BlueTeamP@ss2026!', role: 'blue'
      });
    expect(blue.status).toBe(201);

    // ── 2. Login de red y blue ──────────────────────────────────

    const r = await request(app).post('/api/auth/login')
      .send({ username: 'pt_red', password: 'RedTeamP@ss2026!' });
    expect(r.status).toBe(200);
    const redToken = r.body.accessToken;

    const b = await request(app).post('/api/auth/login')
      .send({ username: 'pt_blue', password: 'BlueTeamP@ss2026!' });
    expect(b.status).toBe(200);

    // ── 3. Admin crea engagement ────────────────────────────────
    const engRes = await request(app)
      .post('/api/engagements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'PT-2026-E2E — Simulación Ransomware',
        client: { name: 'Acme Corp', contactName: 'John Doe', contactEmail: 'john@acme.com' },
        scope: 'Active Directory + endpoints Windows 11 + segmento DMZ',
        startDate: '2026-01-15T00:00:00.000Z',
        endDate: '2026-02-15T00:00:00.000Z'
      });

    expect(engRes.status).toBe(201);
    const engagementId = engRes.body.engagement._id;
    expect(engagementId).toBeDefined();

    // ── 4. Admin crea finding (perspectiva red + blue) ──────────
    const findRes = await request(app)
      .post(`/api/engagements/${engagementId}/findings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Credential dump con Mimikatz via sekurlsa::logonpasswords',
        severity: 'critical',
        techniqueRef: { attackId: 'T1003.001', name: 'LSASS Memory' },
        tacticRef: { attackId: 'TA0006', name: 'Credential Access' },
        redTeam: {
          procedure: '<p>Se obtuvo ejecución de código en WS-01. Se ejecutó Mimikatz con privilegios SYSTEM.</p>',
          tools: ['Mimikatz', 'CobaltStrike'],
          commands: 'mimikatz # sekurlsa::logonpasswords',
          outcome: 'success'
        },
        blueTeam: {
          detectionStatus: 'alerted',
          detectionMethod: 'CrowdStrike: LSASS access from unsigned process',
          timeToDetect: '00:02:15',
          detectionGaps: 'No correlación con el movimiento lateral previo'
        }
      });

    expect(findRes.status).toBe(201);
    const findingId = findRes.body.finding._id;
    expect(findingId).toBeDefined();

    // ── 5. Listar findings del engagement ───────────────────────
    const listRes = await request(app)
      .get(`/api/engagements/${engagementId}/findings`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    const findings = listRes.body.findings || listRes.body;
    expect(findings.length).toBeGreaterThanOrEqual(1);
    expect(findings[0].techniqueRef.attackId).toBe('T1003.001');

    // ── 6. Actualizar detección del blue team ───────────────────
    const patchRes = await request(app)
      .patch(`/api/engagements/${engagementId}/findings/${findingId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        blueTeam: {
          detectionStatus: 'detected',
          timeToRespond: '00:12:00',
          logsCollected: 'true'
        }
      });

    expect(patchRes.status).toBe(200);

    // ── 7. Verificar finding tiene datos completos ──────────────
    const detailRes = await request(app)
      .get(`/api/engagements/${engagementId}/findings/${findingId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(detailRes.status).toBe(200);
    const f = detailRes.body.finding || detailRes.body;
    expect(f.severity).toBe('critical');
    expect(f.redTeam.outcome).toBe('success');
    expect(f.redTeam.tools).toContain('Mimikatz');

    // ── 8. Dashboard accesible ──────────────────────────────────
    const dashRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(dashRes.status).toBe(200);

    // ── 9. Admin cambia estado del engagement ───────────────────
    const statusRes = await request(app)
      .patch(`/api/engagements/${engagementId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'in_progress' });

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.engagement.status).toBe('in_progress');

    // ── 10. Red no puede eliminar engagement (RBAC) ─────────────
    const rbacRes = await request(app)
      .delete(`/api/engagements/${engagementId}`)
      .set('Authorization', `Bearer ${redToken}`);

    expect(rbacRes.status).toBe(403);

    // ── 11. Admin elimina finding ───────────────────────────────
    const delFindRes = await request(app)
      .delete(`/api/engagements/${engagementId}/findings/${findingId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delFindRes.status).toBe(200);

    // ── 12. Admin elimina engagement ────────────────────────────
    const delEngRes = await request(app)
      .delete(`/api/engagements/${engagementId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delEngRes.status).toBe(200);

    // ── 13. Logout invalida refresh (access sigue válido) ───────
    await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${adminToken}`);

    const profileRes = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(profileRes.status).toBe(200);
  });
});
