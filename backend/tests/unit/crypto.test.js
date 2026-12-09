const { encrypt, decrypt } = require('../../src/utils/crypto');

describe('Crypto — AES-256-GCM', () => {

  it('cifra y descifra correctamente un texto', () => {
    const plain = 'JBSWY3DPEHPK3PXP';
    const encrypted = encrypt(plain);
    expect(encrypted).not.toBe(plain);
    expect(decrypt(encrypted)).toBe(plain);
  });

  it('genera IV distinto en cada cifrado (no determinístico)', () => {
    const plain = 'same-text';
    const a = encrypt(plain);
    const b = encrypt(plain);
    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe(plain);
    expect(decrypt(b)).toBe(plain);
  });

  it('devuelve null si el input es null/vacío', () => {
    expect(encrypt(null)).toBeNull();
    expect(encrypt('')).toBeNull();
    expect(decrypt(null)).toBeNull();
    expect(decrypt('')).toBeNull();
  });

  it('el formato V2 es v2:salt:iv:tag:ciphertext en hex', () => {
    const encrypted = encrypt('test');
    expect(encrypted.startsWith('v2:')).toBe(true);
    const parts = encrypted.slice(3).split(':');
    expect(parts).toHaveLength(4);
    expect(parts[0]).toMatch(/^[0-9a-f]{64}$/);  // Salt = 32 bytes = 64 hex chars
    expect(parts[1]).toMatch(/^[0-9a-f]{24}$/);  // IV = 12 bytes = 24 hex chars
    expect(parts[2]).toMatch(/^[0-9a-f]{32}$/);  // Tag = 16 bytes = 32 hex chars
    expect(parts[3]).toMatch(/^[0-9a-f]+$/);
  });

  it('falla al descifrar datos manipulados (integridad GCM)', () => {
    const encrypted = encrypt('secret');
    // V2 format: v2:salt:iv:tag:ciphertext — corrupt the ciphertext (last segment)
    const prefix = encrypted.slice(0, 3); // "v2:"
    const parts = encrypted.slice(3).split(':');
    parts[3] = parts[3].replace(/.$/, parts[3].slice(-1) === 'a' ? 'b' : 'a');
    expect(() => decrypt(prefix + parts.join(':'))).toThrow();
  });

  it('falla con formato inválido', () => {
    expect(() => decrypt('not-valid-format')).toThrow('Formato de texto cifrado V1 invalido');
  });

  it('descifra V1 legacy (backward compatibility)', () => {
    const crypto = require('crypto');
    const config = require('../../src/config');
    const IV_LENGTH = 12;
    const TAG_LENGTH = 16;
    const key = crypto.createHash('sha256').update(config.encryption.masterKey).digest();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, { authTagLength: TAG_LENGTH });
    let enc = cipher.update('legacy-secret', 'utf8', 'hex');
    enc += cipher.final('hex');
    const tag = cipher.getAuthTag();
    const v1 = `${iv.toString('hex')}:${tag.toString('hex')}:${enc}`;
    expect(decrypt(v1)).toBe('legacy-secret');
  });
});
