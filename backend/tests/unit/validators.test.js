const {
  registerSchema,
  loginSchema,
  refreshSchema,
  totpVerifySchema,
  changePasswordSchema
} = require('../../src/validators/auth');

describe('Validators — Zod Schemas', () => {

  // ── registerSchema ──────────────────────────────────────────
  describe('registerSchema', () => {
    const valid = {
      username: 'testuser',
      email: 'test@example.com',
      password: 'SecureP@ss2026!',
      role: 'red'
    };

    it('acepta datos válidos', () => {
      const result = registerSchema.parse(valid);
      expect(result.username).toBe('testuser');
      expect(result.role).toBe('red');
    });

    it('usa rol "red" por defecto si no se especifica', () => {
      const { role, ...noRole } = valid;
      const result = registerSchema.parse(noRole);
      expect(result.role).toBe('red');
    });

    it('rechaza username < 3 caracteres', () => {
      expect(() => registerSchema.parse({ ...valid, username: 'ab' })).toThrow();
    });

    it('rechaza username con caracteres especiales', () => {
      expect(() => registerSchema.parse({ ...valid, username: 'user@name' })).toThrow();
    });

    it('rechaza email inválido', () => {
      expect(() => registerSchema.parse({ ...valid, email: 'not-an-email' })).toThrow();
    });

    it('rechaza password sin mayúscula', () => {
      expect(() => registerSchema.parse({ ...valid, password: 'nouppercase1!' })).toThrow();
    });

    it('rechaza password sin minúscula', () => {
      expect(() => registerSchema.parse({ ...valid, password: 'NOLOWERCASE1!' })).toThrow();
    });

    it('rechaza password sin número', () => {
      expect(() => registerSchema.parse({ ...valid, password: 'NoNumberHere!' })).toThrow();
    });

    it('rechaza password sin carácter especial', () => {
      expect(() => registerSchema.parse({ ...valid, password: 'NoSpecialChar1' })).toThrow();
    });

    it('rechaza password < 12 caracteres', () => {
      expect(() => registerSchema.parse({ ...valid, password: 'Short1!' })).toThrow();
    });

    it('rechaza rol inválido', () => {
      expect(() => registerSchema.parse({ ...valid, role: 'hacker' })).toThrow();
    });

    it('acepta todos los roles válidos', () => {
      for (const role of ['red', 'blue', 'lead', 'admin']) {
        expect(() => registerSchema.parse({ ...valid, role })).not.toThrow();
      }
    });
  });

  // ── loginSchema ─────────────────────────────────────────────
  describe('loginSchema', () => {
    it('acepta login básico', () => {
      const result = loginSchema.parse({ username: 'admin', password: 'pass' });
      expect(result.username).toBe('admin');
    });

    it('acepta login con código TOTP', () => {
      const result = loginSchema.parse({
        username: 'admin',
        password: 'pass',
        totpCode: '123456'
      });
      expect(result.totpCode).toBe('123456');
    });

    it('rechaza TOTP con letras', () => {
      expect(() => loginSchema.parse({
        username: 'admin',
        password: 'pass',
        totpCode: 'abc123'
      })).toThrow();
    });

    it('rechaza TOTP con longitud incorrecta', () => {
      expect(() => loginSchema.parse({
        username: 'admin',
        password: 'pass',
        totpCode: '12345'
      })).toThrow();
    });

    it('rechaza username vacío', () => {
      expect(() => loginSchema.parse({ username: '', password: 'pass' })).toThrow();
    });
  });

  // ── refreshSchema ───────────────────────────────────────────
  describe('refreshSchema', () => {
    it('acepta refresh token', () => {
      const result = refreshSchema.parse({ refreshToken: 'jwt.token.here' });
      expect(result.refreshToken).toBe('jwt.token.here');
    });

    it('rechaza token vacío', () => {
      expect(() => refreshSchema.parse({ refreshToken: '' })).toThrow();
    });
  });

  // ── totpVerifySchema ────────────────────────────────────────
  describe('totpVerifySchema', () => {
    it('acepta código de 6 dígitos', () => {
      const result = totpVerifySchema.parse({ token: '654321' });
      expect(result.token).toBe('654321');
    });

    it('rechaza código con letras', () => {
      expect(() => totpVerifySchema.parse({ token: 'abcdef' })).toThrow();
    });
  });

  // ── changePasswordSchema ────────────────────────────────────
  describe('changePasswordSchema', () => {
    it('acepta cambio válido', () => {
      const result = changePasswordSchema.parse({
        currentPassword: 'old-pass',
        newPassword: 'NewSecureP@ss2026!'
      });
      expect(result.currentPassword).toBe('old-pass');
    });

    it('rechaza nueva password débil', () => {
      expect(() => changePasswordSchema.parse({
        currentPassword: 'old',
        newPassword: 'weak'
      })).toThrow();
    });
  });
});
