import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useFindingsStore } from 'src/stores/findings';
import { api } from 'src/boot/axios';

describe('Store: findings', () => {

  let store;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useFindingsStore();
    vi.clearAllMocks();
  });

  // ── estado inicial ──────────────────────────────────────────
  it('estado inicial vacío', () => {
    expect(store.findings).toEqual([]);
    expect(store.currentFinding).toBeNull();
    expect(store.loading).toBe(false);
  });

  // ── fetchAll ────────────────────────────────────────────────
  describe('fetchAll', () => {
    it('carga findings con filtros', async () => {
      const mockFindings = [
        { _id: 'f1', title: 'Finding 1' },
        { _id: 'f2', title: 'Finding 2' }
      ];
      api.get.mockResolvedValueOnce({ data: { findings: mockFindings } });

      await store.fetchAll('eng1', 'killchain', 'initial');
      expect(api.get).toHaveBeenCalledWith('/engagements/eng1/findings', {
        params: { tabKey: 'killchain', session: 'initial' }
      });
      expect(store.findings).toHaveLength(2);
    });

    it('gestiona respuesta como array directo', async () => {
      api.get.mockResolvedValueOnce({ data: [{ _id: 'f1' }] });
      await store.fetchAll('eng1');
      expect(store.findings).toHaveLength(1);
    });
  });

  // ── create ──────────────────────────────────────────────────
  describe('create', () => {
    it('añade finding a la lista', async () => {
      const finding = { _id: 'f1', title: 'New Finding' };
      api.post.mockResolvedValueOnce({ data: { finding } });

      const result = await store.create('eng1', { title: 'New Finding' });
      expect(store.findings).toContainEqual(finding);
      expect(result._id).toBe('f1');
    });
  });

  // ── update ──────────────────────────────────────────────────
  describe('update', () => {
    it('actualiza finding en lista y currentFinding', async () => {
      store.findings = [{ _id: 'f1', title: 'Old' }];
      store.currentFinding = { _id: 'f1', title: 'Old' };

      const updated = { _id: 'f1', title: 'Updated' };
      api.patch.mockResolvedValueOnce({ data: { finding: updated } });

      await store.update('eng1', 'f1', { title: 'Updated' });
      expect(store.findings[0].title).toBe('Updated');
      expect(store.currentFinding.title).toBe('Updated');
    });
  });

  // ── remove ──────────────────────────────────────────────────
  describe('remove', () => {
    it('elimina finding de la lista', async () => {
      store.findings = [{ _id: 'f1' }, { _id: 'f2' }];
      store.currentFinding = { _id: 'f1' };

      api.delete.mockResolvedValueOnce({});
      await store.remove('eng1', 'f1');

      expect(store.findings).toHaveLength(1);
      expect(store.currentFinding).toBeNull();
    });
  });

  // ── fetchById ───────────────────────────────────────────────
  describe('fetchById', () => {
    it('carga finding y lo pone en currentFinding', async () => {
      const finding = { _id: 'f1', title: 'Detail' };
      api.get.mockResolvedValueOnce({ data: finding });

      const result = await store.fetchById('eng1', 'f1');
      expect(store.currentFinding).toEqual(finding);
      expect(result.title).toBe('Detail');
    });
  });
});
