const mongoose = require('mongoose');
const { Engagement, User } = require('../../../src/models');

describe('Modelo Engagement', () => {

  let userId;

  beforeEach(async () => {
    const user = await User.create({
      username: 'lead1',
      email: 'lead@test.com',
      passwordHash: 'SecureP@ss2026!',
      role: 'lead'
    });
    userId = user._id;
  });

  const validEngagement = () => ({
    name: 'PT-2026-001 — Test Engagement',
    client: { name: 'Acme Corp' },
    scope: 'Red interna + AD + endpoints',
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-01-31'),
    createdBy: userId,
    team: [{ userId, role: 'lead' }]
  });

  // ── Creación ────────────────────────────────────────────────
  describe('creación', () => {
    it('crea un engagement válido', async () => {
      const eng = await Engagement.create(validEngagement());
      expect(eng.name).toBe('PT-2026-001 — Test Engagement');
      expect(eng.status).toBe('draft');
      expect(eng.client.name).toBe('Acme Corp');
    });

    it('falla sin nombre', async () => {
      const data = validEngagement();
      delete data.name;
      await expect(Engagement.create(data)).rejects.toThrow();
    });

    it('falla sin client.name', async () => {
      const data = validEngagement();
      data.client = {};
      await expect(Engagement.create(data)).rejects.toThrow();
    });

    it('falla sin scope', async () => {
      const data = validEngagement();
      delete data.scope;
      await expect(Engagement.create(data)).rejects.toThrow();
    });

    it('falla si endDate <= startDate', async () => {
      const data = validEngagement();
      data.endDate = new Date('2025-12-31');
      await expect(Engagement.create(data)).rejects.toThrow();
    });

    it('acepta todos los estados válidos', async () => {
      for (const status of ['draft', 'in_progress', 'completed', 'reported']) {
        const data = { ...validEngagement(), name: `Eng-${status}`, status };
        const eng = await Engagement.create(data);
        expect(eng.status).toBe(status);
      }
    });

    it('rechaza estado inválido', async () => {
      const data = { ...validEngagement(), status: 'cancelled' };
      await expect(Engagement.create(data)).rejects.toThrow();
    });
  });

  // ── Métodos de equipo ───────────────────────────────────────
  describe('métodos de equipo', () => {
    it('isTeamMember devuelve true para miembros', async () => {
      const eng = await Engagement.create(validEngagement());
      expect(eng.isTeamMember(userId)).toBe(true);
    });

    it('isTeamMember devuelve false para no-miembros', async () => {
      const eng = await Engagement.create(validEngagement());
      const fakeId = new mongoose.Types.ObjectId();
      expect(eng.isTeamMember(fakeId)).toBe(false);
    });

    it('getMemberRole devuelve el rol correcto', async () => {
      const eng = await Engagement.create(validEngagement());
      expect(eng.getMemberRole(userId)).toBe('lead');
    });

    it('getMemberRole devuelve null para no-miembros', async () => {
      const eng = await Engagement.create(validEngagement());
      const fakeId = new mongoose.Types.ObjectId();
      expect(eng.getMemberRole(fakeId)).toBeNull();
    });
  });

  // ── Virtual findingsCount ───────────────────────────────────
  describe('virtual findingsCount', () => {
    it('devuelve 0 sin findings', async () => {
      const eng = await Engagement.create(validEngagement());
      expect(eng.findingsCount).toBe(0);
    });

    it('cuenta findings correctamente', async () => {
      const data = validEngagement();
      data.findings = [
        new mongoose.Types.ObjectId(),
        new mongoose.Types.ObjectId()
      ];
      const eng = await Engagement.create(data);
      expect(eng.findingsCount).toBe(2);
    });
  });
});
