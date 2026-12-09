import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useEngagementsStore } from 'src/stores/engagements';
import { api } from 'src/boot/axios';

describe('Store: engagements', () => {

  let store;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useEngagementsStore();
    vi.clearAllMocks();
  });

  // ── estado inicial ──────────────────────────────────────────
  it('estado inicial vacío', () => {
    expect(store.engagements).toEqual([]);
    expect(store.current).toBeNull();
    expect(store.loading).toBe(false);
    expect(store.error).toBeNull();
  });

  // ── fetchAll ────────────────────────────────────────────────
  describe('fetchAll', () => {
    it('carga la lista de engagements', async () => {
      const mockData = [
        { _id: '1', name: 'Eng-1' },
        { _id: '2', name: 'Eng-2' }
      ];
      api.get.mockResolvedValueOnce({ data: { engagements: mockData } });

      await store.fetchAll();
      expect(store.engagements).toHaveLength(2);
      expect(store.loading).toBe(false);
    });

    it('gestiona errores y pone loading a false', async () => {
      api.get.mockRejectedValueOnce({ response: { data: { message: 'Error' } } });
      await expect(store.fetchAll()).rejects.toThrow();
      expect(store.loading).toBe(false);
      expect(store.error).toBeTruthy();
    });
  });

  // ── fetchById ───────────────────────────────────────────────
  describe('fetchById', () => {
    it('carga un engagement y lo pone en current', async () => {
      api.get.mockResolvedValueOnce({ data: { _id: '1', name: 'Eng-1' } });
      const result = await store.fetchById('1');
      expect(store.current).toEqual({ _id: '1', name: 'Eng-1' });
      expect(result._id).toBe('1');
    });
  });

  // ── create ──────────────────────────────────────────────────
  describe('create', () => {
    it('añade el engagement creado a la lista', async () => {
      const created = { _id: '3', name: 'New Eng' };
      api.post.mockResolvedValueOnce({ data: { engagement: created } });

      const result = await store.create({ name: 'New Eng' });
      expect(store.engagements).toContainEqual(created);
      expect(result._id).toBe('3');
    });
  });

  // ── update ──────────────────────────────────────────────────
  describe('update', () => {
    it('actualiza el engagement en la lista', async () => {
      store.engagements = [{ _id: '1', name: 'Old' }];
      store.current = { _id: '1', name: 'Old' };

      const updated = { _id: '1', name: 'Updated' };
      api.patch.mockResolvedValueOnce({ data: { engagement: updated } });

      await store.update('1', { name: 'Updated' });
      expect(store.engagements[0].name).toBe('Updated');
      expect(store.current.name).toBe('Updated');
    });
  });

  // ── remove ──────────────────────────────────────────────────
  describe('remove', () => {
    it('elimina el engagement de la lista', async () => {
      store.engagements = [{ _id: '1', name: 'A' }, { _id: '2', name: 'B' }];
      store.current = { _id: '1', name: 'A' };

      api.delete.mockResolvedValueOnce({});
      await store.remove('1');

      expect(store.engagements).toHaveLength(1);
      expect(store.engagements[0]._id).toBe('2');
      expect(store.current).toBeNull();
    });
  });
});
