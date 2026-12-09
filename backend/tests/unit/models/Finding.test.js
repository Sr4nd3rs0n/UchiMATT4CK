const mongoose = require('mongoose');
const { Finding } = require('../../../src/models');

describe('Modelo Finding', () => {

  const engId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();

  const validFinding = () => ({
    engagementId: engId,
    title: 'Ejecución de Mimikatz para dump de credenciales',
    severity: 'high',
    createdBy: userId,
    techniqueRef: { attackId: 'T1003', name: 'OS Credential Dumping' },
    tacticRef: { attackId: 'TA0006', name: 'Credential Access' }
  });

  // ── Creación ────────────────────────────────────────────────
  describe('creación', () => {
    it('crea un finding válido con valores por defecto', async () => {
      const f = await Finding.create(validFinding());
      expect(f.title).toContain('Mimikatz');
      expect(f.severity).toBe('high');
      expect(f.status).toBe('draft');
      expect(f.tabKey).toBe('killchain');
      expect(f.session).toBe('initial');
      expect(f.redTeam.outcome).toBe('success');
      expect(f.blueTeam.detectionStatus).toBe('none');
    });

    it('falla sin título', async () => {
      const data = validFinding();
      delete data.title;
      await expect(Finding.create(data)).rejects.toThrow();
    });

    it('falla sin severidad', async () => {
      const data = validFinding();
      delete data.severity;
      await expect(Finding.create(data)).rejects.toThrow();
    });

    it('falla sin engagementId', async () => {
      const data = validFinding();
      delete data.engagementId;
      await expect(Finding.create(data)).rejects.toThrow();
    });

    it('falla con severidad inválida', async () => {
      await expect(Finding.create({ ...validFinding(), severity: 'extreme' }))
        .rejects.toThrow();
    });

    it('acepta todas las severidades válidas', async () => {
      for (const severity of ['critical', 'high', 'medium', 'low', 'info']) {
        const f = await Finding.create({
          ...validFinding(),
          title: `Finding-${severity}`,
          severity
        });
        expect(f.severity).toBe(severity);
      }
    });
  });

  // ── Validación de ATT&CK refs ──────────────────────────────
  describe('validación ATT&CK', () => {
    it('acepta técnica con subtécnica (T1059.001)', async () => {
      const f = await Finding.create({
        ...validFinding(),
        techniqueRef: { attackId: 'T1059.001', name: 'PowerShell' }
      });
      expect(f.techniqueRef.attackId).toBe('T1059.001');
    });

    it('rechaza attackId con formato inválido', async () => {
      await expect(Finding.create({
        ...validFinding(),
        techniqueRef: { attackId: 'TXYZ', name: 'Invalid' }
      })).rejects.toThrow();
    });

    it('rechaza tacticRef con formato inválido', async () => {
      await expect(Finding.create({
        ...validFinding(),
        tacticRef: { attackId: 'TA1', name: 'Invalid' }
      })).rejects.toThrow();
    });
  });

  // ── Estados y detección ─────────────────────────────────────
  describe('estados y detección', () => {
    it('acepta todos los estados de finding', async () => {
      for (const status of ['draft', 'in_review', 'validated', 'disputed']) {
        const f = await Finding.create({
          ...validFinding(),
          title: `F-${status}`,
          status
        });
        expect(f.status).toBe(status);
      }
    });

    it('acepta todos los niveles de detección', async () => {
      for (const ds of ['none', 'telemetry', 'alerted', 'detected', 'blocked']) {
        const f = await Finding.create({
          ...validFinding(),
          title: `F-${ds}`,
          blueTeam: { detectionStatus: ds }
        });
        expect(f.blueTeam.detectionStatus).toBe(ds);
      }
    });

    it('acepta todos los outcomes de red team', async () => {
      for (const outcome of ['success', 'partial', 'blocked']) {
        const f = await Finding.create({
          ...validFinding(),
          title: `F-${outcome}`,
          redTeam: { outcome }
        });
        expect(f.redTeam.outcome).toBe(outcome);
      }
    });
  });
});
