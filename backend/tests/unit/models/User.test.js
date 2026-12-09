const { User } = require('../../../src/models');

describe('Modelo User', () => {

  const validUser = {
    username: 'testuser',
    email: 'test@example.com',
    passwordHash: 'SecureP@ss2026!',
    role: 'red'
  };

  // ── Creación ────────────────────────────────────────────────
  describe('creación', () => {
    it('crea un usuario válido', async () => {
      const user = await User.create(validUser);
      expect(user.username).toBe('testuser');
      expect(user.email).toBe('test@example.com');
      expect(user.role).toBe('red');
      expect(user.active).toBe(true);
      expect(user.totpEnabled).toBe(false);
      expect(user.failedAttempts).toBe(0);
    });

    it('normaliza email a minúsculas', async () => {
      const user = await User.create({
        ...validUser,
        username: 'user2',
        email: 'TEST@EXAMPLE.COM'
      });
      expect(user.email).toBe('test@example.com');
    });

    it('falla sin username', async () => {
      await expect(User.create({ ...validUser, username: undefined }))
        .rejects.toThrow();
    });

    it('falla sin email', async () => {
      await expect(User.create({ ...validUser, email: undefined }))
        .rejects.toThrow();
    });

    it('falla sin password', async () => {
      await expect(User.create({ ...validUser, passwordHash: undefined }))
        .rejects.toThrow();
    });

    it('falla con rol inválido', async () => {
      await expect(User.create({ ...validUser, username: 'u3', email: 'u3@e.com', role: 'hacker' }))
        .rejects.toThrow();
    });

    it('falla con username duplicado', async () => {
      await User.create(validUser);
      await expect(User.create({ ...validUser, email: 'other@e.com' }))
        .rejects.toThrow();
    });

    it('falla con email duplicado', async () => {
      await User.create(validUser);
      await expect(User.create({ ...validUser, username: 'other' }))
        .rejects.toThrow();
    });
  });

  // ── Hashing Argon2id ────────────────────────────────────────
  describe('hashing de password (Argon2id)', () => {
    it('hashea la password en pre-save (nunca texto plano)', async () => {
      const user = await User.create(validUser);
      expect(user.passwordHash).not.toBe('SecureP@ss2026!');
      expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    });

    it('no re-hashea si la password no cambió', async () => {
      const user = await User.create(validUser);
      const hash1 = user.passwordHash;
      user.role = 'blue';
      await user.save();
      expect(user.passwordHash).toBe(hash1);
    });
  });

  // ── verifyPassword ──────────────────────────────────────────
  describe('verifyPassword', () => {
    it('devuelve true con password correcta', async () => {
      const user = await User.create(validUser);
      expect(await user.verifyPassword('SecureP@ss2026!')).toBe(true);
    });

    it('devuelve false con password incorrecta', async () => {
      const user = await User.create(validUser);
      expect(await user.verifyPassword('wrong-password')).toBe(false);
    });
  });

  // ── Bloqueo de cuenta ───────────────────────────────────────
  describe('bloqueo de cuenta (anti brute-force)', () => {
    it('isLocked() devuelve false en cuenta nueva', async () => {
      const user = await User.create(validUser);
      expect(user.isLocked()).toBeFalsy();
    });

    it('bloquea tras 5 intentos fallidos', async () => {
      const user = await User.create(validUser);
      for (let i = 0; i < 5; i++) {
        await user.registerFailedAttempt();
      }
      const updated = await User.findById(user._id);
      expect(updated.failedAttempts).toBe(5);
      expect(updated.isLocked()).toBe(true);
    });

    it('no bloquea con 4 intentos fallidos', async () => {
      const user = await User.create(validUser);
      for (let i = 0; i < 4; i++) {
        await user.registerFailedAttempt();
      }
      const updated = await User.findById(user._id);
      expect(updated.failedAttempts).toBe(4);
      expect(updated.isLocked()).toBeFalsy();
    });

    it('registerSuccessfulLogin resetea contador y desbloquea', async () => {
      const user = await User.create(validUser);
      for (let i = 0; i < 5; i++) {
        await user.registerFailedAttempt();
      }
      await user.registerSuccessfulLogin();
      const updated = await User.findById(user._id);
      expect(updated.failedAttempts).toBe(0);
      expect(updated.lockedUntil).toBeNull();
      expect(updated.lastLogin).toBeInstanceOf(Date);
    });
  });

  // ── toJSON ──────────────────────────────────────────────────
  describe('toJSON (sanitización)', () => {
    it('excluye campos sensibles', async () => {
      const user = await User.create(validUser);
      const json = user.toJSON();
      expect(json.passwordHash).toBeUndefined();
      expect(json.totpSecret).toBeUndefined();
      expect(json.refreshToken).toBeUndefined();
      expect(json.google).toBeUndefined();
      expect(json.__v).toBeUndefined();
      expect(json.username).toBe('testuser');
    });
  });
});
